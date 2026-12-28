const kind=INPUT.kind;
if(kind==='pages')return figma.root.children.map(p=>({id:p.id,name:p.name}));
if(kind==='variables')return (await figma.variables.getLocalVariablesAsync()).map(v=>({id:v.id,name:v.name,collectionId:v.variableCollectionId}));
if(kind==='collections')return (await figma.variables.getLocalVariableCollectionsAsync()).map(c=>({id:c.id,name:c.name,modes:c.modes,defaultModeId:c.defaultModeId}));
if(kind==='textStyles')return (await figma.getLocalTextStylesAsync()).map(s=>({id:s.id,name:s.name}));
if(kind==='effectStyles')return (await figma.getLocalEffectStylesAsync()).map(s=>({id:s.id,name:s.name}));
if(kind==='gridStyles')return (await figma.getLocalGridStylesAsync()).map(s=>({id:s.id,name:s.name}));
if(kind==='paintStyles')return (await figma.getLocalPaintStylesAsync()).map(s=>({id:s.id,name:s.name}));
if(kind==='components'){
  const p=await figma.getNodeByIdAsync(INPUT.pageId);if(p?.type!=='PAGE')throw Error('Missing page');
  await figma.setCurrentPageAsync(p);
  return p.findAllWithCriteria({types:['COMPONENT_SET','COMPONENT']}).filter(n=>n.type==='COMPONENT_SET'||n.parent?.type!=='COMPONENT_SET').map(n=>({id:n.id,name:n.name,type:n.type,pageId:p.id}));
}
if(kind==='frames'){
  const p=await figma.getNodeByIdAsync(INPUT.pageId);if(p?.type!=='PAGE')throw Error('Missing page');
  await figma.setCurrentPageAsync(p);
  return p.children.filter(n=>n.type==='FRAME').map(n=>({id:n.id,name:n.name,type:n.type,pageId:p.id}));
}
throw Error('Unknown inventory '+kind);
