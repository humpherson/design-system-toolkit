import fs from 'node:fs/promises';
export const read = async p => JSON.parse(await fs.readFile(p,'utf8'));
export function canonical(x) {
  if(Array.isArray(x)) return x.map(canonical);
  if(x && typeof x==='object') return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
  return x;
}
export const write = async (p,x)=>fs.writeFile(p,JSON.stringify(canonical(x),null,2)+'\n');
export function ratio(a,b){
  const lum=h=>{const rgb=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
  const [x,y]=[lum(a),lum(b)].sort((a,b)=>b-a);return (x+.05)/(y+.05);
}
export function validate(c){
  if(c.schemaVersion!==1) throw Error('Unsupported schema version');
  if(!/^[a-z][a-z0-9-]*$/.test(c.namespace)) throw Error('Invalid namespace');
  for(const [k,t] of Object.entries(c.primitives)){
    if(!['color','number'].includes(t.type)|| (t.type==='color'?!/^#[0-9a-f]{6}$/i.test(t.value):!Number.isFinite(t.value))) throw Error('Invalid primitive '+k);
  }
  for(const [k,t] of Object.entries(c.semantic)) for(const mode of ['Light','Dark']){
    const a=t.modes[mode];if(!a?.startsWith('Primitives/')||c.primitives[a.slice(11)]?.type!==t.type) throw Error('Invalid alias '+k+'/'+mode);
  }
  const ids=new Set();
  for(const x of c.components){
    if(ids.has(x.id)||!x.id||!['Controls','Assets','Composites'].includes(x.page)) throw Error('Invalid component id/page '+x.id);
    ids.add(x.id);
    for(const key of ['variants','states','sizes']) if(!Array.isArray(x[key])||!x[key].length||new Set(x[key]).size!==x[key].length) throw Error('Invalid axes '+x.id+' '+key);
  }
  for(const p of c.patterns) for(const id of p.components) if(!ids.has(id)) throw Error('Unknown pattern component '+id);
  const pairs=[['text/default','surface/default'],['text/subtle','surface/default'],['text/link','surface/default'],['text/on-primary','action/primary'],['text/on-primary','action/hover'],['text/on-primary','action/pressed'],['text/disabled','action/disabled'],['text/success','status/success'],['text/warning','status/warning'],['text/error','status/error']];
  const checks=[];
  for(const mode of ['Light','Dark']) for(const [fg,bg] of pairs){
    const value=k=>c.primitives[c.semantic[k].modes[mode].slice(11)].value;
    const r=ratio(value(fg),value(bg));checks.push({mode,fg,bg,ratio:Math.round(r*100)/100,pass:r>=4.5});
  }
  if(checks.some(x=>!x.pass)) throw Error('Contrast failure: '+JSON.stringify(checks.filter(x=>!x.pass)));
  return checks;
}
// Stable names for portable token diffs; native ids retained in full snapshot.
export function observed(s){
  const result={schemaVersion:1,collections:{},styles:{}};
  const names=new Map(Object.values(s.variables).map(v=>[v.id,(s.collections[v.collectionId]?.name||v.collectionId)+'/'+v.name]));
  for(const c of Object.values(s.collections)){
    if(result.collections[c.name])throw Error('Duplicate collection name '+c.name);
    const tokens={};
    for(const v of Object.values(s.variables).filter(v=>v.collectionId===c.id)){
      if(tokens[v.name])throw Error('Duplicate token name '+v.name);
      const modes={};
      for(const [id,value] of Object.entries(v.valuesByMode)){
        const mode=c.modes.find(m=>m.modeId===id)?.name||id;
        if(value?.type==='VARIABLE_ALIAS')modes[mode]={alias:names.get(value.id)||value.id};
        else modes[mode]=value;
      }
      tokens[v.name]={type:v.type,modes,scopes:v.scopes,description:v.description,codeSyntax:v.codeSyntax};
    }
    result.collections[c.name]={modes:c.modes.map(m=>m.name),tokens};
  }
  for(const s0 of Object.values(s.styles)){
    const {id,...style}=s0;const key=style.type+'/'+style.name;
    if(result.styles[key])throw Error('Duplicate style '+key);
    result.styles[key]=style;
  }
  return result;
}
