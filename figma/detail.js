// Fetch actual Figma properties, not the original input configuration.
const norm=x=>typeof x==='symbol'?'MIXED':x;
const kind=INPUT.kind;
if(kind==='variables'){
  const rows=[];
  for(const id of INPUT.ids){
    const v=await figma.variables.getVariableByIdAsync(id);if(!v)throw Error('Variable disappeared '+id);
    rows.push({id:v.id,name:v.name,collectionId:v.variableCollectionId,type:v.resolvedType,description:v.description,scopes:v.scopes,valuesByMode:v.valuesByMode,codeSyntax:v.codeSyntax});
  }
  return rows;
}
if(kind.endsWith('Styles')){
  const rows=[];
  for(const id of INPUT.ids){
    const s=await figma.getStyleByIdAsync(id);if(!s)throw Error('Style disappeared '+id);
    const row={id:s.id,name:s.name,type:s.type,description:s.description};
    for(const f of ['fontName','fontSize','lineHeight','letterSpacing','paragraphSpacing','paragraphIndent','textCase','textDecoration','effects','layoutGrids','paints'])if(f in s)row[f]=norm(s[f]);
    rows.push(row);
  }
  return rows;
}
const p=await figma.getNodeByIdAsync(INPUT.pageId);if(p?.type!=='PAGE')throw Error('Missing page');
await figma.setCurrentPageAsync(p);
const n=await figma.getNodeByIdAsync(INPUT.id);if(!n||!['COMPONENT','COMPONENT_SET','FRAME'].includes(n.type))throw Error('Missing node '+INPUT.id);
const nodeShape=n=>{
  const o={id:n.id,name:n.name,type:n.type};
  for(const f of ['width','height','x','y','visible','opacity','layoutMode','primaryAxisSizingMode','counterAxisSizingMode','layoutSizingHorizontal','layoutSizingVertical','primaryAxisAlignItems','counterAxisAlignItems','itemSpacing','paddingTop','paddingBottom','paddingLeft','paddingRight','cornerRadius','strokeWeight','fills','strokes','effects','boundVariables','textStyleId','fillStyleId','effectStyleId','characters','fontName','fontSize','lineHeight','letterSpacing'])if(f in n)o[f]=norm(n[f]);
  if(n.type==='COMPONENT')o.variantProperties=n.variantProperties;
  if('children' in n)o.children=n.children.map(nodeShape);
  return o;
};
// Variant set properties are read only on the owner.
if(n.type==='COMPONENT_SET'){
  if(INPUT.variantId){
    const child=n.children.find(c=>c.id===INPUT.variantId);
    if(child?.type!=='COMPONENT')throw Error('Missing variant '+INPUT.variantId);
    return nodeShape(child);
  }
  return {id:n.id,name:n.name,type:n.type,description:n.description,componentPropertyDefinitions:n.componentPropertyDefinitions,variants:n.children.map(c=>({id:c.id,name:c.name,type:c.type}))};
}
const result=nodeShape(n);
if(n.type==='COMPONENT'){result.description=n.description;result.componentPropertyDefinitions=n.componentPropertyDefinitions;}
if(JSON.stringify(result).length>50000)throw Error('Detail too large; narrow node inventory before retry');
return result;
