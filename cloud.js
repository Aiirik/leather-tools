import config from './firebase-config.js';
const app=window.LeatherApp,status=document.getElementById('cloudStatus'),login=document.getElementById('cloudLogin'),syncButton=document.getElementById('cloudSync');
const ownerKey='leather-tools-cloud-owner-v1', baseKey='leather-tools-cloud-baseline-v1';
let auth,db,user,api,unsubscribe,timer,running=false,again=false,applying=false,epoch=0,blocked=false;
const message=m=>status.textContent=m;
const snapshot=()=>JSON.stringify(app.snapshot());
const getBase=()=>{try{return JSON.parse(localStorage.getItem(baseKey)||'null')}catch{return null}};
const setBase=(uid,data)=>localStorage.setItem(baseKey,JSON.stringify({uid,data}));
function schedule(){if(!user||applying||blocked)return;clearTimeout(timer);timer=setTimeout(()=>void sync(),900)}
window.LeatherCloud={queue:schedule};
async function sync(){
 if(!user||blocked)return;if(running){again=true;return}running=true;
 const u=user, generation=epoch, id=u.uid, docRef=api.doc(db,'leatherUsers',id);
 const active=()=>user?.uid===id&&epoch===generation;
 try{
  message('Synchronizing…');
  const remote=await api.getDocFromServer(docRef);
  if(!active())return;
  const cloud=remote.exists()?remote.data().payload:null;
  if(cloud!==null&&(!app.valid(JSON.parse(cloud))))throw Error('Cloud data is invalid; no data changed.');
  const local=snapshot(), base=getBase(), known=base?.uid===id?base.data:null;
  const localDirty=known===null?app.hasLocal():local!==known;
  const remoteDirty=cloud!==known;
  let choice='none';
  if(cloud===null){choice='upload'}
  else if(local===cloud){setBase(id,cloud)}
  else if(localDirty&&remoteDirty){
   app.backup(app.snapshot());
   choice=confirm('Leather Tools found different saved data on this device and in your Google account. OK = use cloud data; Cancel = keep this device data and upload it. A local backup is saved.')?'download':'upload';
  }else if(remoteDirty){choice='download'}else if(localDirty){choice='upload'}
  if(!active())return;
  if(choice==='download'){
   if(snapshot()!==local){again=true;return}
   applying=true;try{app.apply(JSON.parse(cloud));setBase(id,cloud)}finally{applying=false}
  }else if(choice==='upload'){
   if(new TextEncoder().encode(local).length>750000)throw Error('Saved data is too large. Export a backup.');
   await api.runTransaction(db,async tx=>{
    const latest=await tx.get(docRef);
    if(!active())throw Error('Account changed');
    const payload=latest.exists()?latest.data().payload:null;
    if(payload!==cloud)throw Error('Cloud changed; sync again to resolve.');
    tx.set(docRef,{payload:local,updatedAt:api.serverTimestamp(),version:1});
   });
   if(!active())return;setBase(id,local);
   if(snapshot()!==local)again=true;
  }
  if(active())message('Cloud synced · '+(u.displayName||u.email||'Google account')+' · '+new Date().toLocaleTimeString());
 }catch(e){if(active())message('Sync unavailable · '+(e.message||'Try again')+' · local data kept')}
 finally{running=false;if(again){again=false;schedule()}}
}
async function start(){
 if(!config?.apiKey||!config?.projectId){message('Local mode · Google setup pending');return}
 try{
  const v='https://www.gstatic.com/firebasejs/11.10.0/';
  const [core,a,f]=await Promise.all([import(v+'firebase-app.js'),import(v+'firebase-auth.js'),import(v+'firebase-firestore.js')]);api=f;
  const instance=core.initializeApp(config,'leather-tools');auth=a.getAuth(instance);db=f.getFirestore(instance);
  await a.setPersistence(auth,a.browserLocalPersistence);
  login.disabled=false;login.onclick=async()=>{
   login.disabled=true;
   try{if(user){await sync();await a.signOut(auth)}else{await a.signInWithPopup(auth,new a.GoogleAuthProvider())}}
   catch(e){message('Google account · '+(e.message||'Sign-in failed'))}
   finally{login.disabled=false}
  };
  syncButton.onclick=()=>void sync();
  a.onAuthStateChanged(auth,async u=>{
   epoch++;clearTimeout(timer);unsubscribe?.();unsubscribe=null;user=u;blocked=false;
   login.textContent=u?'Sign out':'Sign in with Google';syncButton.hidden=!u;
   if(!u){message('Local mode · saved on this device');return}
   const previous=localStorage.getItem(ownerKey);
   if(previous&&previous!==u.uid){blocked=true;message('Different account detected · local data not shared. Use a separate browser profile.');await a.signOut(auth);message('Different account detected · use a separate browser profile');return}
   if(!previous&&app.hasLocal()&&!confirm('Connect the existing Leather Tools data on this device to this Google account?')){blocked=true;await a.signOut(auth);return}
   localStorage.setItem(ownerKey,u.uid);
   await sync();
   if(user?.uid!==u.uid)return;
   unsubscribe=f.onSnapshot(f.doc(db,'leatherUsers',u.uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)schedule()},e=>message('Cloud connection unavailable · '+e.message));
  });
  window.addEventListener('focus',schedule);
  window.addEventListener('online',schedule);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
 }catch(e){message('Google setup unavailable · '+e.message)}
}
void start();
