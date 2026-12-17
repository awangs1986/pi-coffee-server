import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import type {RunnerOperation,RunnerResult} from '../runner-ssh.js';

type Transport=(operation:RunnerOperation)=>Promise<RunnerResult>;
const archive=fileURLToPath(new URL('../../../packages/desktop-runner/coffee-031.zip',import.meta.url));
const digest='f7fe504783c016beea78f59067f59da64c632707781892395b77808aa63df165';

// SSH deploys the application only. All window access uses the paired TLS connection.
export async function launchWindows(device:string,run:Transport){
  if(!/^[a-f0-9-]{36}$/.test(device))throw Error('Invalid device');
  if(createHash('sha256').update(await readFile(archive)).digest('hex')!==digest)throw Error('Invalid package');
  const nonce=randomUUID();
  const init=String.raw`
$root=Join-Path $env:LOCALAPPDATA '.coffee-desktop'
$cfg=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $root 'device.json')|ConvertFrom-Json
if($cfg.id -ne '${device}'){throw 'Target changed'}
$zip=Join-Path $root '${nonce}.zip'
$app=Join-Path $root 'assistant-${digest.slice(0,16)}'
$entry=Join-Path $app 'start-interactive.ps1'
`;
  const execute=async(command:string)=>{
    const result=await run({kind:'exec',environment:'windows',command:init+command,desktopSetup:true});
    if(result.code!==0)throw Error('Desktop setup failed');
    return result.stdout.trim();
  };
  const path=await execute(`
if(Test-Path -LiteralPath $entry -PathType Leaf){Write-Output 'installed'}
else{Write-Output ($zip.Replace('\\','/'))}`);
  if(path!=='installed'){
    if(!/^[a-z]:\/[^\r\n]*$/i.test(path)||!path.endsWith('/.coffee-desktop/'+nonce+'.zip'))throw Error('Invalid package destination');
    const upload=await run({kind:'upload',local:archive,remote:path,desktopSetup:true});
    if(upload.code!==0)throw Error('Desktop upload failed');
  }
  const result=await execute(`
if(Test-Path -LiteralPath $zip){
 $stage=Join-Path $root '${nonce}.extract'
 try{
  if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne '${digest}'){throw 'Invalid package'}
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory($zip,$stage)
  if(!(Test-Path -LiteralPath $entry)){[IO.Directory]::Move($stage,$app)}
 }finally{
  [IO.File]::Delete($zip)
  if([IO.Directory]::Exists($stage)){[IO.Directory]::Delete($stage,$true)}
 }
}
& (Get-Process -Id $PID).Path -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File $entry -Device '${device}'`);
  if(result==='started')return;
  return ['desktop_login_required','desktop_runtime_unavailable'].includes(result)?result:'desktop_launch_failed';
}
