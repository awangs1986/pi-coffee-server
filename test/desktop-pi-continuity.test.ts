import {expect,it} from 'vitest';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {RpcPiSessionFactory} from '../src/host/pi-adapter.js';
import {resolveHostPiExtensions} from '../src/host/pi-extensions.js';
import {DesktopBridge} from '../packages/desktop-runner/bridge.js';
import {desktopRequest} from '../src/host/desktop/client.js';

it('keeps Pi desktop discovery through manual Handoff and resume without granting the summary a window',async()=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-pi-continuity-'));
 const agentDir=join(root,'pi'),cwd=join(root,'workspace'),sessionId=randomUUID();
 let returnedStatus=false;
 const inventories:string[][]=[],synthesis:string[][]=[];
 const endpoint=createServer(async(req,res)=>{
  let raw='';for await(const chunk of req)raw+=chunk;
  const body=JSON.parse(raw);
  const summary=body.messages.some((m:any)=>String(m.content).startsWith('PI_HANDOFF_SYNTHESIS'));
  (summary?synthesis:inventories).push((body.tools??[]).map((t:any)=>t.function.name).filter((n:string)=>n.startsWith('coffee_desktop_')).sort());
  if(body.messages.some((m:any)=>m.role==='tool'&&m.tool_call_id==='desktop-call'&&JSON.stringify(m.content).includes('unpaired')))returnedStatus=true;
  const invoke=!summary&&inventories.length===1;
  const sources=summary?JSON.parse(body.messages.find((m:any)=>m.role==='user').content).sources:[];
  const content=summary?JSON.stringify({status:'active',nextAction:'Continue the test',claims:[{id:'next',kind:'nextAction',text:'Continue the test',
   refs:[sources.find((s:any)=>s.role==='user').id]}],steps:[],exactValues:[]}):'Keep the current fixture. '.repeat(150);
  res.writeHead(200,{'content-type':'text/event-stream'});
  const delta=invoke?{role:'assistant',tool_calls:[{index:0,id:'desktop-call',type:'function',function:{name:'coffee_desktop_status',arguments:'{}'}}]}:{role:'assistant',content};
  for(const choice of [{index:0,delta,finish_reason:null},{index:0,delta:{},finish_reason:invoke?'tool_calls':'stop'}])
   res.write('data: '+JSON.stringify({id:'fixture',object:'chat.completion.chunk',created:1,model:'fixture',choices:[choice]})+'\n\n');
  res.end('data: [DONE]\n\n');
 });
 await new Promise<void>(r=>endpoint.listen(0,'127.0.0.1',r));
 const bridge=new DesktopBridge({root:join(root,'bridge'),port:0,bind:'127.0.0.1'});
 const launch=()=>bridge.openAgent({scope:'test',task:sessionId,generation:'work',engine:'pi',current:async()=>true})!;
 let session:Awaited<ReturnType<RpcPiSessionFactory['create']>>|undefined;
 try{
  await bridge.start();
  await mkdir(agentDir);await mkdir(cwd);
  await writeFile(join(agentDir,'models.json'),JSON.stringify({providers:{fixture:{baseUrl:'http://127.0.0.1:'+(endpoint.address() as any).port+'/v1',
   api:'openai-completions',apiKey:'synthetic',models:[{id:'fixture',name:'fixture',reasoning:false,input:['text'],contextWindow:1000000,maxTokens:4096}]}}}));
  await writeFile(join(agentDir,'settings.json'),JSON.stringify({compaction:{enabled:false,keepRecentTokens:20,reserveTokens:1024},retry:{enabled:false}}));
  const factory=new RpcPiSessionFactory({agentDir,cwd,sessionDir:join(root,'sessions'),provider:'fixture',model:'fixture',
   args:['--offline','--no-skills','--no-extensions'],extensions:resolveHostPiExtensions({PI_COFFEE_SUBAGENTS:'off',PI_COFFEE_WEB:'off',PI_COFFEE_LSP:'off'}),
   env:{PI_OFFLINE:'1',PI_COFFEE_INITIAL_MODE:'work',PI_COFFEE_SCHEDULER_DIR:join(root,'admission')}});
  let ctx=launch();
  session=await factory.create({sessionId,desktop:ctx});
  const prompt=async()=>{
   const count=inventories.length;
   await session!.prompt('Reply with the test marker.');
   await expect.poll(()=>inventories.length,{timeout:8000}).toBeGreaterThan(count);
   await expect.poll(async()=>(await session!.getState()).isStreaming,{timeout:8000}).toBe(false);
   expect(inventories.at(-1)).toEqual(['coffee_desktop_inspect','coffee_desktop_run','coffee_desktop_status']);
   expect(await desktopRequest(ctx,'status',{})).toMatchObject({state:'unpaired',ready:true});
   expect(bridge.pending('test',sessionId)).toBeUndefined();
  };
  await prompt();await prompt();
  expect(returnedStatus).toBe(true);
  await session.compact!();
  expect(synthesis).toEqual([[]]);
  await prompt();
  await session.stop();
  await expect(desktopRequest(ctx,'status',{})).rejects.toThrow();
  ctx=launch();
  session=await factory.create({sessionId,desktop:ctx,requireExisting:true});
  await prompt();
 }finally{
  await session?.stop();await bridge.close();endpoint.closeAllConnections();endpoint.close();
  await rm(root,{recursive:true,force:true});
 }
},45000);
