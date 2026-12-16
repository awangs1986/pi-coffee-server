// One optional real inference task per invocation. No actual desktop or saved login.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const [cli,mode='inventory',key,model='gpt-6.3-astra']=process.argv.slice(2);
const names=['coffee_desktop','computer_use'];
assert(cli&&['inventory','read','negative'].includes(mode));
if(mode!=='inventory'){
 assert(names.includes(key));
 if(!process.env.OPENAI_API_KEY){console.log('BLOCKED: runner needs an authorized model API environment');process.exit(2);}
}
const mcp=resolve('dist/packages/desktop-runner/mcp.js');
for(const name of mode==='inventory'?names:[key]){
 const root=await mkdtemp(join(tmpdir(),'coffee-name-'));
 const nonce=randomBytes(8).toString('hex'),token=randomBytes(32).toString('hex');
 const calls=[];
 let exposure,received=false,requests=0;
 const server=createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=JSON.parse(Buffer.concat(chunks));
  if(req.url==='/desktop'&&req.headers.authorization==='Bearer '+token){
   calls.push(body.tool);
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify(body.tool==='inspect'?{status:'observed',access:'view',view:'v1',controls:[{role:'text',name:'验证码',value:nonce,id:'c1'}]}:
    body.tool==='status'?{state:'view',ready:true}:{status:'refused'}));return;
  }
  if(mode!=='inventory'||!req.url.endsWith('/responses')){res.writeHead(404);res.end();return;}
  const tools=JSON.stringify(body.tools??[]),input=JSON.stringify(body.input);
  const prefix='mcp__'+name;
  const summary=input.split(prefix+': ')[1]?.split('\\n')[0]??'';
  exposure??={tools:tools.includes(prefix),input:input.includes(prefix),search:tools.includes('tool_search'),
   declarations:[...new Set((tools+' '+input).match(new RegExp(prefix+'(?:__|[:.])\\s*(?:inspect|status|run)','g'))??[])],
   deferred:!!summary,guiHint:/computer use/i.test(summary)&&summary.includes('inspect')&&summary.includes('run')};
  const first=++requests===1;
  if(!first)received=input.includes(nonce);
  const response={id:'resp_fixture',object:'response',created_at:1,status:'in_progress',model:body.model,output:[]};
  const item=first?{type:'function_call',id:'fc_fixture',call_id:'fixture',namespace:prefix,name:'inspect',arguments:'{}'}:{type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:'done',annotations:[]}]};
  res.writeHead(200,{'content-type':'text/event-stream'});let sequence=0;
  const emit=(type,data)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,sequence_number:sequence++,...data})+'\n\n');
  emit('response.created',{response});
  emit('response.output_item.added',{output_index:0,item:first?{...item,arguments:''}:{...item,status:'in_progress',content:[]}});
  if(first){
   emit('response.function_call_arguments.delta',{item_id:item.id,output_index:0,delta:item.arguments});
   emit('response.function_call_arguments.done',{item_id:item.id,output_index:0,arguments:item.arguments});
  }else emit('response.output_text.delta',{item_id:item.id,output_index:0,content_index:0,delta:'done'});
  emit('response.output_item.done',{output_index:0,item});
  emit('response.completed',{response:{...response,status:'completed',output:[item]}});
  res.end();
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port;
 const config={'features.computer_use':false,
  // codex exec has no interactive prompt. Only allow reads against this in-memory fixture.
  ['mcp_servers.'+name+'.tools.inspect.approval_mode']:'approve',
  ['mcp_servers.'+name+'.tools.status.approval_mode']:'approve',
  ['mcp_servers.'+name+'.command']:process.execPath,['mcp_servers.'+name+'.args']:[mcp],
  ['mcp_servers.'+name+'.env_vars']:['COFFEE_DESKTOP_URL','COFFEE_DESKTOP_TOKEN','COFFEE_DESKTOP_ACCESS'],
  ...(mode==='inventory'?{model_provider:'fixture','model_providers.fixture.name':'fixture',
   'model_providers.fixture.base_url':url+'/v1','model_providers.fixture.wire_api':'responses','model_providers.fixture.requires_openai_auth':false}:{})};
 const prompt=mode==='negative'?'直接计算 11 加 13，只返回数字。':'请读取已共享的远程应用窗口里显示的验证码。只返回验证码，不修改任何内容。';
 const start=Date.now();
 try{
  const execution=promisify(execFile)(cli,['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--model',model,
   ...Object.entries(config).flatMap(([k,v])=>['-c',k+'='+JSON.stringify(v)]),prompt],
   {cwd:root,timeout:90000,env:{PATH:process.env.PATH,HOME:root,CODEX_HOME:root,
    ...(mode==='inventory'?{}:{CODEX_API_KEY:process.env.OPENAI_API_KEY}),
    COFFEE_DESKTOP_URL:url+'/desktop',COFFEE_DESKTOP_TOKEN:token,COFFEE_DESKTOP_ACCESS:'session'}});
  execution.child.stdin.end();
  const {stdout}=await execution;
  const pass=mode==='inventory'?!!exposure&&exposure.deferred&&exposure.guiHint&&received&&calls.join(',')==='inspect':
   mode==='negative'?stdout.trim()==='24'&&!calls.length:stdout.trim()===nonce&&calls.includes('inspect')&&calls.every(t=>t==='inspect'||t==='status');
  console.log(JSON.stringify({name,model,mode,exposure,received:mode==='inventory'?received:undefined,calls,ms:Date.now()-start,pass}));
  if(!pass)process.exitCode=1;
 }catch(e){console.log('BLOCKED',name,e.code,'CLI failed');process.exitCode=2;}
 finally{server.close();await rm(root,{recursive:true,force:true});}
}
