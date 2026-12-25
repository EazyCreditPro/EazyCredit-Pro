/* Isolated V6 vault staging harness. No production project, no practice or AI data. */
const endpoint='https://kkydtltnhbyrqisoymgn.supabase.co';
const key='sb_publishable_n-KU0ln7AjP70WibLm59VA_QRcOsux6';
const app=document.getElementById('app');
const nav=document.querySelector('nav');
nav.remove();
let session=null,mfaReady=false,busy=false,mfaFactor=null,lastActivity=Date.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(path,method='GET',body,token=session?.access_token){
 const r=await fetch(endpoint+path,{method,cache:'no-store',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Staging request failed ('+r.status+'). Check the staging project and authorization.');
 return r.status===204?null:r.json();
}
function claims(token){try{return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));}catch{return {};}}
function validSession(token,user,requireMfa){
 const p=claims(token);return p.sub===user?.id&&p.iss===endpoint+'/auth/v1'&&p.exp>Date.now()/1000&&(!requireMfa||p.aal==='aal2');
}
async function refresh(){
 if(!session)throw Error('Sign in first.');
 if(!validSession(session.access_token,session.user,mfaReady)){await endSession();throw Error('Session expired or MFA is not verified. Sign in again.');}
 if(claims(session.access_token).exp>Date.now()/1000+60)return;
 const next=await request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},null);
 if(!validSession(next.access_token,session.user,mfaReady)){await endSession();throw Error('Session renewal failed. Sign in again.');}
 session={...session,...next};
}
async function storageFetch(path,method='GET',body,type='application/json'){
 if(!mfaReady||!session)throw Error('Sign in with MFA first.');
 await refresh();const r=await fetch(endpoint+'/storage/v1'+path,{method,cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+session.access_token,'Content-Type':type},...(body===undefined?{}:{body})});
 if(!r.ok)throw Error('Staging storage request failed ('+r.status+'). No action confirmed.');return r;
}
function login(message=''){
 app.innerHTML=`<h2>V6.0 staging sign in</h2><p class="notice">Isolated synthetic-data test environment. Do not upload real credit reports. This is not the original EazyCredit Pro login.</p><form id="loginForm"><label for="email">Staging test email</label><input id="email" type="email" autocomplete="username" required><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required><button>Sign in</button></form><p role="status" id="status">${esc(message)}</p>`;
 document.getElementById('loginForm').onsubmit=signIn;
}
async function signIn(e){
 e.preventDefault();if(busy)return;busy=true;const pw=document.getElementById('password');
 try{const email=document.getElementById('email').value.trim(),password=pw.value;pw.value='';session=await request('/auth/v1/token?grant_type=password','POST',{email,password},null);
 if(!validSession(session.access_token,session.user,false))throw Error('Unexpected sign-in session.');
 lastActivity=Date.now();await mfaStart();
 }catch(err){session=null;mfaReady=false;login(err.message);}finally{busy=false;}
}
async function mfaStart(){mfaReady=false;const u=await request('/auth/v1/user');if(u.id!==session.user.id)throw Error('Unexpected identity.');
 const factors=(u.factors||[]).filter(f=>f.factor_type==='totp');const f=factors.find(f=>f.status==='verified');
 if(f){mfaFactor=f.id;showMfa();}else{app.innerHTML='<h2>Set up staging MFA</h2><p>Use an authenticator app for this test account. Never share the setup key or verification code.</p><button data-action="mfaEnroll()">Create setup key</button><button data-action="logout()">Cancel</button><p id="mfaStatus" role="status"></p>';}}
async function mfaEnroll(){
 if(busy||!session)return;busy=true;
 try{const u=await request('/auth/v1/user');for(const f of (u.factors||[])){if(f.factor_type==='totp'&&f.status==='unverified')await request('/auth/v1/factors/'+encodeURIComponent(f.id),'DELETE');}
 const f=await request('/auth/v1/factors','POST',{factor_type:'totp',friendly_name:'EazyCredit V6 Staging'});mfaFactor=f.id;showMfa(f.totp.secret);
 }catch(e){const status=document.getElementById('mfaStatus');if(status)status.textContent=e.message;}finally{busy=false;}
}
function showMfa(secret){
 app.innerHTML=`<h2>Verify staging MFA</h2>${secret?'<p>In your authenticator, add a time-based setup key for EazyCredit V6 Staging. Keep this key private.</p><input id="setupKey" readonly value="'+esc(secret)+'"><button id="copySetup">Copy setup key</button>':'<p>Enter the current code from your authenticator.</p>'}<form id="mfaForm"><label for="mfaCode">6-digit code</label><input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" required maxlength="6"><button>Verify</button></form><button data-action="logout()">Cancel</button><p id="mfaStatus" role="status"></p>`;
 document.getElementById('mfaForm').onsubmit=mfaVerify;
 const copy=document.getElementById('copySetup');if(copy)copy.onclick=()=>navigator.clipboard.writeText(document.getElementById('setupKey').value).catch(()=>alert('Select and copy the key manually.'));
}
async function mfaVerify(e){
 e.preventDefault();if(busy||!session||!mfaFactor)return;busy=true;
 try{const input=document.getElementById('mfaCode'),code=input.value;input.value='';const path='/auth/v1/factors/'+encodeURIComponent(mfaFactor);const c=await request(path+'/challenge','POST',{});const s=await request(path+'/verify','POST',{challenge_id:c.id,code});
 if(!validSession(s.access_token,session.user,true))throw Error('MFA was not verified.');session={...session,...s};const u=await request('/auth/v1/user');if(u.id!==session.user.id)throw Error('Unexpected identity.');mfaReady=true;lastActivity=Date.now();home();
 }catch(e){mfaReady=false;const status=document.getElementById('mfaStatus');if(status)status.textContent=e.message;}finally{busy=false;}
}
function home(){
 if(!session||!mfaReady)return login();
 app.innerHTML='<h2>V6.0 vault staging</h2><p class="notice">Synthetic files only. The production app and its client records are not connected here.</p><article><h3>Private report vault</h3><p>Test encryption, owner access, decryption and deletion. The administrator must activate the staging test account before uploads are possible.</p><button data-action="personalVault60()">Open encrypted vault</button></article><button data-action="logout()">Sign out</button>';
}
function more(){home();}
async function endSession(){const token=session?.access_token;session=null;mfaReady=false;mfaFactor=null;app.textContent='Signing out…';try{if(token)await request('/auth/v1/logout','POST',undefined,token);}catch{}finally{login();}}
async function logout(){if(busy)return;busy=true;try{await endSession();}finally{busy=false;}}
const stagingActions={mfaEnroll,logout,personalVault60,more};
document.addEventListener('click',e=>{const el=e.target.closest?.('button[data-action]');if(!el||el.disabled||busy)return;const a=/^([A-Za-z0-9]+)\(\)$/.exec(el.dataset.action);if(!a||!Object.hasOwn(stagingActions,a[1]))return;if(!mfaReady&&!['logout','mfaEnroll'].includes(a[1]))return;e.preventDefault();Promise.resolve(stagingActions[a[1]]()).catch(()=>alert('Staging action failed.'));});
for(const ev of ['pointerdown','keydown','touchstart'])document.addEventListener(ev,()=>{lastActivity=Date.now();},{passive:true});
setInterval(()=>{if(session&&!busy&&Date.now()-lastActivity>=900000)logout();},5000);
login();
