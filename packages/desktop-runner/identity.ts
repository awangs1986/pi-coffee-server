import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createPublicKey,X509Certificate} from 'node:crypto';
import {chmod,mkdir,readFile,writeFile,mkdtemp,rm,rename,stat} from 'node:fs/promises';
import {join} from 'node:path';
const openssl=promisify(execFile);

export async function identity(root:string) {
  await mkdir(root,{recursive:true,mode:0o700});
  await chmod(root,0o700);
  const keyFile=join(root,'server.key'),certFile=join(root,'server.crt');
  if(!await stat(keyFile).catch(error=>{if(error.code!=='ENOENT')throw error;})){
    const tmp=await mkdtemp(join(root,'.tls-'));
    try{
      await openssl('openssl',['req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1',
        '-noenc','-days','825','-subj','/CN=Coffee Desktop','-addext','basicConstraints=critical,CA:TRUE',
        '-keyout',join(tmp,'key'),'-out',join(tmp,'crt')],{timeout:5000});
      await rename(join(tmp,'key'),keyFile);
      await rename(join(tmp,'crt'),certFile);
    }finally{await rm(tmp,{recursive:true,force:true});}
  }
  const [key,cert]=await Promise.all([readFile(keyFile),readFile(certFile)]);
  const fingerprint=new X509Certificate(cert).fingerprint256;
  return {key,cert,fingerprint,async issue(publicKey:string,id:string){
    const parsed=createPublicKey(publicKey);
    if(parsed.asymmetricKeyDetails?.namedCurve!=='prime256v1')throw Error('Invalid device key');
    const tmp=await mkdtemp(join(root,'.issue-'));
    try{
      const pub=join(tmp,'device.pub');
      await writeFile(pub,parsed.export({type:'spki',format:'pem'}));
      const {stdout}=await openssl('openssl',['x509','-new','-force_pubkey',pub,'-subj','/CN='+id,
        '-CA',certFile,'-CAkey',keyFile,'-set_serial','0x'+id.replaceAll('-',''),'-days','365'],{timeout:5000});
      return {pem:stdout,fingerprint:new X509Certificate(stdout).fingerprint256};
    }finally{await rm(tmp,{recursive:true,force:true});}
  }};
}
