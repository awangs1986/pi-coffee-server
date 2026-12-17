import {fileURLToPath} from 'node:url';

export interface DesktopEndpoint {url:string;token:string;access:'view'|'control'|'session';dispose?:()=>void}
export function desktopEnvironment(ctx?:DesktopEndpoint):Record<string,string>{
  return ctx?{COFFEE_DESKTOP_URL:ctx.url,COFFEE_DESKTOP_TOKEN:ctx.token,COFFEE_DESKTOP_ACCESS:ctx.access}:{};
}
export function desktopServer(){
  return {command:process.execPath,args:[fileURLToPath(new URL('../../../packages/desktop-runner/mcp.js',import.meta.url)),'--report-inventory']};
}
export function endpoint(env=process.env):DesktopEndpoint|undefined{
  const {COFFEE_DESKTOP_URL:url,COFFEE_DESKTOP_TOKEN:token,COFFEE_DESKTOP_ACCESS:access}=env;
  if(!url||!/^http:\/\/127\.0\.0\.1:\d+\/desktop$/.test(url)||!token||(access!=='control'&&access!=='view'&&access!=='session'))return;
  return {url,token,access};
}
export async function desktopRequest(ctx:DesktopEndpoint,tool:string,args:unknown,cancel?:AbortSignal){
  const timeout=AbortSignal.timeout(ctx.access==='session'&&tool==='inspect'?220000:20000);
  const response=await fetch(ctx.url,{method:'POST',redirect:'error',signal:cancel?AbortSignal.any([timeout,cancel]):timeout,
    headers:{authorization:'Bearer '+ctx.token,'content-type':'application/json'},body:JSON.stringify({tool,args})});
  if(!response.ok)throw Error('Desktop unavailable. Check the desktop status in this conversation. Do not repeat input.');
  return response.json();
}
export async function callDesktop(ctx:DesktopEndpoint,tool:string,args:unknown,cancel?:AbortSignal){
  if(tool!=='inspect'&&!(tool==='run'&&ctx.access!=='view')&&!(tool==='status'&&ctx.access==='session'))throw Error('Desktop operation not granted');
  const {image,...report}=await desktopRequest(ctx,tool,args,cancel);
  const content:({type:'text';text:string}|{type:'image';mimeType:string;data:string})[]=[{type:'text',text:JSON.stringify(report)}];
  if(image?.mimeType==='image/jpeg'||image?.mimeType==='image/png')content.push({type:'image',mimeType:image.mimeType,data:image.data});
  return {isError:tool!=='status'&&!['verified','observed','delivered'].includes(report.status),content};
}
export const isDesktopTool=(name:unknown)=>typeof name==='string'&&/coffee_desktop/i.test(name);
export const privateOutput='Desktop Runner · 仅向当前模型返回窗口内容';

/** Pi includes arguments and images in live events as well as durable tool results.
 * Transform the display copy only, never the model's input. */
export function projectDesktopEvent<T>(event:T):T{
  if(!event||typeof event!=='object')return event;
  const e=event as Record<string,any>;
  if(isDesktopTool(e.toolName)){
    return {type:e.type,toolName:e.toolName,toolCallId:e.toolCallId,args:{},isError:e.isError,
      result:{content:[{type:'text',text:privateOutput}]}} as T;
  }
  const clean=(message:any)=>{
    if(!message||typeof message!=='object')return message;
    if(isDesktopTool(message.toolName))return {role:message.role,toolName:message.toolName,toolCallId:message.toolCallId,
      isError:message.isError,content:[{type:'text',text:privateOutput}]};
    if(!Array.isArray(message.content))return message;
    return {...message,content:message.content.map((part:any)=>isDesktopTool(part?.name??part?.toolName)
      ?{type:part.type,id:part.id,name:part.name??part.toolName,arguments:{}}:part)};
  };
  if(e.assistantMessageEvent?.type?.startsWith('toolcall')&&
     [e.message,e.assistantMessageEvent.partial].some(m=>Array.isArray(m?.content)&&m.content.some((b:any)=>isDesktopTool(b?.name))))
    return {type:e.type,message:clean(e.message)} as T;
  if(e.message||e.messages||e.toolResults||e.assistantMessageEvent?.partial){
    return {...e,...(e.message?{message:clean(e.message)}:{}),
      ...(Array.isArray(e.messages)?{messages:e.messages.map(clean)}:{}),
      ...(Array.isArray(e.toolResults)?{toolResults:e.toolResults.map(clean)}:{}),
      ...(e.assistantMessageEvent?.partial?{assistantMessageEvent:{...e.assistantMessageEvent,partial:clean(e.assistantMessageEvent.partial)}}:{})} as T;
  }
  return event;
}
