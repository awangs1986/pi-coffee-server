import {it,expect} from 'vitest';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {launchWindows} from '../src/host/desktop/launch.js';
import {runnerInvocation,type RunnerOperation} from '../src/host/runner-ssh.js';

const archive=new URL('../packages/desktop-runner/coffee-031.zip',import.meta.url);
const ok=(stdout='')=>({code:0,stdout,stderr:''});
const failed={code:255,stdout:'',stderr:'scp: Connection closed'};

function endpoint(mode:'direct'|'direct-failed'|'installed'|'scp'|'stream'|'parts'|'corrupt'|'changed'|'start-error'){
  const events:string[]=[];
  let active=true;
  const parts:Buffer[]=[];
  const target=randomUUID();
  let streamed:Buffer|undefined;
  const run=async(op:RunnerOperation)=>{
    if(op.kind==='upload'){
      events.push('scp');
      return mode==='scp'||mode==='start-error'?ok():failed;
    }
    if(op.kind!=='exec')throw Error('Unexpected transport');
    const command=op.command;
    const invocation=runnerInvocation({id:target,host:'test.invalid',username:'test',port:22,
      name:'Test',platform:'windows',workdir:''},'/tmp/known_hosts',op,true);
    expect(invocation.args.at(-1)!.length).toBeLessThan(8192);
    expect(command).toContain(target);
    if(command.includes("Write-Output 'installed'")){
      const name=command.match(/'([a-f0-9-]+\.zip)'/)![1];
      return ok(mode==='installed'?'installed':'C:/Test Profile/.coffee-desktop/'+name);
    }
    if(command.includes('Invoke-WebRequest')){
      events.push('direct');
      expect(command).not.toContain('fixture-ticket');
      expect(op.desktopInput?.toString().trim()).toBe('fixture-ticket');
      return mode==='direct'?ok('verified'):failed;
    }
    if(command.includes('OpenStandardInput')){
      events.push('stream');
      if(mode==='changed')return ok('desktop_target_changed');
      if(mode==='parts')throw Error('stream interrupted');
      streamed=op.desktopInput;
      return ok(mode==='corrupt'?'desktop_hash_mismatch':'verified');
    }
    if(command.includes('CreateDirectory($parts)'))return ok('ready');
    if(command.includes('FromBase64String')){
      const [,index,data]=command.match(/'(\d+)\.part'.*?FromBase64String\('([^']+)'\)/s)!;
      parts[Number(index)]=Buffer.from(data,'base64');
      return ok('written');
    }
    if(command.includes('ExtractToDirectory')){
      events.push('extract');
      return ok('prepared');
    }
    if(command.includes('Get-FileHash')){
      events.push('verify');
      return ok(mode==='corrupt'?'desktop_hash_mismatch':'verified');
    }
    if(command.includes(' -File $entry')){
      events.push('start');
      return mode==='start-error'?failed:ok('started');
    }
    if(command.includes('Delete('))return ok();
    throw Error('Unexpected command');
  };
  return {events,parts,streamed:()=>streamed,cancel:()=>{active=false;},
    launch:(transfer?:Parameters<typeof launchWindows>[3])=>launchWindows(target,run,()=>active,transfer)};
}

it('falls back after SCP closes and sends the original archive through SSH stdin',async()=>{
  const host=endpoint('stream');
  expect(await host.launch()).toBeUndefined();
  expect(host.streamed()).toEqual(await readFile(archive));
  expect(host.events).toEqual(['scp','stream','extract','start']);
});

it('reassembles byte-identical bounded parts after both SFTP and stdin failed',async()=>{
  const host=endpoint('parts');
  expect(await host.launch()).toBeUndefined();
  expect(host.parts.length).toBeGreaterThan(1);
  expect(Buffer.concat(host.parts)).toEqual(await readFile(archive));
  expect(host.events).toEqual(['scp','stream','verify','extract','start']);
});

it('keeps the normal and already installed paths fast',async()=>{
  const cached=endpoint('installed');
  expect(await cached.launch()).toBeUndefined();
  expect(cached.events).toEqual(['start']);
  const normal=endpoint('scp');
  expect(await normal.launch()).toBeUndefined();
  expect(normal.events).toEqual(['scp','verify','extract','start']);
});

it('rejects corrupt packages and changed targets before extracting or starting',async()=>{
  const corrupt=endpoint('corrupt');
  expect(await corrupt.launch()).toBe('desktop_hash_mismatch');
  expect(corrupt.events).toEqual(['scp','stream','verify']);
  const changed=endpoint('changed');
  expect(await changed.launch()).toBe('desktop_target_changed');
  expect(changed.parts).toHaveLength(0);
  expect(changed.events).toEqual(['scp','stream']);
});

it('never retries a launch after an uncertain result',async()=>{
  const host=endpoint('start-error');
  expect(await host.launch()).toBe('desktop_start_failed');
  expect(host.events).toEqual(['scp','verify','extract','start']);
});

it('does not begin a transfer after the caller stops the desktop request',async()=>{
  const host=endpoint('stream');
  host.cancel();
  expect(await host.launch()).toBe('desktop_target_changed');
  expect(host.events).toEqual([]);
});

it('prefers a single direct download and revokes its ticket before falling back',async()=>{
  for(const scenario of ['direct','direct-failed'] as const){
    const host=endpoint(scenario);
    const transfer={offerDesktopPackage:()=>({
      url:'http://127.0.0.1:53319/api/localsend/v2/desktop-package',
      ticket:'fixture-ticket',revoke:()=>{host.events.push('revoked');}
    })};
    expect(await host.launch(transfer)).toBeUndefined();
    expect(host.events).toEqual(scenario==='direct'
      ? ['direct','revoked','extract','start']
      : ['direct','revoked','scp','stream','extract','start']);
  }
});
