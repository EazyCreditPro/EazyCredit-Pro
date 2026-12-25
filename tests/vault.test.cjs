const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const {TextEncoder,TextDecoder}=require('node:util');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'..','personal-vault.js'),'utf8');
const c=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,DataView});
vm.runInContext(code+'\nthis.vault={vaultEncrypt60,vaultDecrypt60,vaultObject60};',c);
const {vaultEncrypt60,vaultDecrypt60,vaultObject60}=c.vault;
const p='fictional strong passphrase 2026';
const sample=new TextEncoder().encode('%PDF-1.4\nfictional document\n%%EOF');
test('round trip encrypts PDF and original name; separate salts and IVs',async()=>{
 const a=await vaultEncrypt60(sample,'Sample Client.pdf',p), b=await vaultEncrypt60(sample,'Sample Client.pdf',p);
 assert.equal(Buffer.from(a).subarray(0,4).toString(),'ECV1');
 assert.equal(Buffer.from(a).includes(Buffer.from('Sample Client.pdf')),false);
 assert.equal(Buffer.from(a).includes(Buffer.from(sample)),false);
 assert.notDeepEqual(a,b);
 const out=await vaultDecrypt60(a,p);assert.equal(out.name,'Sample Client.pdf');assert.deepEqual(out.pdf,sample);
});
test('wrong password, changed data and header rejected',async()=>{
 const a=await vaultEncrypt60(sample,'example.pdf',p);
 await assert.rejects(vaultDecrypt60(a,'another wrong passphrase'),/decrypt/);
 const b=a.slice();b[b.length-1]^=1;await assert.rejects(vaultDecrypt60(b,p),/decrypt/);
 const h=a.slice();h[4]^=1;await assert.rejects(vaultDecrypt60(h,p),/decrypt/);
});
test('reject invalid file, weak passphrase and invalid object path',async()=>{
 await assert.rejects(vaultEncrypt60(new Uint8Array([1,2,3]),'x.pdf',p),/valid PDF/);
 await assert.rejects(vaultEncrypt60(sample,'x.pdf','short'),/passphrase/);
 await assert.rejects(vaultEncrypt60(new Uint8Array(10*1024*1024+1),'x.pdf',p),/10 MB/);
 assert.throws(()=>vaultObject60('a','../other.pdf'));
 assert.equal(vaultObject60('12345678-1234-1234-1234-123456789abc','experian-12345678-1234-1234-1234-123456789abc.ecv'),'12345678-1234-1234-1234-123456789abc/experian-12345678-1234-1234-1234-123456789abc.ecv');
});
test('staging app loads vault and never uses production endpoints',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 const api=fs.readFileSync(path.join(__dirname,'..','api','analyze.js'),'utf8');
 assert.ok(html.indexOf('/personal-vault.js')<html.indexOf('/app.js'));
 assert.ok(app.includes('data-action="personalVault60()"'));
 assert.ok(app.includes('https://kkydtltnhbyrqisoymgn.supabase.co'));
 assert.ok(!app.includes('practice_records'));
 assert.ok(!app.includes('nqplrluhuckhrcqmpkst'));
 assert.ok(api.includes('403'));
});
