// Nsam Technologies - Nursing CBT portal (Firebase project: nsam-nursing-cbt)
// Works with bank.js (window.BANK) and the firestore.rules in this folder.
const FB={apiKey:"AIzaSyCPiabYA3mWOtSIOUxQXiqpGCvDis2mnYM",authDomain:"nsam-nursing-cbt.firebaseapp.com",projectId:"nsam-nursing-cbt",storageBucket:"nsam-nursing-cbt.firebasestorage.app",messagingSenderId:"46816774466",appId:"1:46816774466:web:2c76c0534351177e9220db"};
const TOTAL=250, SECS=10800, L=["A","B","C","D"];
const PAPERS=[{k:"paper1",n:"Paper I"},{k:"paper2",n:"Paper II"}];

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const key=u=>u.trim().toUpperCase().replace(/\//g,"_");
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");
const studentHash=(u,p)=>sha(key(u)+"|"+p.trim().toUpperCase());
const pinHash=(pk,pin)=>sha(pk+"|"+pin.trim().toUpperCase());
const shuffle=x=>{const a=[...x];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const papName=k=>(PAPERS.find(p=>p.k===k)||{n:k}).n;
const fmtTime=t=>t&&t.toDate?t.toDate().toLocaleString():(t?new Date(t).toLocaleString():"-");
const ms=t=>t&&t.toDate?t.toDate().getTime():(+t||0);
const getQ=(pk,id)=>(BANK[pk]||[]).find(q=>q.id===id);

firebase.initializeApp(FB);
const db=firebase.firestore(), auth=firebase.auth();
let me=null, S=null, tmr=null, PAPER=null, SET={}, ADM={students:[],results:[]};

/* ---------- views and messages ---------- */
function show(id){["login","student","room","result","admin"].forEach(v=>$(v).classList.toggle("hide",v!==id))}
function showErr(m){$("lerr").textContent=m}
function toast(t){const e=$("toast");e.textContent=t;e.classList.remove("hide");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add("hide"),5000)}

/* ---------- student login ---------- */
async function login(){
  showErr("");
  const u=$("u").value.trim(), pw=$("p").value;
  if(!u||!pw) return showErr("Please enter your username and password.");
  $("signin").disabled=true;
  try{
    const d=await db.collection("students").doc(key(u)).get();
    if(!d.exists||d.data().h!==await studentHash(u,pw)) return showErr("Invalid username or password.");
    const s=d.data();
    if(!s.active) return showErr("Your account is not active yet. Contact the administrator.");
    me={k:key(u),u:s.username,n:s.name};
    localStorage.ns_me=JSON.stringify(me);
    db.collection("logins").add({k:me.k,u:me.u,n:me.n,at:firebase.firestore.FieldValue.serverTimestamp()}).catch(()=>{});
    showDash();
  }catch(e){showErr("Network problem. Check your internet and try again.")}
  finally{$("signin").disabled=false}
}
async function loadSettings(){
  try{const d=await db.collection("settings").doc("main").get();SET=d.exists?d.data():{}}catch(e){SET={}}
}
function showDash(){
  show("student");
  $("who").textContent=me.n+" ("+me.u+")";
  $("papers").innerHTML=PAPERS.map(p=>`<button class="pc" data-k="${p.k}"><b>${p.n}</b><span>${TOTAL} questions · 3 hours · ${(BANK[p.k]||[]).length} available now</span></button>`).join("");
  document.querySelectorAll(".pc").forEach(b=>b.onclick=()=>openPin(b.dataset.k));
  loadSettings();
  retryPending();
}
function logout(){localStorage.removeItem("ns_me");localStorage.removeItem("ns_s");me=null;S=null;$("u").value="";$("p").value="";show("login")}

/* ---------- paper PIN ---------- */
function openPin(k){
  PAPER=PAPERS.find(p=>p.k===k);
  $("mc").textContent=PAPER.n;$("pin").value="";$("merr").textContent="";
  $("pinBox").classList.remove("hide");$("pin").focus();
}
function closePin(){$("pinBox").classList.add("hide")}
async function goPin(){
  const pin=$("pin").value.trim();
  if(!pin) return $("merr").textContent="Please enter the PIN.";
  const pk=PAPER.k, h=(SET.pinh||{})[pk];
  if(!h||await pinHash(pk,pin)!==h) return $("merr").textContent="Wrong PIN for "+PAPER.n+". Check and try again.";
  const qs=(BANK[pk]||[]).filter(q=>q&&q.q);
  if(!qs.length) return $("merr").textContent=PAPER.n+" questions are not available yet.";
  const ids=shuffle(qs.map(q=>q.id)).slice(0,TOTAL);
  S={k:pk,ids,a:{},f:{},i:0,start:Date.now(),dur:SECS};
  save();closePin();room();
}

/* ---------- exam room ---------- */
const save=()=>localStorage.ns_s=JSON.stringify(S);
const left=()=>Math.max(0,S.dur-Math.floor((Date.now()-S.start)/1000));
function room(){
  show("room");
  $("rName").textContent=me.n+" · "+papName(S.k);
  clearInterval(tmr);draw();tick();
  tmr=setInterval(tick,1000);
}
function tick(){
  if(!S) return;
  const l=left(),h=Math.floor(l/3600),m=Math.floor(l%3600/60),s=l%60;
  $("tm").textContent=[h,m,s].map(x=>String(x).padStart(2,"0")).join(":");
  $("tm").classList.toggle("low",l<600);
  if(l<=0) finish(true);
}
function go(i){if(i<0||i>=S.ids.length)return;S.i=i;save();draw();scrollTo(0,0)}
function pick(l){const id=S.ids[S.i];S.a[id]=l;save();draw()}
function toggleFlag(){const id=S.ids[S.i];if(S.f[id])delete S.f[id];else S.f[id]=1;save();draw()}
function draw(){
  const n=S.ids.length,id=S.ids[S.i],q=getQ(S.k,id);
  $("cnt").textContent="Answered "+Object.keys(S.a).length+" of "+n;
  $("qn").textContent="Question "+(S.i+1)+" of "+n;
  $("qt").textContent=q.q;
  $("opts").innerHTML=q.o.map((o,j)=>`<button class="opt ${S.a[id]===L[j]?"sel":""}" data-l="${L[j]}"><b>${L[j]}.</b> ${esc(o)}</button>`).join("");
  document.querySelectorAll(".opt").forEach(b=>b.onclick=()=>pick(b.dataset.l));
  $("flag").textContent=S.f[id]?"⚑ Flagged":"⚑ Flag";
  $("dots").innerHTML=S.ids.map((x,j)=>`<button class="dot ${S.a[x]?"ans":""} ${j===S.i?"cur":""} ${S.f[x]?"flg":""}" data-j="${j}">${j+1}</button>`).join("");
  document.querySelectorAll(".dot").forEach(b=>b.onclick=()=>go(+b.dataset.j));
  $("pv").disabled=S.i===0;$("nx").disabled=S.i===n-1;
}
function confirmSubmit(){
  const un=S.ids.length-Object.keys(S.a).length;
  if(confirm(un?"You have "+un+" unanswered question(s). Submit now?":"Submit your paper now?")) finish(false);
}

/* ---------- results ---------- */
async function saveResult(r){
  await db.collection("results").add({k:r.k,u:r.u,n:r.n,paper:r.paper,correct:r.correct,total:r.total,pct:r.pct,t:firebase.firestore.FieldValue.serverTimestamp()});
}
function pend(r){const p=JSON.parse(localStorage.ns_p||"[]");p.push(r);localStorage.ns_p=JSON.stringify(p)}
async function retryPending(){
  const p=JSON.parse(localStorage.ns_p||"[]");if(!p.length)return;
  const rest=[];for(const r of p){try{await saveResult(r)}catch(e){rest.push(r)}}
  if(rest.length)localStorage.ns_p=JSON.stringify(rest);else localStorage.removeItem("ns_p");
}
async function finish(auto){
  clearInterval(tmr);if(!S)return;
  const rows=S.ids.map(id=>({q:getQ(S.k,id),p:S.a[id]}));
  const total=rows.length,correct=rows.filter(r=>r.p===r.q.a).length,pct=Math.round(correct/total*100);
  const rec={k:me.k,u:me.u,n:me.n,paper:S.k,correct,total,pct,t:Date.now()};
  const paper=S.k;
  S=null;localStorage.removeItem("ns_s");
  let saved=true;
  try{await saveResult(rec)}catch(e){saved=false;pend(rec)}
  showResult({paper,correct,total,pct,auto,saved,rows});
}
function showResult(x){
  show("result");
  $("rs").textContent=x.pct+"%";
  $("rd").textContent=x.correct+" of "+x.total+" correct · "+papName(x.paper)+(x.auto?" · time was up":"");
  $("rsave").textContent=x.saved?"Your result has been saved.":"Could not save online. It will be sent automatically the next time you log in.";
  const wrong=x.rows.filter(r=>r.p!==r.q.a);
  $("rl").innerHTML=wrong.length?wrong.map(r=>`<div class="rev"><b>${esc(r.q.q)}</b>${r.q.o.map((o,j)=>{const cor=L[j]===r.q.a,mine=L[j]===r.p;return `<div class="ro ${cor?"cor":mine?"wr":""}"><b>${L[j]}.</b> ${esc(o)}${cor?" ✓ correct answer":mine?" ✗ your answer":""}</div>`}).join("")}${r.p?"":'<div class="why">Not answered</div>'}<div class="why"><b>Explanation:</b> ${esc(r.q.e||"Explanation coming soon.")}</div></div>`).join(""):'<p class="ok">Perfect score. No missed questions.</p>';
}

/* ---------- admin ---------- */
function showAdminLogin(){$("adminLogin").classList.remove("hide");$("adminBox").classList.add("hide")}
async function adminSignIn(){
  $("aerr").textContent="";
  try{await auth.signInWithEmailAndPassword($("ae").value.trim(),$("ap").value)}
  catch(e){$("aerr").textContent="Wrong email or password."}
}
async function loadAdmin(){
  $("adminLogin").classList.add("hide");$("adminBox").classList.remove("hide");
  try{
    const [st,rs]=await Promise.all([db.collection("students").get(),db.collection("results").get()]);
    ADM.students=st.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.username.localeCompare(b.username));
    ADM.results=rs.docs.map(d=>d.data()).sort((a,b)=>ms(b.t)-ms(a.t));
    paintAdmin();
  }catch(e){
    $("admMsg").textContent="Could not load data. Check that you are signed in with the admin account.";
  }
}
function paintAdmin(){
  $("admMsg").textContent="";
  const act=ADM.students.filter(s=>s.active).length;
  $("stats").innerHTML=`<div><b>${ADM.students.length}</b>Students</div><div><b>${act}</b>Active</div><div><b>${ADM.results.length}</b>Results</div>`;
  $("stuList").innerHTML=ADM.students.length?`<table><tr><th>Name</th><th>Username</th><th>Status</th><th></th></tr>${ADM.students.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.username)}</td><td>${s.active?"Active":"Off"}</td><td><button class="sec" data-id="${esc(s.id)}" data-a="${s.active?0:1}">${s.active?"Deactivate":"Activate"}</button></td></tr>`).join("")}</table>`:'<p class="sub">No students yet.</p>';
  document.querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>toggleStudent(b.dataset.id,b.dataset.a==="1"));
  $("resList").innerHTML=ADM.results.length?`<table><tr><th>Student</th><th>Paper</th><th>Score</th><th>%</th><th>When</th></tr>${ADM.results.slice(0,200).map(r=>`<tr><td>${esc(r.n)}<br><small>${esc(r.u)}</small></td><td>${esc(papName(r.paper))}</td><td>${r.correct}/${r.total}</td><td>${r.pct}%</td><td>${fmtTime(r.t)}</td></tr>`).join("")}</table>`:'<p class="sub">No results yet.</p>';
}
async function toggleStudent(id,active){
  try{await db.collection("students").doc(id).update({active});loadAdmin()}
  catch(e){toast("Could not update. Try again.")}
}
async function addStudent(){
  const u=$("nu").value.trim(),pw=$("np").value.trim(),n=$("nn").value.trim();
  if(!u||!pw||!n) return toast("Fill in username, password and name.");
  try{
    await db.collection("students").doc(key(u)).set({username:u,name:n,h:await studentHash(u,pw),active:true});
    toast("Student saved. Give them this password: "+pw);
    $("nu").value="";$("np").value="";$("nn").value="";
    loadAdmin();
  }catch(e){toast("Could not save the student.")}
}
function exportCsv(){
  const rows=[["Name","Username","Paper","Correct","Total","Percent","Date"],...ADM.results.map(r=>[r.n,r.u,papName(r.paper),r.correct,r.total,r.pct+"%",fmtTime(r.t)])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="nursing-results.csv";a.click();
}

/* ---------- routing ---------- */
function route(){
  if(location.hash==="#admin"){show("admin");return auth.currentUser?loadAdmin():showAdminLogin()}
  if(!me&&localStorage.ns_me)me=JSON.parse(localStorage.ns_me);
  if(!me)return show("login");
  if(!S&&localStorage.ns_s)S=JSON.parse(localStorage.ns_s);
  if(S){if(left()<=0)return finish(true);return room()}
  showDash();
}

/* ---------- wire up buttons ---------- */
$("signin").onclick=login;
["u","p"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter")login()}));
$("logout").onclick=logout;
$("mx").onclick=closePin;$("mgo").onclick=goPin;
$("pin").addEventListener("keydown",e=>{if(e.key==="Enter")goPin()});
$("pv").onclick=()=>go(S.i-1);$("nx").onclick=()=>go(S.i+1);
$("flag").onclick=toggleFlag;$("submit").onclick=confirmSubmit;
document.addEventListener("keydown",e=>{
  if(!S||$("room").classList.contains("hide"))return;
  const k=e.key.toUpperCase();
  if(k.length===1&&"ABCD".includes(k))pick(k);else if(k==="N")go(S.i+1);else if(k==="P")go(S.i-1);
});
$("backHome").onclick=showDash;
$("ag").onclick=adminSignIn;
$("ap").addEventListener("keydown",e=>{if(e.key==="Enter")adminSignIn()});
$("aRefresh").onclick=loadAdmin;$("aLogout").onclick=()=>auth.signOut();
$("addStu").onclick=addStudent;$("csv").onclick=exportCsv;
addEventListener("hashchange",route);
auth.onAuthStateChanged(()=>{if(location.hash==="#admin")route()});
route();
