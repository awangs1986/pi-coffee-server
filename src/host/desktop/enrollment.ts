// The SSH session transports a public key and a signed certificate only.
// The Windows companion owns its private key, even on the first connection.
import {randomUUID} from 'node:crypto';

export type Enrollment={
  existing:(id:string,fingerprint:string)=>boolean;
  issue:(publicKey:string,name:string,install:(config:object)=>Promise<void>)=>Promise<string>;
};
type Exec=(script:string)=>Promise<string>;

const profile=String.raw`
$root=Join-Path $env:LOCALAPPDATA '.coffee-desktop'
$file=Join-Path $root 'device.json'
`;

export async function pairWindows(exec:Exec,enrollment:Enrollment){
  const attempt=randomUUID();
  const pending=profile+`$pending=Join-Path $root '${attempt}.pending'\n`;
  const probe=await exec(pending+String.raw`
if(Test-Path -LiteralPath $file){
 $d=Get-Content -Raw -Encoding UTF8 -LiteralPath $file|ConvertFrom-Json
 $der=[Convert]::FromBase64String(($d.cert -replace '-----[^-]+-----',''))
 $fp=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($der)).Replace('-',':')
 Write-Output ("existing "+$d.id+" "+$fp)
 return
}
[void][IO.Directory]::CreateDirectory($root)
$p=[Security.Cryptography.CngKeyCreationParameters]::new()
$p.ExportPolicy='AllowPlaintextExport'
$k=[Security.Cryptography.CngKey]::Create([Security.Cryptography.CngAlgorithm]::ECDsaP256,[System.Management.Automation.Language.NullString]::Value,$p)
try{
 if(-not $k.IsEphemeral){throw "Expected a transient key"}
 $pub=$k.Export([Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob)
 $key=$k.Export([Security.Cryptography.CngKeyBlobFormat]::Pkcs8PrivateBlob)
 [IO.File]::WriteAllBytes($pending,$key)
 Write-Output ('new '+[Convert]::ToBase64String($pub,8,64)+' '+$env:COMPUTERNAME)
}finally{$k.Dispose()}`);
  const [kind,value,detail]=probe.trim().split(' ');
  if(kind==='existing'&&enrollment.existing(value,detail))return value;
  if(kind!=='new'||!value||Buffer.from(value,'base64').length!==64)throw Error('desktop_profile_conflict');
  // SubjectPublicKeyInfo for the uncompressed P-256 point exported by CNG.
  const der=Buffer.concat([Buffer.from('3059301306072a8648ce3d020106082a8648ce3d03010703420004','hex'),Buffer.from(value,'base64')]);
  const pem='-----BEGIN PUBLIC KEY-----\n'+der.toString('base64')+'\n-----END PUBLIC KEY-----\n';
  let installed=false;
  try{
    const id=await enrollment.issue(pem,detail||'Windows',async config=>{
      const encoded=Buffer.from(JSON.stringify(config)).toString('base64');
      const ack=await exec(pending+`
$cfg=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))|ConvertFrom-Json
$bytes=[IO.File]::ReadAllBytes($pending)
$key="-----BEGIN PRIVATE KEY-----\`n"+[Convert]::ToBase64String($bytes,'InsertLineBreaks')+"\`n-----END PRIVATE KEY-----\`n"
$cfg|Add-Member -NotePropertyName key -NotePropertyValue $key
[IO.File]::WriteAllText($pending,($cfg|ConvertTo-Json -Compress),[Text.UTF8Encoding]::new($false))
[IO.File]::Move($pending,$file)
Write-Output 'paired'`);
      if(ack.trim()!=='paired')throw Error('desktop_install_failed');
      installed=true;
    });
    return id;
  }finally{
    if(!installed)await exec(pending+'[IO.File]::Delete($pending)').catch(()=>{});
  }
}
