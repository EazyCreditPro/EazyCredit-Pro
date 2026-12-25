/* EazyCredit Pro: encrypted personal PDF vault, isolated from practice records. */
const VAULT60=Object.freeze({bucket:'personal-vault-v60',maxFile:10*1024*1024,maxEnvelope:10*1024*1024+2048,iterations:600000,magic:[69,67,86,49]});
const vaultEncoder60=new TextEncoder();
const vaultDecoder60=new TextDecoder('utf-8',{fatal:true});
function vaultPdf60(bytes){return bytes.length>=5&&bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;}
function vaultFilename60(name){let n=String(name||'credit-report.pdf').replace(/[^A-Za-z0-9 ._-]/g,'_').slice(0,150).trim();n=n.replace(/^\.+/,'');if(!n)n='credit-report';return /\.pdf$/i.test(n)?n:n+'.pdf';}
async function vaultKey60(pass,salt){const key=await crypto.subtle.importKey('raw',vaultEncoder60.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:VAULT60.iterations,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function vaultEncrypt60(bytes,name,pass){
 if(typeof pass!=='string'||pass.length<14||pass.length>256)throw Error('Use a passphrase of 14–256 characters.');
 if(bytes.length>VAULT60.maxFile||!vaultPdf60(bytes))throw Error('Select a valid PDF up to 10 MB.');
 const header=new Uint8Array(32);header.set(VAULT60.magic);crypto.getRandomValues(header.subarray(4,32));
 const label=vaultEncoder60.encode(vaultFilename60(name));const data=new Uint8Array(4+label.length+bytes.length);new DataView(data.buffer).setUint32(0,label.length);data.set(label,4);data.set(bytes,4+label.length);
 try{const key=await vaultKey60(pass,header.subarray(4,20));const sealed=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:header.subarray(20),additionalData:header,tagLength:128},key,data));const out=new Uint8Array(header.length+sealed.length);out.set(header);out.set(sealed,header.length);return out;}finally{data.fill(0);}
}
async function vaultDecrypt60(envelope,pass){
 if(typeof pass!=='string'||pass.length<14||pass.length>256)throw Error('Enter your vault passphrase.');
 if(envelope.length<57||envelope.length>VAULT60.maxEnvelope||!VAULT60.magic.every((n,i)=>envelope[i]===n))throw Error('Unrecognized or damaged encrypted file.');
 const header=envelope.subarray(0,32);let clear;
 try{const key=await vaultKey60(pass,header.subarray(4,20));clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:header.subarray(20),additionalData:header,tagLength:128},key,envelope.subarray(32)));}
 catch{throw Error('Unable to decrypt. Check the passphrase or file integrity.');}
 try{const n=new DataView(clear.buffer).getUint32(0);if(n<1||n>512||4+n>clear.length)throw Error('Invalid encrypted file metadata.');const name=vaultFilename60(vaultDecoder60.decode(clear.subarray(4,4+n)));const pdf=clear.slice(4+n);if(pdf.length>VAULT60.maxFile||!vaultPdf60(pdf))throw Error('Decrypted content is not a valid PDF.');return {name,pdf};}finally{clear.fill(0);}
}
const vaultPathPattern60=/^(experian|equifax|transunion|other)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.ecv$/i;
function vaultOwner60(view,owner){return view.isConnected&&session?.user?.id===owner&&mfaReady;}
function vaultObject60(owner,name){if(!/^[0-9a-f-]{36}$/i.test(owner)||!vaultPathPattern60.test(name))throw Error('Invalid vault file reference.');return encodeURIComponent(owner)+'/'+encodeURIComponent(name);}
function vaultStatus60(view,message){const el=view.querySelector('[data-vault-status]');if(el)el.textContent=message;}
async function vaultGate60(owner){
 if(!session||!mfaReady||session.user.id!==owner)throw Error('Sign in with MFA first.');
 await refresh();const rows=await request('/rest/v1/personal_vault_activation?select=enabled&owner_id=eq.'+encodeURIComponent(owner));
 return Array.isArray(rows)&&rows.length===1&&rows[0].enabled===true;
}
function vaultButton60(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;}
function vaultDownload60(bytes,name,type){const link=document.createElement('a');const url=URL.createObjectURL(new Blob([bytes],{type}));link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function personalVault60(){
 if(!session||!mfaReady||busy)return;
 app.innerHTML='<h2>Personal report vault</h2><p class="notice">V6.0 controlled testing. This vault is separate from practice clients and AI tools. Do not upload real reports until the administrator completes the security verification.</p><section id="vaultView60"><p data-vault-status role="status">Checking vault activation…</p></section><button data-action="more()">Back to tools</button>';
 const view=document.getElementById('vaultView60'),owner=session.user.id;
 try{if(!await vaultGate60(owner)){vaultStatus60(view,'Locked. The administrator has not enabled this owner’s private vault.');return;}}
 catch{vaultStatus60(view,'Locked. Vault configuration could not be verified. No uploads are available.');return;}
 if(!vaultOwner60(view,owner))return;
 view.innerHTML='<article><h3>Encrypted PDF storage</h3><p>PDF contents and original filenames are encrypted on this device before upload. Bureau category, file size and upload date remain visible to storage. No document is sent to AI. A forgotten passphrase cannot be recovered.</p><label for="vaultBureau60">Report bureau</label><select id="vaultBureau60"><option value="experian">Experian</option><option value="equifax">Equifax</option><option value="transunion">TransUnion</option><option value="other">Other supporting PDF</option></select><label for="vaultFile60">PDF (up to 10 MB)</label><input id="vaultFile60" type="file" accept="application/pdf,.pdf"><label for="vaultPass60">Vault passphrase (14+ characters)</label><input id="vaultPass60" type="password" autocomplete="off" maxlength="256"><label for="vaultConfirmPass60">Confirm passphrase for uploads</label><input id="vaultConfirmPass60" type="password" autocomplete="off" maxlength="256"><label><input type="checkbox" id="vaultConfirm60">I have permission to store this report, completed the required security checks, and have saved my passphrase securely.</label><div id="vaultButtons60"></div><p data-vault-status role="status">Ready. Use a separate, strong passphrase for this vault.</p></article><h3>Stored encrypted reports</h3><div id="vaultList60">Loading…</div>';
 view.querySelector('#vaultButtons60').append(vaultButton60('Encrypt & upload PDF',()=>vaultUpload60(view,owner)),vaultButton60('Refresh list',()=>vaultList60(view,owner)));
 await vaultList60(view,owner);
}
async function vaultList60(view,owner){
 if(!vaultOwner60(view,owner))return;const container=view.querySelector('#vaultList60');if(!container)return;
 try{const rows=[];for(let offset=0;offset<1000;offset+=100){const r=await storageFetch('/object/list/'+VAULT60.bucket,'POST',JSON.stringify({prefix:owner,limit:100,offset,sortBy:{column:'created_at',order:'desc'}}));const batch=await r.json();if(!Array.isArray(batch))throw Error('Invalid list.');rows.push(...batch.filter(x=>x.id&&vaultPathPattern60.test(x.name)));if(batch.length<100)break;}
  if(!vaultOwner60(view,owner))return;container.replaceChildren();
  if(!rows.length){container.textContent='No encrypted reports saved.';return;}
  for(const row of rows){const card=document.createElement('article'),title=document.createElement('b'),meta=document.createElement('p');const bureau=row.name.split('-')[0];title.textContent=bureau[0].toUpperCase()+bureau.slice(1)+' encrypted PDF';meta.textContent='Uploaded '+String(row.created_at||'').slice(0,10)+' · '+row.name.slice(-12,-4);card.append(title,meta,vaultButton60('Decrypt & download',()=>vaultRead60(view,owner,row.name,true)),vaultButton60('Download encrypted copy',()=>vaultRead60(view,owner,row.name,false)),vaultButton60('Delete',()=>vaultDelete60(view,owner,row.name)));container.append(card);}
  if(rows.length>=1000)container.append('Showing the first 1,000 objects.');
 }catch{if(container.isConnected)container.textContent='Vault list unavailable. Check private storage policies.';}
}
async function vaultUpload60(view,owner){
 if(busy||!vaultOwner60(view,owner))return;const file=view.querySelector('#vaultFile60').files[0],passEl=view.querySelector('#vaultPass60'),confirmEl=view.querySelector('#vaultConfirmPass60');let pass=passEl.value;
 if(!file||!view.querySelector('#vaultConfirm60').checked||pass.length<14||pass!==confirmEl.value)return vaultStatus60(view,'Choose a PDF, confirm the passphrase and check the authorization box.');
 if(file.size>VAULT60.maxFile)return vaultStatus60(view,'Choose a PDF no larger than 10 MB.');
 const bureau=view.querySelector('#vaultBureau60').value;if(!['experian','equifax','transunion','other'].includes(bureau))return;
 passEl.value='';confirmEl.value='';busy=true;vaultStatus60(view,'Encrypting locally…');
 let bytes;
 try{if(!await vaultGate60(owner))throw Error('Vault is locked.');bytes=new Uint8Array(await file.arrayBuffer());const sealed=await vaultEncrypt60(bytes,file.name,pass);if(!vaultOwner60(view,owner))return;const path=vaultObject60(owner,bureau+'-'+crypto.randomUUID()+'.ecv');await storageFetch('/object/'+VAULT60.bucket+'/'+path,'POST',new Blob([sealed],{type:'application/octet-stream'}),'application/octet-stream');if(!vaultOwner60(view,owner))return;view.querySelector('#vaultFile60').value='';view.querySelector('#vaultConfirm60').checked=false;vaultStatus60(view,'Encrypted upload confirmed.');await vaultList60(view,owner);}
 catch(e){if(view.isConnected)vaultStatus60(view,e.message||'Upload not confirmed.');}finally{if(bytes)bytes.fill(0);pass='';busy=false;}
}
async function vaultRead60(view,owner,name,decrypt){
 if(busy||!vaultOwner60(view,owner))return;const passEl=view.querySelector('#vaultPass60');let pass=decrypt?passEl.value:'';
 if(decrypt&&pass.length<14)return vaultStatus60(view,'Enter your original vault passphrase first.');
 passEl.value='';view.querySelector('#vaultConfirmPass60').value='';busy=true;vaultStatus60(view,'Downloading encrypted file…');let result;
 try{if(!await vaultGate60(owner))throw Error('Vault is locked.');const r=await storageFetch('/object/authenticated/'+VAULT60.bucket+'/'+vaultObject60(owner,name));const length=Number(r.headers.get('content-length'));if(length>VAULT60.maxEnvelope)throw Error('Encrypted file too large.');const encrypted=new Uint8Array(await r.arrayBuffer());if(encrypted.length>VAULT60.maxEnvelope)throw Error('Encrypted file too large.');if(!vaultOwner60(view,owner))return;if(decrypt){result=await vaultDecrypt60(encrypted,pass);if(!vaultOwner60(view,owner))return;vaultDownload60(result.pdf,result.name,'application/pdf');}else vaultDownload60(encrypted,name,'application/octet-stream');vaultStatus60(view,decrypt?'Decrypted download started. Keep the downloaded PDF private.':'Encrypted download started.');}
 catch(e){if(view.isConnected)vaultStatus60(view,e.message||'Download failed.');}finally{if(result)result.pdf.fill(0);pass='';busy=false;}
}
async function vaultDelete60(view,owner,name){
 if(busy||!vaultOwner60(view,owner)||!confirm('Delete this encrypted vault report? Backups and previously downloaded copies are not affected.'))return;busy=true;
 try{if(!await vaultGate60(owner))throw Error('Vault is locked.');vaultObject60(owner,name);await storageFetch('/object/'+VAULT60.bucket,'DELETE',JSON.stringify({prefixes:[owner+'/'+name]}));vaultStatus60(view,'Delete request confirmed.');await vaultList60(view,owner);}
 catch(e){if(view.isConnected)vaultStatus60(view,e.message||'Delete not confirmed.');}finally{busy=false;}
}
