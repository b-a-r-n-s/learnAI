import { createAuthClient } from '@neon/auth';
const authUrl=import.meta.env.VITE_NEON_AUTH_URL;
const cloud=window.learnAICloud, $=id=>document.getElementById(id);
const dialog=$('cloudDialog'), message=$('cloudMessage'), button=$('cloudAccountButton'), form=$('cloudAuthForm');
const status=$('cloudStatus'), actions=$('cloudActions'), authPanel=$('cloudAuthPanel'), accountPanel=$('cloudAccountPanel');
let auth=null,user=null,mode='signin',pendingEmail='',revision=0,remote=null,writing=false,conflict=false,verified=false,timer=null,closed=false;
function inform(text){message.textContent=text}
function badge(text){status.textContent=text}
function panel(which){authPanel.hidden=which!=='auth';accountPanel.hidden=which!=='account'}
function setMode(next){mode=next;$('cloudNameField').hidden=next!=='signup';$('cloudPasswordField').hidden=next==='otp';$('cloudOtpField').hidden=next!=='otp';$('cloudEmail').readOnly=next==='otp';$('cloudName').required=next==='signup';$('cloudPassword').required=next!=='otp';$('cloudOtp').required=next==='otp';$('cloudSubmit').textContent=next==='signup'?'Create account':next==='otp'?'Verify email':'Sign in';$('cloudMode').hidden=next==='otp';$('cloudMode').textContent=next==='signup'?'Already have an account? Sign in':'New here? Create an account';$('cloudResend').hidden=next!=='otp'}
function show(){if(!dialog.open)dialog.showModal()}
function disablePending(){delete document.documentElement.dataset.cloudPending}
function getSessionUser(result){return result?.data?.user||null}
function sdkResult(r){if(r?.error)throw Error(r.error.message||'Authentication request failed');return r?.data}
async function request(method='GET',payload){
 const result=await auth.token();const token=sdkResult(result)?.token;if(!token)throw Error('Sign in again to use cloud storage.');
 const response=await fetch('/api/cloud',{method,headers:{Authorization:'Bearer '+token,...(method==='PUT'?{'Content-Type':'application/json'}:{})},...(method==='PUT'?{body:JSON.stringify(payload)}:{})});
 let data;try{data=await response.json()}catch{throw Error('Cloud endpoint did not return JSON.')}
 if(!response.ok){const e=Error(data.error||'Cloud request failed');e.status=response.status;throw e}return data;
}
function snapshotString(s){return JSON.stringify(cloud.normalize(s))}
function updateActions(kind){
 actions.replaceChildren();
 const add=(label,fn,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className=primary?'primary':'cloud-secondary';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){inform(e.message||'Something went wrong.')}finally{b.disabled=false}});actions.append(b)};
 if(kind==='choose'){
  if(remote.exists){inform('Your saved cloud workspace is ready. Guest progress stays on this device.');add('Open saved workspace',()=>activate(remote.snapshot,remote.revision,false),true)}
  else{inform('Choose how to start your cloud workspace. Guest learning will remain available separately.');add('Start with a blank workspace',()=>activate({},0,true),true);add('Import this device’s guest progress',()=>{if(confirm('Copy your current guest progress, notes and drafts into this account?'))activate(cloud.snap(null),0,true)})}
 }else if(kind==='conflict'){
  inform('Another device saved a newer version. Choose which version to keep. Export a backup before replacing either one.');
  add('Use cloud version',async()=>{const r=await request();if(confirm('Replace this tab’s account workspace with the cloud copy?'))activate(r.snapshot,r.revision,false)},true);
  add('Keep this tab’s version',async()=>{const r=await request();if(confirm('Replace the newer cloud workspace with this tab’s current data?')){cloud.setMeta(user.id,{revision:r.revision,dirty:true});conflict=false;const saved=await sync();if(saved&&!conflict)updateActions('active')}});
 }else if(kind==='active'){inform('Your account workspace is separate from guest learning. Progress, notes, drafts and study history sync when changes are saved.');add('Sync now',async()=>{await sync(true);if(!conflict)inform('Workspace is up to date.')},true)}
 else if(kind==='blocked'){inform('The saved workspace is locked until its account is verified. Sign in again or return to guest mode.');add('Sign in again',()=>{panel('auth');setMode('signin');inform('Sign in to the same account to unlock this workspace.')},true);add('Return to guest mode',()=>{sessionStorage.removeItem('lai-cloud-active-v1');location.reload()})}
 if(kind!=='blocked')add('Export workspace backup',()=>{const snapshot=cloud.snap(cloud.subject||null),blob=new Blob([JSON.stringify({format:'learnai-workspace-v1',snapshot},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='learnai-workspace.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
}
function activate(s,rev,dirty){closed=true;clearTimeout(timer);cloud.stage(user.id,s,rev,dirty);history.replaceState(null,'','#dashboard');location.reload()}
async function enterAccount(u){
 user=u;panel('account');$('cloudAccountName').textContent=u.name||u.email||'Your account';button.textContent='Account';$('cloudSignOut').hidden=false;
 remote=await request();
 if(cloud.subject!==u.id){verified=false;updateActions('choose');badge('Ready to sync');show();return}
 verified=true;const m=cloud.meta(u.id);revision=Number.isSafeInteger(m.revision)?m.revision:0;disablePending();
 if(remote.revision!==revision){if(m.dirty){conflict=true;badge('Sync conflict');updateActions('conflict');show();return}activate(remote.snapshot,remote.revision,false);return}
 updateActions('active');badge(m.dirty?'Changes pending':'Cloud connected');if(m.dirty)schedule();
}
function schedule(){if(!verified||!user||closed||conflict)return;clearTimeout(timer);timer=setTimeout(()=>sync(),4500);badge('Changes pending')}
async function sync(force=false){
 if(!verified||!user||closed||writing||conflict)return false;
 const m=cloud.meta(user.id);
 if(!m.dirty){if(force){const r=await request();if(r.revision!==m.revision){activate(r.snapshot,r.revision,false);return false}}badge('Cloud connected');return true}
 writing=true;clearTimeout(timer);badge('Saving…');const snapshot=cloud.snap(user.id),before=snapshotString(snapshot);
 try{
  const saved=await request('PUT',{revision:m.revision||0,snapshot});
  const changed=before!==snapshotString(cloud.snap(user.id));
  cloud.setMeta(user.id,{revision:saved.revision,dirty:changed});revision=saved.revision;badge(changed?'Changes pending':'Saved to cloud');if(changed)schedule();return !changed;
 }catch(e){if(e.status===409){conflict=true;badge('Sync conflict');updateActions('conflict');show()}else{badge('Sync paused');inform(e.message||'Unable to save. Your changes remain in this tab.');if(force)throw e}return false}finally{writing=false}
}
async function refresh(){try{const session=await auth.getSession();if(session?.error)throw Error(session.error.message||'Unable to check session');const u=getSessionUser(session);if(!u){if(cloud.subject){panel('account');$('cloudAccountName').textContent='Sign-in required';$('cloudSignOut').hidden=true;updateActions('blocked');show();badge('Workspace locked');return}disablePending();panel('auth');button.textContent='Sign in';badge('Guest');return}if(cloud.subject&&cloud.subject!==u.id){user=u;panel('account');$('cloudAccountName').textContent='Different account';$('cloudSignOut').hidden=false;updateActions('blocked');show();return}await enterAccount(u)}catch(e){if(cloud.subject){panel('account');$('cloudAccountName').textContent='Workspace locked';updateActions('blocked');show()}inform(e.message||'Could not restore session.');badge('Connection unavailable')}}
button.addEventListener('click',show);
$('cloudClose').addEventListener('click',()=>{if(!document.documentElement.dataset.cloudPending)dialog.close()});
dialog.addEventListener('cancel',e=>{if(document.documentElement.dataset.cloudPending)e.preventDefault()});
$('cloudMode').addEventListener('click',()=>{setMode(mode==='signin'?'signup':'signin');inform('')});
$('cloudResend').addEventListener('click',async()=>{try{sdkResult(await auth.emailOtp.sendVerificationOtp({email:pendingEmail,type:'email-verification'}));inform('Verification code requested. Check your email.')}catch(e){inform(e.message)}});
form.addEventListener('submit',async e=>{e.preventDefault();const submit=$('cloudSubmit');submit.disabled=true;try{const email=$('cloudEmail').value.trim(),password=$('cloudPassword').value,name=$('cloudName').value.trim();inform('Working…');
 if(mode==='signup'){sdkResult(await auth.signUp.email({email,password,name}));pendingEmail=email;setMode('otp');inform('Enter the verification code sent to your email.')}
 else if(mode==='otp'){sdkResult(await auth.emailOtp.verifyEmail({email:pendingEmail,otp:$('cloudOtp').value.trim()}));setMode('signin');inform('Email verified. Sign in if prompted.');await refresh()}
 else{const r=await auth.signIn.email({email,password});if(r?.error){if(r.error.code==='EMAIL_NOT_VERIFIED'){pendingEmail=email;setMode('otp');inform('Verify your email with the code sent to you.');return}throw Error(r.error.message||'Sign in failed')}await refresh()}
 }catch(e){inform(e.message||'Authentication failed.')}finally{submit.disabled=false;$('cloudPassword').value=''}});
$('cloudSignOut').addEventListener('click',async()=>{const b=$('cloudSignOut');b.disabled=true;try{if(user&&cloud.subject===user.id&&cloud.meta(user.id).dirty){if(conflict||!await sync(true)||cloud.meta(user.id).dirty)throw Error('Save or resolve your pending changes before signing out.')}sdkResult(await auth.signOut());closed=true;clearTimeout(timer);if(cloud.subject&&user?.id!==cloud.subject)sessionStorage.removeItem('lai-cloud-active-v1');else cloud.leave(cloud.subject);history.replaceState(null,'','#dashboard');location.reload()}catch(e){inform(e.message)}finally{b.disabled=false}});
window.addEventListener('lai-cloud-change',schedule);window.addEventListener('online',()=>{if(verified&&!conflict)sync()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&verified&&!conflict)sync()});
if(!authUrl){button.hidden=true;badge('Guest');if(cloud.subject){show();panel('account');updateActions('blocked')}}else{try{auth=createAuthClient(authUrl);setMode('signin');refresh()}catch(e){inform('Account service unavailable');if(cloud.subject){show();panel('account');updateActions('blocked')}}}
