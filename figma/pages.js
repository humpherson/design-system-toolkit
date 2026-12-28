const names=INPUT.names.map(n=>INPUT.namespace+' / '+n);
const createdNodeIds=[],pages=[];
for(const name of names){
  const matches=figma.root.children.filter(p=>p.name===name);
  if(matches.length>1)throw Error('Duplicate page '+name);
  const p=matches[0]||figma.createPage();
  if(!matches.length){p.name=name;createdNodeIds.push(p.id);}
  pages.push({id:p.id,name:p.name});
}
return {pages,createdNodeIds};
