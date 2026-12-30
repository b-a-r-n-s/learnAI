import './store.js';
const cloud=window.learnAICloud,$=id=>document.getElementById(id),authUrl=import.meta.env.VITE_NEON_AUTH_URL;
let authPromise,auth,user=null,mode='signup',busy=false,epoch=0,tokenCache=null,tokenPending=null,verified=false,mounted=false,writing=false,conflict=false,closed=false,timer,firstDirty=0,resendUntil=0,remote=null;
function msg(text,error=false){$('accessMessage').textContent=text;$('accessMessage').dataset.error=String(error)}
function status(text){const s=$('memberSyncStatus');if(s)s.textContent=text}
function accountMessage(text){$('accountMessage').textContent=text}
const modes={
 signup:{step:'01 / ACCOUNT',title:'Create an account.',desc:'Your learning workspace, wherever you study.',submit:'Create account',pending:'Creating account…',switchCopy:'Already registered?',switchLabel:'Sign in',note:'Try an interactive sample lesson and gradient descent lab without an account.'},
 signin:{step:'01 / ACCOUNT',title:'Welcome back.',desc:'Sign in to continue learning.',submit:'Sign in',pending:'Signing in…',switchCopy:'New to learnAI?',switchLabel:'Create an account',note:'Your saved progress is waiting in your workspace.'},
 otp:{step:'02 / VERIFICATION',title:'Check your inbox.',desc:'Enter the six-digit code sent to your email.',submit:'Verify email',pending:'Verifying…',switchCopy:'Wrong email?',switchLabel:'Change email',note:'Check your spam folder if the message does not arrive.'},
 forgot:{step:'01 / RECOVERY',title:'Reset your password.',desc:'Enter the email address associated with your account.',submit:'Send reset code',pending:'Requesting code…',switchCopy:'Remember your password?',switchLabel:'Sign in',note:'We will use an email code to verify your request.'},
 reset:{step:'02 / RECOVERY',title:'Choose a new password.',desc:'Enter your email code and choose a new password.',submit:'Reset password',pending:'Resetting password…',switchCopy:'Wrong email?',switchLabel:'Change email',note:'Your learning records are not affected by a password reset.'}
};
function userInitials(name){const clean=typeof name==='string'?name.trim():'';if(!clean)return '';const parts=clean.split(/\s+/).filter(Boolean);return (parts.length>=2?parts[0][0]+parts[parts.length-1][0]:clean.slice(0,2)).toUpperCase()}
function syncProfileAvatars(){const name=user?.name||'',ini=userInitials(name),first=name.trim().split(/\s+/)[0]||'';const ovAv=$('accountAvatar');if(ovAv){if(ini)ovAv.textContent=ini;else ovAv.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M5.2 19.2c1.2-3.2 3.7-4.8 6.8-4.8s5.6 1.6 6.8 4.8"/></svg>'}const hdAv=$('memberAvatar'),hdLbl=$('memberAccountLabel');if(hdAv&&ini&&!hdAv.querySelector('img'))hdAv.textContent=ini;if(hdLbl&&first&&hdLbl.textContent==='Account')hdLbl.textContent=first.slice(0,14)}
function formMode(next){
 const previous=mode;mode=next;const m=modes[next],otp=next==='otp',signup=next==='signup',reset=next==='reset',forgot=next==='forgot',password=!otp&&!forgot;
 $('accessGrid').hidden=false;$('previewScreen').hidden=true;
 $('accessStep').textContent=m.step;$('accessTitle').textContent=m.title;$('accessDescription').textContent=m.desc;
 $('nameField').hidden=!signup;$('accessName').required=signup;$('passwordField').hidden=!password;$('accessPassword').required=password;
 $('accessPassword').autocomplete=signup||reset?'new-password':'current-password';$('passwordLabel').textContent=reset?'New password':'Password';
 $('accessPassword').placeholder=signup||reset?'At least 8 characters':'Your password';$('accessPassword').type='password';$('togglePassword').textContent='Show';$('togglePassword').setAttribute('aria-label','Show password');
 $('otpField').hidden=!(otp||reset);$('accessOtp').required=otp||reset;$('otpLabel').textContent=reset?'Password reset code':'Email verification code';$('accessEmail').readOnly=otp||reset;
 $('confirmField').hidden=!reset;$('accessConfirm').required=reset;
 $('accessSubmit').textContent=m.submit;$('switchCopy').textContent=m.switchCopy;$('switchMode').textContent=m.switchLabel;
 $('resendCode').hidden=!(otp||reset);$('resendCode').disabled=busy||Date.now()<resendUntil;$('forgotPassword').hidden=next!=='signin';$('accessNote').textContent=m.note;
 if(previous!==next){
  $('accessPassword').value='';$('accessOtp').value='';$('accessConfirm').value='';
  const fs=document.querySelector('#accessGrid > .access-form-side');
  if(fs){fs.classList.remove('mode-swap');void fs.offsetWidth;fs.classList.add('mode-swap')}
 }
 msg('')
}
function pending(on,label){busy=on;$('accessSubmit').disabled=on;$('accessSubmit').setAttribute('aria-busy',String(on));$('accessSubmit').textContent=on?label:modes[mode].submit;$('switchMode').disabled=on;$('forgotPassword').disabled=on;$('resendCode').disabled=on||Date.now()<resendUntil}
function deadline(p,ms=18000){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('The request is taking too long. Check your connection or inbox before trying again.')),ms)})]).finally(()=>clearTimeout(t))}
async function client(){if(!authUrl)throw Error('Account service is not configured.');if(!authPromise)authPromise=import('@neon/auth').then(m=>{auth=m.createAuthClient(authUrl);return auth}).catch(e=>{authPromise=null;throw e});return deadline(authPromise,15000)}
function result(r){if(r?.error){const e=Error(r.error.message||'Authentication failed');e.code=r.error.code;throw e}return r?.data}
const isJwt=v=>typeof v==='string'&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
const forceFetch={fetchOptions:{headers:{'X-Force-Fetch':'1'}}};
function extractJwt(d){if(isJwt(d?.token))return d.token;if(isJwt(d?.session?.token))return d.session.token;return null}
function invalidateToken(){tokenCache=null;tokenPending=null}
async function token(force=false){
 if(!force&&tokenCache&&tokenCache.until>Date.now())return tokenCache.value;
 if(!tokenPending)tokenPending=(async()=>{
  const a=await client();
  let jwt=null;
  if(!force){
   const s=await deadline(a.getSession()).catch(()=>null);
   jwt=extractJwt(s?.data);
  }
  if(!jwt){
   const r1=await deadline(a.token(forceFetch)).catch(()=>null);
   jwt=extractJwt(r1?.data);
  }
  if(!jwt){
   const r2=await deadline(a.getSession(forceFetch)).catch(()=>null);
   jwt=extractJwt(r2?.data);
  }
  if(!jwt)throw Error('Your session could not be verified. Please sign in again.');
  tokenCache={value:jwt,until:Date.now()+25000};
  return jwt;
 })().finally(()=>{tokenPending=null});
 return tokenPending;
}
async function request(path,method='GET',payload,attempt=0){const t=await token(attempt>0),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000),hasBody=method==='PUT'||method==='POST'||method==='PATCH';let response;try{response=await fetch(path,{method,headers:{Authorization:'Bearer '+t,...(hasBody?{'Content-Type':'application/json'}:{})},...(hasBody?{body:JSON.stringify(payload)}:{}),signal:controller.signal})}catch(e){clearTimeout(timeout);if(attempt===0&&method==='GET'){accountMessage('Reconnecting to workspace…');await new Promise(r=>setTimeout(r,1200));return request(path,method,payload,1)}if(e.name==='AbortError')throw Error('The workspace server took too long to respond. Please try again.');throw e}finally{clearTimeout(timeout)}let data;try{data=await response.json()}catch{throw Error('The workspace service returned an invalid response.')}if(!response.ok){if(response.status===401){invalidateToken();if(attempt===0){if(method==='GET')accountMessage('Refreshing your session…');return request(path,method,payload,1)}}if(response.status===503&&attempt===0&&method==='GET'){accountMessage('Waking cloud database…');await new Promise(r=>setTimeout(r,1600));return request(path,method,payload,1)}const e=Error(data.error||'Workspace request failed');e.status=response.status;throw e}return data}
cloud.request=(path,method='GET',payload)=>{if(typeof path!=='string'||!path.startsWith('/api/'))return Promise.reject(Error('Invalid API path'));return request(path,method,payload)};
let overlayCloseTimer;
function overlay(title,text,closable=mounted){clearTimeout(overlayCloseTimer);$('accountOverlay').classList.remove('is-closing');syncProfileAvatars();$('accountHeading').textContent=title;accountMessage(text);$('accountActions').replaceChildren();$('overlayClose').hidden=!closable;$('accountOverlay').hidden=false;if(mounted)$('memberWorkspace').inert=true}
function closeOverlay(){if(!mounted||$('accountOverlay').hidden)return;clearTimeout(overlayCloseTimer);$('accountOverlay').classList.add('is-closing');$('memberWorkspace').inert=false;overlayCloseTimer=setTimeout(()=>{$('accountOverlay').hidden=true;$('accountOverlay').classList.remove('is-closing')},155)}
function add(label,fn,primary=false){const b=document.createElement('button');b.type='button';b.className=primary?'access-primary':'access-secondary';b.textContent=label;b.addEventListener('click',async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){if(!$('accountOverlay').hidden&&!$('accountActions').children.length)recovery(e);else accountMessage(e.message||'Please try again.')}finally{b.disabled=false}});$('accountActions').append(b)}
function exportBackup(){const blob=new Blob([JSON.stringify({format:'learnai-workspace-v1',exportedAt:new Date().toISOString(),snapshot:cloud.snap(cloud.subject||null)},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='learnai-workspace.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function importBackup(onStatus){const report=onStatus||accountMessage;const input=document.createElement('input');input.type='file';input.accept='application/json,.json';input.addEventListener('change',async()=>{const file=input.files&&input.files[0];if(!file)return;try{const text=await file.text();if(text.length>2_400_000)throw Error('Backup file exceeds the 2.4 MB workspace limit.');const parsed=JSON.parse(text);const rawSnap=(parsed&&parsed.format==='learnai-workspace-v1'&&parsed.snapshot&&typeof parsed.snapshot==='object')?parsed.snapshot:null;if(!rawSnap)throw Error('Invalid backup format. Expected a learnAI workspace backup (.json).');const normalized=cloud.normalize(rawSnap);if(!Object.keys(normalized).length)throw Error('This backup file contains no learnAI workspace records.');if(!confirm('Replace your current workspace progress with this backup file?'))return;const rev=cloud.meta(user.id).revision||0;cloud.stage(user.id,normalized,rev,true);report('Importing backup and syncing to cloud…');await sync(true);location.reload()}catch(e){report(e?.message||'Could not import backup file.')}});input.click()}
function safeGuestSnapshot(){return cloud.normalize(cloud.snap(null))}
function showAccount(){const subtitle=conflict?'A newer version exists on another device. Resolve it before saving.':(user?.email?user.email+' · Learning records sync automatically to this account.':'Your learning records are saved to this account.');overlay(user?.name||'Your workspace',subtitle);if(conflict){conflictActions();return}add('Sync now',async()=>{accountMessage('Checking your cloud workspace…');const ok=await sync(true);if(!conflict)accountMessage(ok?'Synced at '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+'.':'Sync is pending. Please try again.')},true);if(mounted)add('Open Portfolio & Transcript',()=>{closeOverlay();location.hash='#portfolio'});add('Export backup (.json)',exportBackup);add('Import backup (.json)',()=>importBackup());add('Sign out',signOut)}
cloud.actions={syncNow:()=>sync(true),exportBackup,importBackup,signOut,getUser:()=>user,hasConflict:()=>conflict,openConflict:showAccount};
let cloudReady=false;
async function mount(data,rev,dirty,wsPromise,syncLabel){
 let payload=wsPromise?await wsPromise:await request('/api/workspace');
 if(payload&&payload.__err)payload=await request('/api/workspace');
 if(typeof payload.body!=='string'||typeof payload.script!=='string'||typeof payload.style!=='string')throw Error('Workspace response is incomplete.');
 cloud.stage(user.id,data,rev,dirty);verified=true;conflict=false;
 if(!$('memberStyles')){const sheet=document.createElement('style');sheet.id='memberStyles';sheet.textContent=payload.style;document.head.append(sheet)}
 $('memberWorkspace').innerHTML=payload.body;document.body.dataset.view='dashboard';
 $('accessShell').hidden=true;$('memberWorkspace').hidden=false;$('memberWorkspace').inert=false;
 if(!location.hash||location.hash.startsWith('#access')||location.hash==='#preview')history.replaceState(null,'','#dashboard');
 const run=document.createElement('script');run.textContent=payload.script;$('memberWorkspace').append(run);mounted=true;
 syncProfileAvatars();
 if(typeof window.openProfileSection!=='function')$('memberAccountButton').addEventListener('click',showAccount);
 $('accountOverlay').hidden=true;
 status(syncLabel||(dirty?'Saving soon':'Cloud connected'));
 if(cloudReady&&cloud.meta(user.id).dirty)schedule();
 window.scrollTo(0,0);
}
function chooseWorkspace(r,wsPromise){overlay('Your learning workspace','Choose how to begin. Guest data stays separate unless you import it.',false);if(r.exists){add('Continue learning',()=>mount(r.snapshot,r.revision,false,wsPromise),true)}else{add('Start learning',()=>mount({},0,true,wsPromise),true);if(Object.keys(safeGuestSnapshot()).length)add('Import previous guest progress',()=>mount(safeGuestSnapshot(),0,true,wsPromise))}add('Sign out',signOut)}
function conflictActions(){add('Use cloud version',async()=>{const r=await request('/api/cloud');if(confirm('Replace this tab’s account copy with the newer cloud version?')){cloud.stage(user.id,r.snapshot,r.revision,false);location.reload()}},true);add('Keep this tab’s version',async()=>{const r=await request('/api/cloud');if(confirm('Replace the cloud version with your current account copy?')){cloud.setMeta(user.id,{revision:r.revision,dirty:true});conflict=false;if(!mounted){await mount(cloud.snap(user.id),r.revision,true)}else{const ok=await sync(true);if(ok)showAccount()}}});add('Export this tab’s backup',exportBackup)}
let enterSeq=0;
function reconcileCloud(u,op,r){
 if(op!==enterSeq||!user||user.id!==u.id)return;
 if(r&&r.__err){status('Offline · local');return}
 remote=r;cloudReady=true;
 const m=cloud.meta(u.id);
 const localRev=m.revision||0;
 if(r.exists&&r.revision!==localRev){
  if(m.dirty){conflict=true;status('Sync conflict');return}
  cloud.stage(u.id,r.snapshot,r.revision,false);
  location.reload();
  return;
 }
 if(m.dirty){schedule();return}
 status('Cloud connected');
}
async function enter(u){
 if(!u?.id)throw Error('No verified session. Please sign in.');
 if(u.emailVerified===false){$('accessEmail').value=u.email||$('accessEmail').value;formMode('otp');msg('Verify your email to continue.');return}
 const op=++enterSeq;user=u;cloudReady=false;cloud.userName=typeof u.name==='string'?u.name:'';
 try{localStorage.setItem('lai-returning-learner','1')}catch{}
 invalidateToken();
 msg('Opening your workspace…');
 const same=cloud.subject===u.id,cached=cloud.meta(u.id);
 if(cloud.subject&&!same)cloud.park();
 const localSnap=cloud.snap(u.id);
 const hasLocal=same||Boolean(cached.dirty)||Object.keys(localSnap).length>0;
 const wsPromise=request('/api/workspace').catch(e=>({__err:e}));
 const cloudPromise=request('/api/cloud').catch(e=>({__err:e}));
 // Wait for the fast JWT-only workspace bundle (~0.3s, no DB).
 const wsPayload=await wsPromise;
 if(op!==enterSeq)return;
 if(wsPayload&&wsPayload.__err)throw wsPayload.__err;
 // Fast path: returning user with local cache opens immediately, syncing cloud in background.
 if(hasLocal){
  await mount(localSnap,cached.revision||0,Boolean(cached.dirty),Promise.resolve(wsPayload),'Syncing…');
  cloudPromise.then(r=>reconcileCloud(u,op,r));
  return;
 }
 // New device / empty cache: give cloud a brief 1.2s head-start; if DB is cold-starting, open immediately anyway!
 const settled=await Promise.race([cloudPromise.then(r=>({done:true,r})),new Promise(res=>setTimeout(()=>res({done:false}),1200))]);
 if(op!==enterSeq)return;
 if(settled.done&&!settled.r?.__err){
  const r=settled.r;remote=r;cloudReady=true;
  if(r.exists){await mount(r.snapshot,r.revision,false,Promise.resolve(wsPayload),'Cloud connected');return}
  if(Object.keys(safeGuestSnapshot()).length){chooseWorkspace(r,Promise.resolve(wsPayload));return}
  await mount({},0,true,Promise.resolve(wsPayload),'Cloud connected');
  return;
 }
 await mount({},0,false,Promise.resolve(wsPayload),'Syncing…');
 cloudPromise.then(r=>reconcileCloud(u,op,r));
}
async function afterAuth(){const a=await client();const s=result(await deadline(a.getSession()));if(s?.user){await enter(s.user);return}formMode('signin');msg('Your email is verified. Sign in to continue.')}
function friendlyAuthError(e){const m=String(e?.message||'');if(/failed to fetch|load failed|networkerror/i.test(m))return 'Could not reach the authentication server. Check your internet connection or Neon Auth trusted domains, then try again.';return m||'Please try again.'}
function recovery(e){const msgText=friendlyAuthError(e);const authErr=/sign in again|session expired|not be verified/i.test(msgText);overlay(authErr?'Sign in required':'Connection interrupted',msgText,false);if(authErr){add('Return to sign in',async()=>{await safeReturn()},true);add('Try again',async()=>{try{if(user)await enter(user);else await restore(false)}catch(err){recovery(err)}})}else{add('Try again',async()=>{try{if(user)await enter(user);else await restore(false)}catch(err){recovery(err)}},true);add('Return to sign in',async()=>{await safeReturn()})}}
async function safeReturn(){enterSeq++;pending(false);if(cloud.subject)cloud.park();invalidateToken();user=null;$('accountOverlay').hidden=true;$('accessShell').hidden=false;formMode('signin')}
async function restore(background=false){const stamp=epoch;try{const a=await client(),s=result(await deadline(a.getSession()));if(background&&(busy||epoch!==stamp||!$('previewScreen').hidden||!['signup','signin'].includes(mode)))return;if(s?.user){await enter(s.user);return}if(cloud.subject){overlay('Sign in to unlock','Your cached workspace has not been erased. Sign in to the same account to restore it.',false);add('Sign in',()=>{$('accountOverlay').hidden=true;formMode('signin')},true);add('Use another account',()=>safeReturn())}}catch(e){if(!background||cloud.subject||!$('accountOverlay').hidden)recovery(e)}}
function schedule(){if(!verified||!mounted||closed||conflict)return;status('Changes pending');const now=Date.now();if(!firstDirty)firstDirty=now;clearTimeout(timer);timer=setTimeout(()=>sync(),Math.max(0,Math.min(1400,8000-(now-firstDirty))))}
async function sync(force=false){
 if(!verified||!user||closed||writing||conflict)return false;
 if(!cloudReady){
  try{
   const r=await request('/api/cloud');
   remote=r;cloudReady=true;
   const m0=cloud.meta(user.id);
   if(r.exists&&r.revision!==(m0.revision||0)){
    if(m0.dirty){conflict=true;status('Sync conflict');overlay('Two workspace versions','Another device saved a newer revision. Choose which version to keep.',false);conflictActions();return false}
    cloud.stage(user.id,r.snapshot,r.revision,false);location.reload();return false;
   }
  }catch(e){status('Offline · local');if(force)throw e;return false}
 }
 const m=cloud.meta(user.id);
 if(!m.dirty){if(force){const r=await request('/api/cloud');if(r.revision!==m.revision){cloud.stage(user.id,r.snapshot,r.revision,false);location.reload();return false}}status('Cloud connected');return true}
 writing=true;clearTimeout(timer);firstDirty=0;status('Saving…');
 const snapshot=cloud.snap(user.id),before=JSON.stringify(snapshot);
 try{const saved=await request('/api/cloud','PUT',{revision:m.revision||0,snapshot}),changed=before!==JSON.stringify(cloud.snap(user.id));cloud.setMeta(user.id,{revision:saved.revision,dirty:changed});status(changed?'Changes pending':'Saved');if(changed)schedule();return !changed}
 catch(e){if(e.status===409){conflict=true;status('Sync conflict');overlay('Two workspace versions','Another device saved a newer revision. Choose which version to keep.',false);conflictActions()}else{status('Sync paused');if(force)throw e}return false}
 finally{writing=false}
}
async function signOut(){if(mounted&&user&&cloud.meta(user.id).dirty){if(conflict||!await sync(true)||cloud.meta(user.id).dirty)throw Error('Save or resolve your changes before signing out.')}const a=await client();result(await deadline(a.signOut()));closed=true;clearTimeout(timer);invalidateToken();if(cloud.subject===user?.id)cloud.leave(cloud.subject);else cloud.park();history.replaceState(null,'',location.pathname);location.reload()}
function cooldown(){resendUntil=Date.now()+30000;$('resendCode').disabled=true;setTimeout(()=>{if(!busy&&Date.now()>=resendUntil)$('resendCode').disabled=false},30000)}
async function requestReset(a,email){result(await deadline(a.emailOtp.requestPasswordReset({email})))}
$('accessForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 const id=++epoch,operation=mode,email=$('accessEmail').value.trim(),password=$('accessPassword').value,name=$('accessName').value.trim(),otp=$('accessOtp').value.trim();
 if(operation==='reset'&&password!==$('accessConfirm').value){msg('The passwords do not match.',true);return}
 pending(true,modes[operation].pending);msg('');
 try{
  const a=await client();
  if(operation==='signup'){if(!name)throw Error('Enter your name.');result(await deadline(a.signUp.email({email,password,name})));invalidateToken();formMode('otp');cooldown();msg('Check your inbox and spam folder for the verification code.')}
  else if(operation==='otp'){result(await deadline(a.emailOtp.verifyEmail({email,otp})));invalidateToken();await afterAuth()}
  else if(operation==='forgot'){await requestReset(a,email);formMode('reset');cooldown();msg('If an account exists for this address, a reset code has been requested.')}
  else if(operation==='reset'){result(await deadline(a.emailOtp.resetPassword({email,otp,password})));invalidateToken();formMode('signin');msg('Password reset. Sign in with your new password.')}
  else{const r=await deadline(a.signIn.email({email,password}));if(r?.error?.code==='EMAIL_NOT_VERIFIED'){formMode('otp');cooldown();msg('Verify your email to continue.');return}const d=result(r);invalidateToken();if(d?.user)await enter(d.user);else await afterAuth()}
 }catch(e){if(!$('accountOverlay').hidden)recovery(e);else msg(friendlyAuthError(e),true)}
 finally{if(id===epoch){$('accessPassword').value='';$('accessConfirm').value='';pending(false)}}
});
$('resendCode').addEventListener('click',async()=>{if(busy||Date.now()<resendUntil)return;pending(true,'Sending…');try{const a=await client(),email=$('accessEmail').value.trim();if(mode==='reset')await requestReset(a,email);else result(await deadline(a.emailOtp.sendVerificationOtp({email,type:'email-verification'})));cooldown();msg('A new code was requested.')}catch(e){msg(friendlyAuthError(e),true)}finally{pending(false)}});
$('forgotPassword').addEventListener('click',()=>{if(!busy){epoch++;formMode('forgot')}});
$('togglePassword').addEventListener('click',()=>{const el=$('accessPassword'),show=el.type==='password';el.type=show?'text':'password';$('togglePassword').textContent=show?'Hide':'Show';$('togglePassword').setAttribute('aria-label',show?'Hide password':'Show password')});
$('switchMode').addEventListener('click',()=>{if(!busy){epoch++;formMode(mode==='signup'||mode==='forgot'?'signin':mode==='reset'?'forgot':'signup')}});
$('previewButton').addEventListener('click',()=>{if(busy)return;$('accessGrid').hidden=true;$('previewScreen').hidden=false;window.scrollTo(0,0)});
if($('previewBack'))$('previewBack').addEventListener('click',()=>{if(!busy){formMode('signin');window.scrollTo(0,0)}});
$('accessHome').addEventListener('click',()=>{if(!busy)formMode('signup')});
$('previewJoin').addEventListener('click',()=>{formMode('signup');window.scrollTo(0,0)});
$('previewSignIn').addEventListener('click',()=>{formMode('signin');window.scrollTo(0,0)});
$('overlayClose').addEventListener('click',closeOverlay);
$('accountOverlay').addEventListener('click',e=>{if(e.target===$('accountOverlay')&&!$('overlayClose').hidden)closeOverlay()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('accountOverlay').hidden&&!$('overlayClose').hidden)closeOverlay()});

/* Interactive Public Preview Labs */
(function initPublicPreview(){
 const traceSteps=[
  {epochs:'int(10)',prev:'unbound',note:'Python creates integer object 10 and binds the name epochs to it.'},
  {epochs:'int(10)',prev:'int(10)  (same object)',note:'previous_epochs now points to the exact same integer 10 object—no copy is needed for immutable ints.'},
  {epochs:'int(20)',prev:'int(10)  (unchanged)',note:'Rebinding epochs points it to a new int(20) object. previous_epochs still refers to 10.'}
 ];
 let traceIdx=0;
 function renderTrace(){
  const s=traceSteps[traceIdx];
  if(!$('prevLabStep'))return;
  $('prevLabStep').textContent=`Step ${traceIdx+1} / ${traceSteps.length}`;
  $('prevLabEpoch').textContent=s.epochs;
  $('prevLabPrev').textContent=s.prev;
  $('prevLabNote').textContent=s.note;
  $('prevLabBack').disabled=traceIdx===0;
  $('prevLabNext').textContent=traceIdx===traceSteps.length-1?'Restart trace ↺':'Next step →';
  document.querySelectorAll('.prev-line').forEach((el)=>el.classList.toggle('active',Number(el.dataset.step)===traceIdx));
 }
 if($('prevLabBack'))$('prevLabBack').addEventListener('click',()=>{if(traceIdx>0){traceIdx--;renderTrace()}});
 if($('prevLabNext'))$('prevLabNext').addEventListener('click',()=>{traceIdx=(traceIdx+1)%traceSteps.length;renderTrace()});
 renderTrace();

 const gdCurve=$('prevGdCurve'),gdPath=$('prevGdPath'),gdDot=$('prevGdDot'),gdLr=$('prevGdLr'),gdLrVal=$('prevGdLrVal'),gdReadout=$('prevGdReadout');
 if(gdCurve&&gdPath&&gdDot&&gdLr){
  const mapX=(w)=>36+((w+3)/8)*416;
  const mapY=(loss)=>148-Math.min(130,(loss/16)*126);
  let curveD='';
  for(let w=-2.6;w<=6.6;w+=0.15){const x=mapX(w),y=mapY((w-2)*(w-2));curveD+=(curveD?' L ':'M ')+x.toFixed(1)+' '+y.toFixed(1)}
  gdCurve.setAttribute('d',curveD);
  let gdW=-1.5,gdStep=0,gdPts=[{w:gdW,l:(gdW-2)*(gdW-2)}];
  function renderGd(){
   const lr=Number(gdLr.value),loss=(gdW-2)*(gdW-2);
   gdLrVal.textContent=lr.toFixed(2);
   const cx=Math.max(36,Math.min(452,mapX(gdW))),cy=Math.max(18,Math.min(148,mapY(loss)));
   gdDot.setAttribute('cx',cx.toFixed(1));gdDot.setAttribute('cy',cy.toFixed(1));
   gdPath.setAttribute('d',gdPts.map((p,i)=>(i?'L ':'M ')+Math.max(36,Math.min(452,mapX(p.w))).toFixed(1)+' '+Math.max(18,Math.min(148,mapY(p.l))).toFixed(1)).join(' '));
   const statusMsg=loss<0.01?'Converged near global minimum w* = 2.0!':lr>1.0?'η > 1.0 overshoots and diverges! Lower η to stabilize.':lr===1.0?'η = 1.0 oscillates endlessly across the valley.':'Descending along −η·∇L(w).';
   gdReadout.textContent=`Step ${gdStep} · w = ${gdW.toFixed(2)} · L(w) = ${loss.toFixed(2)} · ${statusMsg}`;
  }
  gdLr.addEventListener('input',renderGd);
  $('prevGdStep').addEventListener('click',()=>{
   const lr=Number(gdLr.value),grad=2*(gdW-2);
   gdW=Math.max(-6,Math.min(10,gdW-lr*grad));
   gdStep++;
   gdPts.push({w:gdW,l:(gdW-2)*(gdW-2)});
   if(gdPts.length>14)gdPts.shift();
   renderGd();
  });
  $('prevGdReset').addEventListener('click',()=>{gdW=-1.5;gdStep=0;gdPts=[{w:gdW,l:(gdW-2)*(gdW-2)}];renderGd()});
  renderGd();
 }
})();

window.addEventListener('load',()=>{
 if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
 setTimeout(()=>{const f=document.createElement('link');f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap';document.head.append(f)},0);
});

window.addEventListener('lai-cloud-change',schedule);window.addEventListener('online',()=>{if(mounted)sync()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&mounted&&!conflict)sync()});window.addEventListener('beforeunload',e=>{if(mounted&&user&&!closed&&cloud.meta(user.id).dirty){e.preventDefault();e.returnValue=''}});
let returning=false;try{returning=localStorage.getItem('lai-returning-learner')==='1'}catch{}formMode(returning?'signin':'signup');if(authUrl){if(cloud.subject)restore();else if(returning)restore(true);else{const warm=()=>{client().catch(()=>{})};$('accessForm').addEventListener('focusin',warm,{once:true});const check=()=>restore(true);if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(check,{timeout:1200});else setTimeout(check,600)}}

