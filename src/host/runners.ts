import {launchWindows,type DesktopTransfer} from './desktop/launch.js';
import {pairWindows,type Enrollment} from './desktop/enrollment.js';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,rm,chmod} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runRunner, type RunnerOperation} from './runner-ssh.js';

export interface Runner {id:string;name:string;host:string;port:number;username:string;platform:'linux'|'macos'|'wsl'|'windows';workdir:string;credentialFile?:string;}
type RunnerView=Omit<Runner,'credentialFile'>&{hasPassword:boolean};
const idPattern=/^[a-f0-9-]{36}$/;
const text=(value:unknown,max:number)=>typeof value==='string' && value.length<=max && !/[\x00-\x1f\x7f]/.test(value);
function validate(input:unknown):Omit<Runner,'id'|'credentialFile'>{
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid runner');
 const r=input as Record<string,unknown>;
 if(!text(r.name,80)||!(r.name as string).trim())throw new Error('Enter a server name');
 if(typeof r.host!=='string'||r.host.length>253||! /^(?:[a-zA-Z0-9][a-zA-Z0-9.-]*|[a-fA-F0-9]*:[a-fA-F0-9:]+)$/.test(r.host))throw new Error('Invalid SSH host');
 if(typeof r.username!=='string'||! /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/.test(r.username))throw new Error('Invalid SSH username');
 if(!Number.isInteger(r.port)||Number(r.port)<1||Number(r.port)>65535)throw new Error('Invalid SSH port');
 if(!['linux','macos','wsl','windows'].includes(String(r.platform)))throw new Error('Invalid platform');
 if(!text(r.workdir,1024))throw new Error('Invalid working directory');
 if(r.workdir && !(r.platform==='windows'? /^(?:[a-zA-Z]:[\\/]|\\\\)/ : /^\//).test(String(r.workdir)))throw new Error('Use an absolute working directory');
 return {name:(r.name as string).trim(),host:r.host,username:r.username,port:Number(r.port),platform:r.platform as Runner['platform'],workdir:r.workdir as string};
}
const view=({credentialFile,...runner}:Runner):RunnerView=>({...runner,hasPassword:Boolean(credentialFile)});

/** Private per-user state, outside every task's checkout and file-transfer root. */
export class RunnerManager {
 readonly root:string;
 readonly configPath:string;
 private writes:Promise<unknown>=Promise.resolve();
 private testing=false;
 private changes=0;
 private prepared?:{device?:string;id:string;length:number;digest:string;until:number;target:string;generation:number};
 private revision(row:Runner|undefined){return createHash('sha256').update(JSON.stringify(row??null)).digest('hex');}
 private target(row:Runner,device?:string){
  const revision=this.revision(row),generation=this.changes;
  return {purpose:this.purpose,revision,device,windows:row.platform==='windows',
   launch:(id:string,current?:()=>boolean)=>launchWindows(id,async operation=>{
    if(generation!==this.changes)throw Error('target_changed');
    return this.run(row.id,operation,revision);
   },current,this.desktopTransfer),
   pair:(issuer:Enrollment)=>this.serial(async()=>{
    const current=(await this.rows()).find(r=>r.id===row.id);
    if(!current||current.platform!=='windows'||generation!==this.changes||revision!==this.revision(current))throw Error('target_changed');
    const password=current.credentialFile?await readFile(current.credentialFile,'utf8'):undefined;
    return pairWindows(async command=>{
     const result=await runRunner(current,password,join(this.root,'known_hosts'),{kind:'exec',environment:'windows',command,checkDesktop:true});
     if(result.code!==0)throw Error('desktop_ssh_failed');
     return result.stdout;
    },issuer);
   }),match:async(marker:string)=>{
   const selected=await this.serial(async()=>(await this.rows()).find(r=>r.id===row.id));
   if(this.changes!==generation||this.revision(selected)!==revision)throw Error('远程连接已改变，请重新确认');
   const current=await this.matchDesktop(row.id,marker);
   if(this.changes!==generation)throw Error('远程连接已改变，请重新确认');
   return current;
  }};
 }
 async desktopTarget(){
  return this.serial(async()=>{
   const rows=await this.rows();
   if(rows.length>1)throw Error('请先确认唯一的测试机');
   return rows[0]?this.target(rows[0]):undefined;
  });
 }
 async matchDesktop(id:string,marker:string){
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(marker))throw Error('无效的桌面关联');
  const target=async()=>this.serial(async()=>(await this.rows()).find(r=>r.id===id));
  const row=await target();
  if(row?.platform!=='windows')throw Error('请确认所选 Windows 连接');
  const revision=this.revision(row),generation=this.changes;
  const current=async()=>this.revision(await target())===revision&&generation===this.changes;
  const result=await this.run(id,{kind:'exec',environment:'windows',checkDesktop:true,
   command:String.raw`if (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA '.coffee-desktop/${marker}') -PathType Leaf) { Write-Output 'coffee-desktop-match' }`});
  if(result.code!==0||result.stdout.trim()!=='coffee-desktop-match'||!await current())throw Error('共享窗口与所选 SSH 电脑或用户不一致，请重新确认');
  return current;
 }
 async assistance(id:string,text:string,requestId?:string){
  const manager=this.conversations.get(id),prepared=manager?.prepared;
  if(!requestId?.startsWith('web-sshme-'))return;
  const expired=()=>Error('协助请求已过期或目标已变，请重新确认 /sshme');
  if(!manager||!prepared||prepared.id!==requestId)throw expired();
  // Only the attachment manifest may follow the exact Host-prepared prompt.
  const suffix=text.slice(prepared.length);
  if((suffix&&!suffix.startsWith('\n\n[已上传到工作目录的文件]\n'))||
     prepared.digest!==createHash('sha256').update(text.slice(0,prepared.length)).digest('hex'))throw expired();
  const row=await manager.serial(async()=>(await manager.rows())[0]);
  if(manager.prepared!==prepared||prepared.generation!==manager.changes||prepared.until<Date.now()||manager.revision(row)!==prepared.target)throw expired();
  manager.prepared=undefined;
  return {target:manager.target(row,prepared.device)};
 }
 private cliRefreshed=false;
 private readonly conversations=new Map<string,RunnerManager>();
 constructor(root:string,private readonly purpose:'testing'|'sshme'='testing',private readonly desktopTransfer?:DesktopTransfer){this.root=resolve(root);this.configPath=join(this.root,'runners.json');}
 forConversation(id:unknown):RunnerManager {
  if(this.purpose!=='sshme'||typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,128}$/.test(id))throw new Error('A valid conversation is required for SSHME');
  let manager=this.conversations.get(id);if(!manager){manager=new RunnerManager(join(this.root,'conversations',id),'sshme',this.desktopTransfer);this.conversations.set(id,manager);}return manager;
 }
 private testingInstruction():string {
  return `Read ${this.configPath} only when the current request requires remote execution or testing. Do not run tests on this Linux host.`;
 }
 async guidance():Promise<{revision:string;text?:string}>{return this.serial(async()=>{
  if(this.purpose!=='testing')return {revision:'none'};
  const rows=await this.rows();let exists=true;try{await readFile(this.configPath);}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')exists=false;else throw error;}
  if(!exists)return {revision:'none'};
  if(!this.cliRefreshed){await this.persist(rows);this.cliRefreshed=true;}
  return {revision:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),text:rows.length?this.testingInstruction():'No test server is currently configured; do not use previously supplied test-server connections.'};
 });}
 private async rows():Promise<Runner[]>{
  try {const value=JSON.parse(await readFile(this.configPath,'utf8'));if(value.version!==1||!Array.isArray(value.runners))throw new Error('Unsupported runner configuration');return value.runners;}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return [];throw error;}
 }
 private async atomic(path:string,content:string){
  const temp=path+'.'+randomUUID()+'.tmp';
  try{await writeFile(temp,content,{mode:0o600,flag:'wx'});await rename(temp,path);}finally{await rm(temp,{force:true});}
 }
 private async persist(runners:Runner[]){
  const cli=fileURLToPath(new URL('./runner-cli.js',import.meta.url));
  await this.atomic(this.configPath,JSON.stringify({version:1,
   usage:{command:[process.execPath,cli,'--config',this.configPath],operations:['list','exec <id> [--env windows|wsl] -- <shell command>','upload <id> <local path> <absolute remote path>','download <id> <absolute remote path> <local path>'],notes:this.purpose==='sshme'
    ? 'This connection is exclusively for explicit assistance on the Web user computer; it is independent of test servers. Use the command array without concatenating unquoted shell arguments. Use the CLI to keep credentials out of command arguments. Match the confirmed endpoint and platform before each operation. Linux and macOS exec use the native POSIX shell; omit --env. Windows exec uses PowerShell; optionally use --env wsl for its default WSL distribution. WSL has no separate SSH endpoint. Upload/download use absolute native SFTP paths. Remote changes persist. Existing SSH agent/default keys are used when no password is stored.'
    : 'Read this file when remote testing is needed. Execute the command array without concatenating unquoted shell arguments. Use the CLI so credentials stay out of command arguments. One Windows computer provides both environments through the same Windows SSH connection. exec defaults to PowerShell; for Linux use exec <id> --env wsl -- <command>, which invokes wsl.exe and sh in the Windows SSH user’s default distribution. WSL needs no separate IP, credentials or SSH daemon. Test WSL readiness before Linux work. Upload/download use Windows SFTP paths; WSL accesses them through /mnt/c. Remote changes persist. Existing SSH agent/default keys are used when no password is stored.'},
   runners},null,2)+'\n');
 }
 private serial<T>(operation:()=>Promise<T>):Promise<T>{const next=this.writes.then(operation);this.writes=next.catch(()=>undefined);return next;}
 async instruction():Promise<string|undefined>{return this.serial(async()=>{
  if(this.purpose!=='testing')return undefined;
  const rows=await this.rows();if(!rows.length)return undefined;
  // A newly started native session resolves the CLI in the current Host release.
  await this.persist(rows);
  return this.testingInstruction();
 });}
 async list(){await this.writes;return {runners:(await this.rows()).map(view)};}
 async handle(input:Record<string,unknown>,issuer?:Enrollment):Promise<unknown>{
  if(input.action==='list')return this.list();
  if(input.action==='sshme'){
   if(this.purpose!=='sshme')throw new Error('Use the separate SSHME connection');
   if(typeof input.request!=='string'||!input.request.trim()||input.request.length>65536||input.request.includes('\0'))throw new Error('请输入 /sshme 后需要协助的内容');
   await this.writes;
   const row=(await this.rows()).find(r=>r.id===input.id);
   if(!row||!['windows','linux','macos'].includes(row.platform))throw new Error('请先配置你的电脑 SSH 连接');
   const tested=await this.handle({action:'test',id:row.id}) as {ok:boolean;message:string;wslReady?:boolean};
   if(!tested.ok)throw new Error(tested.message);
   await this.serial(async()=>{const current=await this.rows();if(JSON.stringify(current.find(r=>r.id===row.id))!==JSON.stringify(row))throw new Error('连接配置已改变，请重新确认');await this.persist(current);});
   const device=issuer&&row.platform==='windows'?await this.target(row).pair(issuer).catch(()=>undefined):undefined;
   const pointer=`For this explicitly requested assistance only, read the connection configuration at ${this.configPath}.`;
   const latest=(await this.rows()).find(r=>r.id===row.id);
   if(JSON.stringify(latest)!==JSON.stringify(row))throw new Error('连接配置已改变，请重新确认');
   const target=JSON.stringify({id:row.id,host:row.host,port:row.port,username:row.username,platform:row.platform});
   const platform=row.platform==='macos'?'macOS':row.platform==='linux'?'Linux':'Windows';
   const execution=row.platform==='windows'?`Use PowerShell for Windows; WSL is optional and was ${tested.wslReady?'available':'not ready'} during the connection test.`:`Use this ${platform} computer's native POSIX shell through SSH; omit the CLI --env option.`;
   const prompt=`Remote assistance request: ${input.request.trim()}\n\n[SSHME remote assistance]\nThe target is the Web user's ${platform} computer, not your Linux Host. The user confirmed this SSH target: ${target}.\n${pointer}\nRead that configuration and use its CLI with this runner ID; verify the saved endpoint still matches the confirmed target before each operation, and ask the user if it changed. Perform this request on that remote computer, not on the Host. ${execution} Keep passwords out of messages and command arguments. The user authorized the requested assistance, not unrelated changes.`;
   const requestId='web-sshme-'+randomUUID();
   this.prepared={device,id:requestId,length:prompt.length,generation:this.changes,digest:createHash('sha256').update(prompt).digest('hex'),until:Date.now()+600000,target:this.revision(row)};
   return {prompt,requestId,message:tested.message};
  }
  if(input.action==='test'){
   if(this.testing)throw new Error('A connection test is already running');this.testing=true;
   try{
    const ready=(result:{code:number;stdout:string})=>result.code===0&&result.stdout.split(/\r?\n/).includes('coffee-runner-ready');
    const result=await this.run(String(input.id),{kind:'test'});
    if(!ready(result))return {ok:false,code:result.code,message:'SSH 连接失败，请检查 SSH 地址、认证、工作目录和主机密钥。'};
    const row=(await this.rows()).find(r=>r.id===input.id);
    if(row?.platform!=='windows')return {ok:true,message:'SSH 连接正常。'};
    let wslReady=false;
    try{wslReady=ready(await this.run(String(input.id),{kind:'test',environment:'wsl'}));}catch{}
    return {ok:true,wslReady,message:wslReady?'Windows 连接正常；WSL 可用。':'Windows 连接正常；WSL 未就绪，请检查该 Windows 用户的默认发行版。'};
   }
   finally{this.testing=false;}
  }
  if(input.action!=='save'&&input.action!=='delete')throw new Error('Unknown runner action');
  return this.serial(async()=>{
   const rows=await this.rows();
   if(input.action==='delete'){
    const row=rows.find(r=>r.id===input.id);if(!row)throw new Error('Unknown runner');
    await this.persist(rows.filter(r=>r.id!==row.id));this.changes++;if(row.credentialFile)await rm(row.credentialFile,{force:true});return {ok:true};
   }
   const value=validate(input.runner),r=input.runner as Record<string,unknown>;
   if(this.purpose==='testing'&&value.platform!=='windows')throw new Error('请配置 Windows 电脑；Linux 通过这台电脑的 WSL 运行');
   if(this.purpose==='sshme'&&!['windows','linux','macos'].includes(value.platform))throw new Error('Choose Windows, Linux or macOS');
   if(r.password!==undefined&&(!text(r.password,4096)))throw new Error('Invalid SSH password');
   if(r.clearPassword!==undefined&&typeof r.clearPassword!=='boolean')throw new Error('Invalid password option');
   const existing=r.id===undefined?undefined:rows.find(row=>row.id===r.id);
   if(r.id!==undefined&&(!idPattern.test(String(r.id))||!existing))throw new Error('Unknown runner');
   if(existing?.credentialFile && !r.password && !r.clearPassword && ['host','port','username','platform'].some(key=>existing[key as keyof Runner]!==value[key as keyof typeof value]))throw new Error('SSH 地址或用户已改变，请重新输入密码或明确选择 SSH 密钥');
   if(!existing&&rows.length>=1)throw new Error('请编辑现有连接配置');
   await mkdir(this.root,{recursive:true,mode:0o700});await chmod(this.root,0o700);
   const id=existing?.id??randomUUID();
   // A replacement gets its own file so a failed config write cannot change the old credential.
   const replacement=typeof r.password==='string'&&r.password.length>0?join(this.root,`${id}.${randomUUID()}.password`):undefined;
   const credentialFile=replacement??(r.clearPassword?undefined:existing?.credentialFile);
   const row:Runner={id,...value,...(credentialFile?{credentialFile}:{})};
   try{
    if(replacement)await this.atomic(replacement,String(r.password));
    await this.persist([...rows.filter(item=>item.id!==id),row]);
    if(this.revision(row)!==this.revision(existing))this.changes++;
   }catch(error){if(replacement)await rm(replacement,{force:true});throw error;}
   if(existing?.credentialFile&&existing.credentialFile!==credentialFile)await rm(existing.credentialFile,{force:true});
   return {runner:view(row)};
  });
 }
 async run(id:string,operation:RunnerOperation,expectedRevision?:string){
  // Serialize credential reads against replacement/deletion; execution itself does not block saves.
  const {runner,password}=await this.serial(async()=>{
   const row=(await this.rows()).find(r=>r.id===id);if(!row)throw new Error('Unknown runner');
   if(expectedRevision&&this.revision(row)!==expectedRevision)throw Error('target_changed');
   return {runner:{...row,...validate(row)},password:row.credentialFile?await readFile(row.credentialFile,'utf8'):undefined};
  });
  return runRunner(runner,password,join(this.root,'known_hosts'),operation);
 }
}
