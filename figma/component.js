const D=INPUT.component, C=INPUT.namespace, page=await figma.getNodeByIdAsync(INPUT.pageId);
if(page?.type!=='PAGE')throw Error('Missing page');
await figma.setCurrentPageAsync(page);
const key=C+'/'+D.id, existing=page.children.filter(n=>n.name===key);
if(existing.length>1)throw Error('Ambiguous component '+key);
if(existing.length){
  if(!['COMPONENT_SET','COMPONENT'].includes(existing[0].type))throw Error('Name collision '+key);
  return {id:existing[0].id,name:key,status:'preserved',createdNodeIds:[]};
}
const createdNodeIds=[], add=n=>(createdNodeIds.push(n.id),n);
const cols=await figma.variables.getLocalVariableCollectionsAsync();
const sem=cols.find(c=>c.name===C+'/Semantic'), prim=cols.find(c=>c.name===C+'/Primitives');
if(!sem||!prim)throw Error('Foundations missing');
const all=await figma.variables.getLocalVariablesAsync(), v=(name,collection=sem)=>{const a=all.find(x=>x.variableCollectionId===collection.id&&x.name===name);if(!a)throw Error('Missing token '+name);return a;};
const paint=(n,k,field='fills')=>{n[field]=[figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0}},'color',v(k))];};
const num=(n,field,k)=>n.setBoundVariable(field,v(k,prim));
const styles=await figma.getLocalTextStylesAsync();
const style=styles.find(s=>s.name===C+'/Type/label/default'), body=styles.find(s=>s.name===C+'/Type/body/small');
if(!style||!body)throw Error('Type styles missing');
const defaultFont={family:'Inter',style:'Regular'};
await figma.loadFontAsync(defaultFont);
await figma.loadFontAsync(style.fontName);await figma.loadFontAsync(body.fontName);
const text=async(parent,label,color='text/default',use=style)=>{
  const t=add(figma.createText());t.fontName=use.fontName;t.characters=label;await t.setTextStyleIdAsync(use.id);paint(t,color);parent.appendChild(t);return t;
};
const layout=(n,dir='HORIZONTAL',pad=12,gap=8)=>{
  n.layoutMode=dir;n.primaryAxisSizingMode='AUTO';n.counterAxisSizingMode='AUTO';n.primaryAxisAlignItems='MIN';n.counterAxisAlignItems='CENTER';
  for(const f of ['paddingTop','paddingBottom','paddingLeft','paddingRight']){n[f]=pad;num(n,f,'space/'+pad);}
  n.itemSpacing=gap;num(n,'itemSpacing','space/'+gap);
  n.fills=[];return n;
};
const frame=(parent,dir='HORIZONTAL',pad=0,gap=8)=>{const n=add(figma.createFrame());layout(n,dir,pad,gap);parent.appendChild(n);return n;};
const shape=(parent,w,h,fill,r=0)=>{const n=add(figma.createRectangle());n.resize(w,h);n.cornerRadius=r;paint(n,fill);parent.appendChild(n);return n;};
const border=(n,k)=>{paint(n,k,'strokes');n.strokeWeight=k==='border/focus'?2:1;num(n,'strokeWeight','stroke/'+n.strokeWeight);};
const rounded=(n,r=8)=>{n.cornerRadius=r;num(n,'cornerRadius','radius/'+r);};
const variants=[];let i=0;
const offsetY=Math.max(0,...page.children.map(n=>n.y+n.height))+120;
for(const variant of D.variants)for(const state of D.states)for(const size of D.sizes){
  const n=add(figma.createComponent());
  n.name='Variant='+variant+', State='+state+', Size='+size;
  const pad=size==='Small'?8:size==='Large'?16:12;
  layout(n,'HORIZONTAL',pad,8);rounded(n);n.description=D.description;
  const disabled=state==='Disabled', fg=disabled?'text/disabled':'text/default';
  const focus=state==='Focus', error=state==='Error';
  const label=async(s=D.label,c=fg,p=n)=>text(p,s,c);
  const surface=()=>{paint(n,'surface/default');border(n,focus?'border/focus':error?'border/error':'border/default');};
  const stack=()=>{n.layoutMode='VERTICAL';n.counterAxisAlignItems='MIN';};
  switch(D.kind){
    case 'button':{
      const primary=variant==='Primary';paint(n,disabled?'action/disabled':primary?(state==='Hover'?'action/hover':state==='Pressed'?'action/pressed':'action/primary'):'surface/default');
      if(focus||variant==='Secondary')border(n,focus?'border/focus':'border/default');
      await label(D.label,disabled?'text/disabled':primary?'text/on-primary':'text/link');break;}
    case 'input':case 'textarea':
      surface();stack();await label(D.label);await text(n,error?'Enter a valid value':'Enter text…',error?'text/error':'text/subtle',body);
      n.resize(240,D.kind==='textarea'?112:64);n.primaryAxisSizingMode='FIXED';n.counterAxisSizingMode='FIXED';break;
    case 'checkbox':case 'radio':case 'switch':{
      const on=['Checked','On'].includes(variant), control=shape(n,D.kind==='switch'?36:20,20,on?'action/primary':'surface/default',D.kind==='checkbox'?4:999);
      border(control,focus?'border/focus':'border/default');if(on)await label(D.kind==='switch'?'On':'✓','text/link');await label();break;}
    case 'link': await label(D.label,'text/link');if(focus)border(n,'border/focus');break;
    case 'badge':case 'alert':{
      const status={Success:'success',Warning:'warning',Error:'error'}[variant];
      paint(n,status?'status/'+status:'surface/subtle');await label(D.label,status?'text/'+status:fg);break;}
    case 'avatar':paint(n,'surface/subtle');rounded(n,999);await label();break;
    case 'icon':{
      const glyph={Plus:'+',Check:'✓',Close:'×',Chevron:'›'}[variant]||'•';
      const t=await label(glyph);t.fontSize=size==='Small'?16:size==='Large'?24:20;break;}
    case 'loader':await label('◌');await text(n,D.label,'text/subtle',body);break;
    case 'progress':stack();await label();shape(n,160,8,'surface/subtle',4);shape(n,96,8,'action/primary',4);break;
    case 'media':surface();await label();n.resize(220,120);n.primaryAxisSizingMode='FIXED';n.counterAxisSizingMode='FIXED';n.primaryAxisAlignItems='CENTER';break;
    case 'card':case 'modal':case 'menu':case 'table':
      stack();surface();await label();
      if(D.kind==='table'){for(const row of ['Name         Status         Date','Example     Active        Today','Example     Pending      Today'])await text(n,row,'text/subtle',body);}
      else if(D.kind==='menu'){for(const row of ['Action one','Action two','Action three'])await text(n,row,'text/default',body);}
      else{await text(n,'Supporting content goes here.','text/subtle',body);if(D.kind==='modal')await text(n,'Cancel     Confirm','text/link',body);}
      n.resize(280,n.height);n.counterAxisSizingMode='FIXED';break;
    case 'breadcrumb':await label(D.label,'text/link');break;
    case 'tabs':await label('Overview','text/link');await label('Details');await label('Activity');break;
    case 'navigation':surface();await label(D.label);await label('Overview');await label('Settings');break;
    default:throw Error('Unknown component kind '+D.kind);
  }
  n.x=80+(i%4)*340;n.y=offsetY+Math.floor(i/4)*180;i++;
  variants.push(n);
}
// Native variant set, even for a single variant; singletons use native components instead.
let result;
if(variants.length>1){result=add(figma.combineAsVariants(variants,page));result.name=key;result.description=D.description;}
else{result=variants[0];result.name=key;}
return {id:result.id,name:key,status:'created',variantCount:variants.length,createdNodeIds};
