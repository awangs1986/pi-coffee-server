// Actual native CLI, isolated Codex home, loopback provider; no paid model call.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CodexSessionFactory} from '../dist/src/host/codex-adapter.js';

const tool='coffee_remote_status';
{
 const root=await mkdtemp(join(tmpdir(),'coffee-routing-probe-'));
 let calls=0,advertised=false,received=false,lookups=0;
 const endpoint=createServer(async(req,res)=>{
  if(!req.url.endsWith("/responses")){res.writeHead(404);res.end();return;}
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=JSON.parse(Buffer.concat(chunks));
  calls++;
  if(calls===1)advertised=body.tools?.some(t=>t.name===tool)||
    JSON.stringify(body.input).includes('coffee_remote_status(args:'); // Codex Code Mode
  else received=JSON.stringify(body.input).includes('inspect only');
  const response={id:'resp_fixture_'+calls,object:'response',created_at:1,status:'in_progress',model:body.model,output:[]};
  const item=calls===1?{type:'function_call',id:'fc_fixture',call_id:'call_fixture',name:tool,arguments:'{}'}:
   {type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:'fixture complete',annotations:[]}]};
  res.writeHead(200,{'content-type':'text/event-stream'});let sequence=0;
  const emit=(type,payload)=>res.write(`event: ${type}\ndata: ${JSON.stringify({type,sequence_number:sequence++,...payload})}\n\n`);
  emit('response.created',{response});
  emit('response.output_item.added',{output_index:0,item:{...item,...(item.type==='function_call'?{arguments:''}:{content:[],status:'in_progress'})}});
  if(item.type==='function_call'){
   emit('response.function_call_arguments.delta',{item_id:item.id,output_index:0,delta:item.arguments});
   emit('response.function_call_arguments.done',{item_id:item.id,output_index:0,arguments:item.arguments});
  }else emit('response.output_text.delta',{item_id:item.id,output_index:0,content_index:0,delta:'fixture complete'});
  emit('response.output_item.done',{output_index:0,item});
  emit('response.completed',{response:{...response,status:'completed',output:[item],usage:{input_tokens:1,output_tokens:1,total_tokens:2,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}}});res.end();
 });
 await new Promise(resolve=>endpoint.listen(0,'127.0.0.1',resolve));
 const config={model:'gpt-6.3-astra',model_provider:'fixture','model_providers.fixture.name':'fixture',
  'model_providers.fixture.base_url':`http://127.0.0.1:${endpoint.address().port}/v1`,
  'model_providers.fixture.wire_api':'responses','model_providers.fixture.requires_openai_auth':false};
 const factory=new CodexSessionFactory({cwd:root,codexHome:join(root,'codex'),cliPath:process.argv[2]??'codex',sandbox:'read-only',approvalPolicy:'never',
  desktopRouter:true,desktopStatus:async()=>{lookups++;return {state:'view',purpose:'testing'};},
  args:Object.entries(config).flatMap(([key,value])=>['-c',`${key}=${JSON.stringify(value)}`])});
 const waitFor=async predicate=>{
  for(let attempt=0;attempt<750;attempt++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,20));}
  assert.ok(predicate(),'Desktop discovery did not arrive');
 };
 try{
  await mkdir(join(root,'codex'));
  const session=await factory.create({sessionId:'route-fixture'}),events=[];
  session.onEvent(event=>events.push(event));await session.prompt('Check the remote application.');
  await waitFor(()=>events.some(event=>event.type==='agent_settled'));
  assert.equal(advertised,true,'native tool not advertised');
  assert.equal(lookups,1,'Host did not receive exactly one native callback');
  assert.equal(received,true,'status not returned to the next inference');
  assert.equal(calls,2);
  console.log('NATIVE_CODEX_DESKTOP_DISCOVERY_OK');
 }finally{
  try{await factory.close();}
  finally{await new Promise(resolve=>endpoint.close(resolve));await rm(root,{recursive:true,force:true});}
 }
}
