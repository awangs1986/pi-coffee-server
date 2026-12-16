import {it,expect,vi} from 'vitest';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {CodexSessionFactory} from '../src/host/codex-adapter.js';
import {discoverDesktop,desktopToolsReady} from '../src/host/codex/desktop.js';
import hostEnvironment from '../src/host/pi-environment-extension.js';

it.each([false,true])('Codex reserves input only with an endpoint (connected=%s)',async connected=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-admission-'));
 const home=join(root,'home'),cli=join(root,'codex');
 await mkdir(home);
 await writeFile(cli,`#!/bin/sh
for arg in "$@"; do
 case "$arg" in
   features.computer_use=false) echo disabled >> "$CODEX_HOME/flags";;
   mcp_servers.coffee_desktop.command=*) echo coffee >> "$CODEX_HOME/flags";;
   app-server) echo started >> "$CODEX_HOME/flags";;
 esac
done
exec "${process.execPath}" "${resolve('test/fixtures/fake-codex-app-server.mjs')}" "$@"
`,{mode:0o700});
 const reports:boolean[]=[];
 const factory=new CodexSessionFactory({cwd:root,codexHome:home,cliPath:cli,
  desktopStatus:async()=>({state:'disabled'}),desktopContext:async()=>connected?{
   url:'http://127.0.0.1:42/desktop',token:'fixture',access:'session',reportToolsReady:ok=>reports.push(ok)
  }:undefined});
 try{
  if(connected)await writeFile(join(home,'desktop-incomplete'),'');
  await factory.create({sessionId:'sample'});
  expect((await readFile(join(home,'flags'),'utf8')).trim().split('\n').sort()).toEqual(connected?['coffee','disabled','started']:['started']);
  expect(reports).toEqual(connected?[false]:[]);
 }finally{await factory.close();await rm(root,{recursive:true,force:true});}
});

it('never recommends an unavailable inspect tool after a partial MCP inventory',async()=>{
 const ok=await desktopToolsReady({request:async()=>({data:[{name:'coffee_desktop',tools:{inspect:{},run:{}}}]})},'task','session');
 expect(ok).toBe(false);
 const reply=await discoverDesktop({threadId:'task',tool:'coffee_remote_status',arguments:{}},'task',async()=>({state:'tools_unavailable'}));
 expect(reply.success).toBe(true);
 expect(JSON.stringify(reply)).not.toContain('coffee_desktop.inspect');
});

it.each([false,true])('Pi suppresses native input only for a configured channel (%s)',async connected=>{
 const handlers:Record<string,Function>={};
 try{
  vi.stubEnv('PI_COFFEE_DESKTOP_ROUTER','on');
  vi.stubEnv('COFFEE_DESKTOP_URL',connected?'http://127.0.0.1:42/desktop':undefined);
  vi.stubEnv('COFFEE_DESKTOP_ACCESS',connected?'session':undefined);
  vi.stubEnv('COFFEE_DESKTOP_TOKEN',connected?'fixture':undefined);
  await hostEnvironment({on:(key:string,fn:Function)=>handlers[key]=fn,registerTool(){},registerCommand(){}} as never);
  expect(handlers.tool_call({toolName:'computer_use'})?.block??false).toBe(connected);
 }finally{vi.unstubAllEnvs();}
});
