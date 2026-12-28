import fs from 'node:fs/promises';
import path from 'node:path';
import {read,write,validate,canonical,observed} from './model.mjs';
import {connect,runner} from './mcp.mjs';
const ROOT=new URL('../',import.meta.url);
const cfg=await read(new URL('config/system.json',ROOT));
const [, ,cmd, ...argv]=process.argv;
const flag=name=>{const i=argv.indexOf(name);return i<0?undefined:argv[i+1];};
const dir=flag('--out')||'out';
const fileKey=flag('--file')?.match(/figma\.com\/(?:design|file)\/([^/?]+)/)?.[1]||flag('--file');
const pages=['Foundations','Assets','Controls','Composites','Patterns','Guidelines'];
const code=async(name,input)=>'const INPUT = '+JSON.stringify(input)+';\n'+await fs.readFile(new URL('figma/'+name+'.js',ROOT),'utf8');
const job=async(name,script,input)=>({name,code:await code(script,input)});
const runJob=async(run,name,script,input)=>{console.error(name);return run(await code(script,input),name);};
const sortRows=(a)=>a.sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''))||x.id.localeCompare(y.id));
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
async function main(){
  if(cmd==='validate'){const checks=validate(cfg);console.log(JSON.stringify({passes:checks.length,checks},null,2));return;}
  if(cmd==='emit'){
    validate(cfg);await fs.mkdir(dir,{recursive:true});
    const jobs=[await job('inspect pages','inventory',{kind:'pages'}),await job('foundations','foundations',{config:cfg}),await job('pages','pages',{names:pages,namespace:cfg.namespace})];
    await write(path.join(dir,'bootstrap-jobs.json'),jobs);
    const mapping=flag('--map')?await read(flag('--map')):null;
    if(mapping){
      const batches=[await job('foundation showcase','showcase',{config:cfg,pageId:mapping.pages.Foundations})];
      for(const d of cfg.components)batches.push(await job(d.id,'component',{component:d,namespace:cfg.namespace,pageId:mapping.pages[d.page]}));
      if(mapping.components)for(const d of cfg.patterns)batches.push(await job(d.id,'pattern',{pattern:d,namespace:cfg.namespace,pageId:mapping.pages.Patterns,componentIds:mapping.components}));
      batches.push(await job('guidelines','docs',{namespace:cfg.namespace,pageId:mapping.pages.Guidelines,guidelines:cfg.guidelines}));
      await write(path.join(dir,'canvas-jobs.json'),batches);
    }
    console.log('Generated MCP JavaScript job payloads in '+dir);return;
  }
  if(cmd==='diff'){
    if(argv.length<2)throw Error('diff BEFORE.json AFTER.json');
    const a=canonical(await read(argv[0])),b=canonical(await read(argv[1]));
    const changes=[];
    function walk(a,b,p){
      if(JSON.stringify(a)===JSON.stringify(b))return;
      if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
        for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],p+'/'+k.replaceAll('~','~0').replaceAll('/','~1'));
      }else changes.push({path:p,before:a??null,after:b??null});
    }
    walk(a,b,'');console.log(JSON.stringify(changes,null,2));return;
  }
  if(!['discover','build','pull'].includes(cmd))throw Error('Commands: validate | emit | discover | build | pull | diff');
  if(cmd!=='discover'&&!fileKey)throw Error('Provide --file FILE_KEY_OR_URL');
  if(cmd==='build'&&!argv.includes('--apply'))throw Error('Build writes to Figma. Supply --apply to confirm.');
  if(cmd==='build')validate(cfg);
  const connection=await connect();
  try{
    if(cmd==='discover'){console.log(JSON.stringify(connection.tools,null,2));return;}
    const run=await runner(connection,fileKey);
    await fs.mkdir(dir,{recursive:true});
    if(cmd==='build'){
      const list=await runJob(run,'Inspect target pages','inventory',{kind:'pages'});
      if(!Array.isArray(list))throw Error('Unexpected page inventory');
      await write(path.join(dir,'preflight.json'),list);
      const foundations=await runJob(run,'Create missing foundations','foundations',{config:cfg});
      await write(path.join(dir,'foundations.json'),foundations);
      const result=await runJob(run,'Create missing pages','pages',{names:pages,namespace:cfg.namespace});
      const map={pages:Object.fromEntries(result.pages.map(p=>[p.name.slice(cfg.namespace.length+3),p.id])),components:{}};
      const persist=()=>write(path.join(dir,'build-map.json'),map);
      await persist();
      await runJob(run,'Foundations showcase','showcase',{config:cfg,pageId:map.pages.Foundations});
      for(const d of cfg.components){
        const r=await runJob(run,'Component '+d.id,'component',{component:d,namespace:cfg.namespace,pageId:map.pages[d.page]});
        if(!r.id)throw Error('Component result missing id '+d.id);
        map.components[d.id]=r.id;await persist();
      }
      for(const d of cfg.patterns)await runJob(run,'Pattern '+d.id,'pattern',{pattern:d,namespace:cfg.namespace,pageId:map.pages.Patterns,componentIds:map.components});
      await runJob(run,'Guidelines','docs',{namespace:cfg.namespace,pageId:map.pages.Guidelines,guidelines:cfg.guidelines});
      console.log('Bootstrap finished. Review Figma and run pull.');return;
    }
    const data={schemaVersion:1,fileKey,collections:{},variables:{},styles:{},pages:{},components:{},frames:{}};
    const inventory=kind=>runJob(run,'List '+kind,'inventory',{kind});
    for(const c of await inventory('collections'))data.collections[c.id]=c;
    for(const ids of chunks((await inventory('variables')).map(v=>v.id),8)){
      for(const v of await runJob(run,'Read variables','detail',{kind:'variables',ids}))data.variables[v.id]=v;
    }
    for(const kind of ['textStyles','effectStyles','gridStyles','paintStyles']){
      for(const ids of chunks((await inventory(kind)).map(s=>s.id),8)){
        for(const s of await runJob(run,'Read '+kind,'detail',{kind,ids}))data.styles[s.id]=s;
      }
    }
    for(const p of sortRows(await inventory('pages'))){
      data.pages[p.id]=p;
      for(const kind of ['components','frames']){
        for(const n of await runJob(run,'List '+kind+' on '+p.name,'inventory',{kind,pageId:p.id})){
          const input={kind,pageId:p.id,id:n.id};
          const value=await runJob(run,'Read '+n.name,'detail',input);
          if(value.variants){
            value.variantDetails={};
            for(const v of value.variants)value.variantDetails[v.id]=await runJob(run,'Read variant '+v.name,'detail',{...input,variantId:v.id});
          }
          data[kind][n.id]={...value,pageId:p.id};
        }
      }
    }
    const dest=flag('--snapshot')||path.join(dir,'figma.snapshot.json');
    await fs.mkdir(path.dirname(dest),{recursive:true});await write(dest,data);const normalized=dest.replace(/\.json$/,'')+'.tokens.json';await write(normalized,observed(data));console.log('Saved '+dest+' and '+normalized);
  }finally{await connection.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
