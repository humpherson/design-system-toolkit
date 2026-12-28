const page=await figma.getNodeByIdAsync(INPUT.pageId);
if(page?.type!=='PAGE')throw Error('Missing target page');
await figma.setCurrentPageAsync(page);
const D=INPUT.pattern,key=INPUT.namespace+'/'+D.id;
const found=page.children.filter(n=>n.name===key);
if(found.length>1)throw Error('Ambiguous pattern '+key);
if(found.length){if(found[0].type!=='FRAME')throw Error('Name collision '+key);return {id:found[0].id,status:'preserved',createdNodeIds:[]};}
const sources=[];
for(const id of D.components){
  const node=await figma.getNodeByIdAsync(INPUT.componentIds[id]);
  if(!node||!['COMPONENT','COMPONENT_SET'].includes(node.type))throw Error('Missing component '+id);
  sources.push(node.type==='COMPONENT_SET'?node.defaultVariant:node);
}
const font={family:'Inter',style:'Regular'};await figma.loadFontAsync(font);
const createdNodeIds=[], add=n=>(createdNodeIds.push(n.id),n);
const frame=add(figma.createFrame());frame.name=key;frame.x=80;frame.y=Math.max(0,...page.children.filter(n=>n.id!==frame.id).map(n=>n.y+n.height))+80;
frame.layoutMode='VERTICAL';frame.primaryAxisSizingMode='AUTO';frame.counterAxisSizingMode='AUTO';frame.itemSpacing=16;
frame.paddingTop=frame.paddingBottom=frame.paddingLeft=frame.paddingRight=24;frame.fills=[];
const t=add(figma.createText());t.fontName=font;t.characters=D.name;t.fontSize=24;frame.appendChild(t);
for(const source of sources){const n=add(source.createInstance());frame.appendChild(n);}
return {id:frame.id,name:key,status:'created',createdNodeIds};
