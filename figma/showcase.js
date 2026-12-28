// Editable token reference on the Foundations page.
const page=await figma.getNodeByIdAsync(INPUT.pageId);
if(page?.type!=='PAGE')throw Error('Missing foundations page');
await figma.setCurrentPageAsync(page);
const C=INPUT.config,name=C.namespace+'/Foundations';
const found=page.children.filter(n=>n.name===name);
if(found.length>1)throw Error('Ambiguous showcase');
if(found.length)return {status:'preserved',id:found[0].id,createdNodeIds:[]};
const collections=await figma.variables.getLocalVariableCollectionsAsync(), col=collections.find(c=>c.name===C.namespace+'/Semantic');
if(!col)throw Error('Missing semantic collection');
const all=await figma.variables.getLocalVariablesAsync(), token=k=>{const v=all.find(x=>x.variableCollectionId===col.id&&x.name===k);if(!v)throw Error('Missing token '+k);return v;};
const textStyles=await figma.getLocalTextStylesAsync(), font={family:'Inter',style:'Regular'};
await figma.loadFontAsync(font);
for(const s of textStyles.filter(s=>s.name.startsWith(C.namespace+'/Type/')))await figma.loadFontAsync(s.fontName);
const createdNodeIds=[], add=n=>(createdNodeIds.push(n.id),n);
const wrap=(parent,mode='VERTICAL',gap=12,pad=16)=>{
  const n=add(figma.createFrame());n.layoutMode=mode;n.primaryAxisSizingMode='AUTO';n.counterAxisSizingMode='AUTO';n.itemSpacing=gap;n.paddingTop=n.paddingBottom=n.paddingLeft=n.paddingRight=pad;n.fills=[];if(parent)parent.appendChild(n);return n;
};
const paint=(n,k,field='fills')=>n[field]=[figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0}},'color',token(k))];
async function label(parent,str,styleName){
 const t=add(figma.createText());t.fontName=font;t.characters=str;
 if(styleName){const s=textStyles.find(s=>s.name===C.namespace+'/Type/'+styleName);if(!s)throw Error('Missing text style');await t.setTextStyleIdAsync(s.id);}
 paint(t,'text/default');parent.appendChild(t);return t;
}
const root=wrap(null,'HORIZONTAL',24,24);root.name=name;root.x=80;root.y=Math.max(0,...page.children.filter(n=>n.id!==root.id).map(n=>n.y+n.height))+80;
for(const mode of col.modes.filter(m=>['Light','Dark'].includes(m.name))){
 const panel=wrap(root,'VERTICAL',12,24);panel.name=mode.name;
 panel.setExplicitVariableModeForCollection(col,mode.modeId);paint(panel,'surface/default');
 await label(panel,mode.name+' foundations','heading/1');
 for(const k of Object.keys(C.semantic)){
   const row=wrap(panel,'HORIZONTAL',12,0);
   const swatch=add(figma.createRectangle());swatch.resize(44,24);paint(swatch,k);row.appendChild(swatch);
   await label(row,k,'body/small');
 }
 await label(panel,'Type scale','heading/2');
 for(const k of Object.keys(C.typography))await label(panel,k,k);
 await label(panel,'Spacing / radius / grids / elevation are native variables and styles.','body/small');
}
return {id:root.id,status:'created',createdNodeIds};
