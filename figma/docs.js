const page=await figma.getNodeByIdAsync(INPUT.pageId);
if(page?.type!=='PAGE')throw Error('Missing docs page');
await figma.setCurrentPageAsync(page);
const name=INPUT.namespace+'/Guidelines';
if(page.children.some(n=>n.name===name))return {status:'preserved',createdNodeIds:[]};
const font={family:'Inter',style:'Regular'};await figma.loadFontAsync(font);
const frame=figma.createFrame();frame.name=name;frame.x=80;frame.y=80;frame.layoutMode='VERTICAL';frame.primaryAxisSizingMode='AUTO';frame.counterAxisSizingMode='AUTO';frame.itemSpacing=16;frame.paddingTop=frame.paddingBottom=frame.paddingLeft=frame.paddingRight=32;
const createdNodeIds=[frame.id];
for(const str of ['Design system guidelines',...INPUT.guidelines]){
  const t=figma.createText();createdNodeIds.push(t.id);t.fontName=font;t.fontSize=str==='Design system guidelines'?24:16;t.characters=str;frame.appendChild(t);
}
return {createdNodeIds,id:frame.id,status:'created'};
