// INPUT: {config}; runs in Figma MCP use_figma, not Node.
const C=INPUT.config, prefix=C.namespace+'/';
const out={collections:[],variables:[],styles:[]};
const collections=await figma.variables.getLocalVariableCollectionsAsync();
const existing=await figma.variables.getLocalVariablesAsync();
const plans=[['Primitives',['Base'],C.primitives],['Semantic',['Light','Dark'],C.semantic]];
const lookup=new Map();
const rgb=h=>({r:parseInt(h.slice(1,3),16)/255,g:parseInt(h.slice(3,5),16)/255,b:parseInt(h.slice(5,7),16)/255,a:1});
for(const [name,modes,defs] of plans){
  const matches=collections.filter(x=>x.name===prefix+name);if(matches.length>1)throw Error('Ambiguous collection '+name);
  const col=matches[0]||figma.variables.createVariableCollection(prefix+name);
  if(!matches.length)col.renameMode(col.defaultModeId,modes[0]);
  for(const mode of modes)if(!col.modes.some(m=>m.name===mode))col.addMode(mode);
  out.collections.push({id:col.id,name:col.name,modes:col.modes});
  for(const [key,def] of Object.entries(defs)){
    const matches=existing.filter(v=>v.variableCollectionId===col.id&&v.name===key);
    if(matches.length>1)throw Error('Ambiguous variable '+key);
    const type=def.type==='color'?'COLOR':'FLOAT';
    const v=matches[0]||figma.variables.createVariable(key,col,type);
    if(v.resolvedType!==type)throw Error('Variable type mismatch '+key);
    if(!matches.length){
      v.scopes=def.scopes;
      for(const mode of modes){
        const id=col.modes.find(m=>m.name===mode).modeId;
        const target=def.modes&&lookup.get(def.modes[mode]);
        if(def.modes&&!target)throw Error('Missing alias '+key);
        v.setValueForMode(id,target?figma.variables.createVariableAlias(target):def.type==='color'?rgb(def.value):def.value);
      }
    }
    lookup.set(name+'/'+key,v);
    out.variables.push({id:v.id,name:name+'/'+key,status:matches.length?'preserved':'created'});
  }
}
const fonts=await figma.listAvailableFontsAsync();
const styles=await figma.getLocalTextStylesAsync();
for(const [name,def] of Object.entries(C.typography)){
  const full=prefix+'Type/'+name;
  const matches=styles.filter(s=>s.name===full);if(matches.length>1)throw Error('Ambiguous style '+full);
  if(matches.length){out.styles.push({id:matches[0].id,name:full,status:'preserved'});continue;}
  const fontName={family:def.family,style:def.style};
  if(!fonts.some(f=>f.fontName.family===fontName.family&&f.fontName.style===fontName.style))throw Error('Unavailable font '+JSON.stringify(fontName));
  await figma.loadFontAsync(fontName);
  const s=figma.createTextStyle();s.name=full;s.fontName=fontName;s.fontSize=def.size;s.lineHeight={unit:'PIXELS',value:def.lineHeight};s.letterSpacing={unit:'PIXELS',value:def.letterSpacing};
  out.styles.push({id:s.id,name:full,status:'created'});
}
const effects=await figma.getLocalEffectStylesAsync();
for(const [name,d] of Object.entries(C.elevation)){
  const full=prefix+'Elevation/'+name;const matches=effects.filter(s=>s.name===full);if(matches.length>1)throw Error('Ambiguous style '+full);
  if(matches.length){out.styles.push({id:matches[0].id,name:full,status:'preserved'});continue;}
  const s=figma.createEffectStyle();s.name=full;s.effects=[{type:'DROP_SHADOW',color:{r:0,g:0,b:0,a:d.opacity},offset:{x:d.x,y:d.y},radius:d.blur,spread:d.spread,visible:true,blendMode:'NORMAL'}];out.styles.push({id:s.id,name:full,status:'created'});
}
const grids=await figma.getLocalGridStylesAsync();
for(const [name,d] of Object.entries(C.grid)){
  const full=prefix+'Grid/'+name;const matches=grids.filter(s=>s.name===full);if(matches.length>1)throw Error('Ambiguous style '+full);
  if(matches.length){out.styles.push({id:matches[0].id,name:full,status:'preserved'});continue;}
  const s=figma.createGridStyle();s.name=full;s.layoutGrids=[{pattern:'COLUMNS',alignment:'STRETCH',count:d.count,gutterSize:d.gutter,offset:d.margin,visible:true,color:{r:0.2,g:0.4,b:1,a:.1}}];out.styles.push({id:s.id,name:full,status:'created'});
}
return out;
