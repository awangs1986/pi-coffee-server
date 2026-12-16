import type {DesktopEndpoint} from '../desktop/client.js';
import type { CodexAppServer, Obj } from './rpc.js';
import {setTimeout as pause} from 'node:timers/promises';

export interface DesktopLaunch extends DesktopEndpoint {
  reportToolsReady:(ready:boolean)=>void;
}

/** Inventory can trail thread/start. Only retry metadata, never tool calls. */
export async function desktopToolsReady(server:Pick<CodexAppServer,'request'>,threadId:string,access:DesktopLaunch['access']){
  const end=performance.now()+5000;
  let wait=100;
  while(performance.now()<end){
    try{
      const timeout=Math.max(1,Math.ceil(end-performance.now()));
      const result=await server.request('mcpServerStatus/list',{threadId,serverName:'coffee_desktop',detail:'toolsAndAuthOnly'},timeout) as Obj;
      const row=Array.isArray(result.data)?(result.data as Obj[]).find(item=>item?.name==='coffee_desktop'):undefined;
      if(row?.toolsError)return false;
      if(row?.tools&&typeof row.tools==='object'){
        const tools=Object.keys(row.tools).sort();
        if(tools.length)return tools.join(',')===(access==='session'?'inspect,run,status':access==='control'?'inspect,run':'inspect');
      }
    }catch{return false;}
    await pause(Math.min(wait,Math.max(1,end-performance.now())));
    wait=Math.min(500,wait*2);
  }
  return false;
}

/** Persist only a capability-free function declaration. Never persist a lease. */
export const desktopDiscovery:Obj={
  type:'function',name:'coffee_remote_status',deferLoading:false,
  description:'Check PI Coffee Desktop Runner before remote computer use, screenshots or GUI tests. Use coffee_desktop.inspect then, if allowed, coffee_desktop.run. SSH is for commands and files only.',
  inputSchema:{type:'object',properties:{},additionalProperties:false},
};
export type DesktopStatus=()=>Promise<{state:string;purpose?:string}>;
export async function discoverDesktop(params:Obj,threadId:string,status?:DesktopStatus):Promise<Obj>{
  const invalid={success:false,errorMessage:'Desktop status unavailable. Do not replay input.'};
  if(!status||params.threadId!==threadId||params.namespace!=null||params.tool!==desktopDiscovery.name||
     !params.arguments||typeof params.arguments!=='object'||Array.isArray(params.arguments)||Object.keys(params.arguments).length)return invalid;
  try{
    const {state,purpose}=await status();
    const next=state==='control'?'inspect before run, verify the result':state==='view'?'inspect only':
      state==='tools_unavailable'?'Desktop tool inventory failed. Reconnect the CLI and check Desktop Runner. Do not switch targets or replay input.':
      state==='preparing'?'wait for tools':state==='disabled'?'ask operator to enable Desktop Runner':
      'use coffee_desktop.inspect to request the selected window in this conversation';
    return {success:true,contentItems:[{type:'inputText',text:JSON.stringify({state,purpose,next})}]};
  }catch{return invalid;}
}
