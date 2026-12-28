// MCP SDK handles Streamable HTTP; obtain an authorized bearer via your organization's OAuth flow.
// Agent-hosted Figma MCP is also supported through "emit" jobs (no credentials in files).
export async function connect(){
  const token=process.env.FIGMA_MCP_ACCESS_TOKEN;
  if(!token)throw Error('Set FIGMA_MCP_ACCESS_TOKEN to an authorized MCP OAuth access token, or use emit with a signed-in agent. A Figma REST PAT is not assumed to work.');
  const {Client}=await import('@modelcontextprotocol/sdk/client/index.js');
  const {StreamableHTTPClientTransport}=await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const client=new Client({name:'design-system-toolkit',version:'0.1.0'});
  const headers={Authorization:'Bearer '+token};
  if(process.env.FIGMA_MCP_PLUGIN_BUNDLE)headers['X-Figma-Plugin-Bundle']=process.env.FIGMA_MCP_PLUGIN_BUNDLE;
  const transport=new StreamableHTTPClientTransport(new URL('https://mcp.figma.com/mcp'),{requestInit:{headers}});
  await client.connect(transport);
  const tools=[];let cursor;
  do{const r=await client.listTools(cursor?{cursor}:{});tools.push(...r.tools);cursor=r.nextCursor;}while(cursor);
  return {client,tools,close:()=>client.close()};
}
export function argsFor(tool,requested){
  const schema=tool.inputSchema, props=schema.properties||{};
  const args=Object.fromEntries(Object.entries(requested).filter(([k,v])=>k in props&&v!==undefined));
  for(const key of schema.required||[])if(!(key in args))throw Error('Unsupported MCP schema for '+tool.name+'; required field '+key+'. Run discover and adapt the transport.');
  return args;
}
export function unpack(r){
  if(r.isError)throw Error('Figma MCP error: '+JSON.stringify(r.content));
  if(r.structuredContent!==undefined)return r.structuredContent;
  const texts=(r.content||[]).filter(x=>x.type==='text').map(x=>x.text);
  if(texts.length!==1)throw Error('Unexpected MCP response; inspect raw tool result');
  let s=texts[0].trim();if(s.startsWith('```json')&&s.endsWith('```'))s=s.slice(7,-3).trim();
  try{return JSON.parse(s);}catch{throw Error('Non-JSON MCP response: '+s.slice(0,500));}
}
export async function runner(connection,fileKey){
  const {tools,client}=connection;
  const use=tools.find(t=>t.name==='use_figma');
  if(!use)throw Error('Remote use_figma tool missing. Check paid seat, OAuth and client support.');
  const props=use.inputSchema.properties||{};
  if(!('code' in props)||!('fileKey' in props))throw Error('Unexpected use_figma schema; inspect discover output.');
  let sessionId;
  const session=tools.find(t=>t.name==='create_session');
  if(session){
    const r=unpack(await client.callTool({name:session.name,arguments:argsFor(session,{fileKey,description:'Design system configuration sync'})}));
    sessionId=r.sessionId;
    if('sessionId' in props&&!sessionId)throw Error('Session response did not contain a sessionId; inspect discover and adapter.');
  }
  return async(code,description)=>{
    const args=argsFor(use,{fileKey,code,description,skillNames:'figma-use',sessionId});
    if(Buffer.byteLength(JSON.stringify(args))>102400)throw Error('MCP payload exceeds 100 KiB');
    const r=await client.callTool({name:use.name,arguments:args});
    return unpack(r);
  };
}
