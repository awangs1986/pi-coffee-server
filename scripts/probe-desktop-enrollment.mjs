// Explicit Windows/WSL fixture only. Never touch an actual user's pairing.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {X509Certificate,createPrivateKey} from 'node:crypto';
import {pairWindows} from '../dist/src/host/desktop/enrollment.js';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';

const local=await mkdtemp(join(tmpdir(),'coffee-enroll-'));
const shell='/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
const temp=execFileSync(shell,['-NoProfile','-NonInteractive','-Command','[IO.Path]::GetTempPath()'],{cwd:'/mnt/c',encoding:'utf8'}).trim();
const root=await mkdtemp(join(execFileSync('wslpath',['-u',temp],{encoding:'utf8'}).trim(),'coffee-pair-fixture-'));
const profile=execFileSync('wslpath',['-w',root],{encoding:'utf8'}).trim();
const bridge=new DesktopBridge({root:local,bind:'127.0.0.1',port:0});
try{
 await bridge.start();
 const exec=async script=>{
  const command="$ErrorActionPreference='Stop'; $env:LOCALAPPDATA='"+profile+"'; "+script;
  const encoded=Buffer.from(command,'utf16le').toString('base64');
  assert.ok(encoded.length<7100,'command too long for Windows SSH');
  return execFileSync(shell,['-NoProfile','-NonInteractive','-EncodedCommand',encoded],{cwd:root,encoding:'utf8'});
 };
 const id=await pairWindows(exec,bridge.enrollment('a'));
 const config=JSON.parse(await readFile(join(root,'.coffee-desktop','device.json'),'utf8'));
 assert.equal(config.id,id);
 assert.ok(new X509Certificate(config.cert).checkPrivateKey(createPrivateKey(config.key)));
 assert.equal(await pairWindows(exec,bridge.enrollment('a')),id);
 await assert.rejects(pairWindows(exec,bridge.enrollment('b')),/conflict/);
 const list=await bridge.handle('a',{action:'list'});
 assert.equal(list.devices.length,1);
 console.log('WINDOWS_PAIR_OK first, certificate, reuse, account separation');
}finally{
 await bridge.close();
 await rm(local,{recursive:true,force:true});
 await rm(root,{recursive:true,force:true});
}
