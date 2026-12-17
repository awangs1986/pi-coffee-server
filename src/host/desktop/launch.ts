import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import type {RunnerOperation,RunnerResult} from '../runner-ssh.js';

import type {TransferServer} from '../transfer.js';

export type DesktopTransfer=Pick<TransferServer,'offerDesktopPackage'>;
type Transport=(operation:RunnerOperation)=>Promise<RunnerResult>;
const archive=fileURLToPath(new URL('../../../packages/desktop-runner/coffee-031.zip',import.meta.url));
const digest='f7fe504783c016beea78f59067f59da64c632707781892395b77808aa63df165';

type Exec=(script:string,timeoutMs:number,input?:Buffer)=>Promise<string>;
const changed='desktop_target_changed';
const mismatch='desktop_hash_mismatch';
const verify=String.raw`
if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne '${digest}'){
 Write-Output 'desktop_hash_mismatch'
 return
}
Write-Output 'verified'`;

// Short command-only fallback for SSH servers without SFTP or working stdin.
// Use independent files so partial commands cannot append data twice.
async function writeParts(bytes:Buffer,exec:Exec,remaining:()=>number){
  const size=1200;
  const count=Math.ceil(bytes.length/size);
  const created=await exec("[void][IO.Directory]::CreateDirectory($parts); Write-Output 'ready'",remaining());
  if(created!=='ready')return created;
  let next=0;
  let failure:string|undefined;
  async function send(){
    while(!failure&&next<count){
      const index=next++;
      const data=bytes.subarray(index*size,(index+1)*size).toString('base64');
      const result=await exec(`
[IO.File]::WriteAllBytes((Join-Path $parts '${index}.part'),[Convert]::FromBase64String('${data}'))
Write-Output 'written'`,remaining());
      if(result!=='written'&&(!failure||result===changed))failure=result||'desktop_part_failed';
    }
  }
  await Promise.all([send(),send()]);
  if(failure)return failure;
  return exec(`
$zip="$baseZip.assembled"
$out=[IO.File]::Open($zip,'CreateNew','Write','None')
try{
 for($i=0;$i -lt ${count};$i++){
  $part=[IO.File]::ReadAllBytes((Join-Path $parts "$i.part"))
  $out.Write($part,0,$part.Length)
 }
}finally{$out.Dispose()}
${verify}`,remaining());
}

// Only the immutable ZIP can be retried. Never replay a launch or GUI operation.
export async function launchWindows(device:string,run:Transport,current:()=>boolean=()=>true,transfer?:DesktopTransfer){
  if(!/^[a-f0-9-]{36}$/.test(device))return 'desktop_invalid_device';
  const bytes=await readFile(archive).catch(()=>undefined);
  if(!bytes||createHash('sha256').update(bytes).digest('hex')!==digest)return 'desktop_package_invalid';
  const nonce=randomUUID();
  const init=String.raw`
$root=Join-Path $env:LOCALAPPDATA '.coffee-desktop'
$cfg=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $root 'device.json')|ConvertFrom-Json
if($cfg.id -ne '${device}'){Write-Output 'desktop_target_changed';return}
$zip=Join-Path $root '${nonce}.zip'
$baseZip=$zip
$parts="$baseZip.parts"
$app=Join-Path $root 'assistant-${digest.slice(0,16)}'
$entry=Join-Path $app 'start-interactive.ps1'
`;
  const cleanup=`
foreach($file in @($baseZip,"$baseZip.direct","$baseZip.stream","$baseZip.assembled")){
 try{[IO.File]::Delete($file)}catch{}
}
if([IO.Directory]::Exists($parts)){[IO.Directory]::Delete($parts,$true)}`;
  const exec:Exec=async(script,timeoutMs,input)=>{
    if(!current()&&script!==cleanup)return changed;
    if(timeoutMs<1)return 'desktop_transfer_timeout';
    try{
      const result=await run({kind:'exec',environment:'windows',command:init+script,
        desktopSetup:true,desktopTimeoutMs:timeoutMs,...(input?{desktopInput:input}:{})});
      return result.code===0?result.stdout.trim():'desktop_command_failed';
    }catch(error){
      if(error instanceof Error&&error.message==='target_changed')return changed;
      return error instanceof Error&&error.message==='Remote operation timed out'?'desktop_transfer_timeout':'desktop_command_failed';
    }
  };
  const path=await exec(String.raw`
if(Test-Path -LiteralPath $entry -PathType Leaf){Write-Output 'installed'}
else{Write-Output ($zip.Replace('\','/'))}`,8000);
  if(path===changed)return changed;
  if(path!=='installed'){
    if(!/^[a-z]:\/[^\r\n]*$/i.test(path)||!path.endsWith('/.coffee-desktop/'+nonce+'.zip'))
      return 'desktop_package_probe_failed';
    if(!current())return changed;
    const deadline=performance.now()+165000;
    const remaining=()=>Math.ceil(deadline-performance.now());
    try{
      let result='';
      let suffix='';
      const offer=transfer?.offerDesktopPackage(bytes,current);
      if(offer){
        try{
          const address=new URL(offer.url);
          if(!['http:','https:'].includes(address.protocol)||address.username||address.password)
            throw Error('Invalid transfer address');
          // The short ticket travels only on the bound SSH pipe, outside URLs and argv.
          result=await exec(`
$zip="$baseZip.direct"
$ticket=[Console]::ReadLine()
$headers=@{Authorization="Bearer $ticket"}
Invoke-WebRequest -UseBasicParsing -Uri '${address.href.replaceAll("'","''")}' -Headers $headers -MaximumRedirection 0 -TimeoutSec 6 -OutFile $zip
${verify}`,8000,Buffer.from(offer.ticket+'\n','ascii'));
        }catch{
          result='desktop_direct_failed';
        }finally{offer.revoke();}
        if(result===changed||!current())return changed;
        if(result==='verified')suffix='.direct';
        else console.warn('Desktop package direct download unavailable. Trying SCP.');
      }
      if(result!=='verified'){
        try{
          const upload=await run({kind:'upload',local:archive,remote:path,desktopSetup:true,desktopTimeoutMs:10000});
          if(upload.code===0)result=await exec(verify,5000);
        }catch(error){
          if(error instanceof Error&&error.message==='target_changed')return changed;
        }
      }
      if(result===changed)return changed;
      if(result!=='verified'){
        console.warn('Desktop package SCP failed or unverified. Trying SSH stream.');
        suffix='.stream';
        result=await exec(`
$zip="$baseZip.stream"
$source=[Console]::OpenStandardInput()
$out=[IO.File]::Open($zip,'CreateNew','Write','None')
try{$source.CopyTo($out)}finally{$out.Dispose()}
${verify}`,10000,bytes);
      }
      if(result===changed)return changed;
      if(result!=='verified'){
        console.warn('Desktop package stream failed or unverified. Trying PowerShell parts.');
        suffix='.assembled';
        result=await writeParts(bytes,exec,remaining);
        if(result===changed||result===mismatch||result==='desktop_transfer_timeout')return result;
        if(result!=='verified')return 'desktop_upload_failed';
      }
      const prepared=await exec(`
$zip="$baseZip${suffix}"
$stage="$baseZip.extract"
try{
 if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne '${digest}'){
  Write-Output 'desktop_hash_mismatch'
  return
 }
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 [IO.Compression.ZipFile]::ExtractToDirectory($zip,$stage)
 if(!(Test-Path -LiteralPath $entry)){[IO.Directory]::Move($stage,$app)}
 if(Test-Path -LiteralPath $entry -PathType Leaf){Write-Output 'prepared'}
}finally{
 if([IO.Directory]::Exists($stage)){[IO.Directory]::Delete($stage,$true)}
}`,8000);
      if(prepared===changed||prepared===mismatch)return prepared;
      if(prepared!=='prepared')return 'desktop_extract_failed';
    }finally{
      // Cleanup remains bound to the same runner revision, device and nonce.
      await exec(cleanup,4000);
    }
  }
  const result=await exec(`
& (Get-Process -Id $PID).Path -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File $entry -Device '${device}'`,45000);
  if(result==='started')return;
  return [changed,'desktop_login_required','desktop_runtime_unavailable'].includes(result)?result:'desktop_start_failed';
}
