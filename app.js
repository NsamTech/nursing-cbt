// Nsam Technologies - Nursing CBT portal (Firebase project: nsam-nursing-cbt)
// Uses index.html (design), bank.js (window.BANK) and firestore.rules.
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
const toast=t=>{const e=$("toast");e.textContent=t;e.classList.remove("hide");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add("hide"),5000)};

firebase.initializeApp(FB);
const db=firebase.firestore(), auth=firebase.auth();
let me=null, S=null, tmr=null, PAPER=null, SET={}, REV=null, ADM={st:[],rs:[]};

/* ---------- background and typed text (login screen) ---------- */
(function(){const c=$("cv"),x=c.getContext("2d");let w,h,P=[];
 function rs(){w=c.width=c.offsetWidth;h=c.height=c.offsetHeight;P=Array.from({length:Math.round(w*h/9000)},()=>({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3}))}
 function f(){x.clearRect(0,0,w,h);for(const p of P){p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1;x.fillStyle="rgba(74,222,128,.7)";x.beginPath();x.arc(p.x,p.y,1.4,0,6.3);x.fill()}
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const dx=P[i].x-P[j].x,dy=P[i].y-P[j].y,d=dx*dx+dy*dy;if(d<9000){x.strokeStyle="rgba(74,222,128,"+(.16*(1-d/9000))+")";x.beginPath();x.moveTo(P[i].x,P[i].y);x.lineTo(P[j].x,P[j].y);x.stroke()}}
  requestAnimationFrame(f)}
 addEventListener("resize",rs);rs();f()})();
(function(){const T=["Log in early so exam day is calm.","Username, password, then the PIN for the day.","Know your exam day. Know your PIN.","Practise here, relax in the exam hall."];let i=0,j=0,del=false;const el=$("typed");
 (function t(){const s=T[i];el.textContent=s.slice(0,j);if(!del&&j<s.length){j++;setTimeout(t,45)}else if(!del){del=true;setTimeout(t,1600)}else if(j>0){j--;setTimeout(t,22)}else{del=false;i=(i+1)%T.length;setTimeout(t,300)}})()})();

/* ---------- views ---------- */
function show(v){["login","app","room","rev","admin"].forEach(s=>$(s).classList.toggle("hide",s!==v))}
function view(v){
  $("vRes").classList.toggle("hide",v!=="res");$("vDash").classList.toggle("hide",v!=="dash");$("vList").classList.toggle("hide",v!=="list");
  $("nDash").classList.toggle("on",v==="dash");$("nExam").classList.toggle("on",v==="list");
  if(v==="res")paintResults();
}
function msg(h){$("ov2b").innerHTML=h;$("ov2").classList.remove("hide");$("ov2c").onclick=()=>$("ov2").classList.add("hide")}

/* ---------- student login ---------- */
function showErr(m){const e=$("lerr");e.textContent=m;e.classList.remove("hide")}
async function login(){
  $("lerr").classList.add("hide");
  const u=$("u").value.trim(), pw=$("p").value;
  if(!u||!pw) return showErr("Please enter your username and password.");
  $("signin").disabled=true;
  try{
    const d=await db.collection("students").doc(key(u)).get();
    if(!d.exists||d.data().h!==await studentHash(u,pw)) return showErr("Invalid username or password.");
    const s=d.data();
    if(!s.active) return showErr("Your account is awaiting activation. Please contact the administrator.");
    me={k:key(u),u:s.username,n:s.name};
    localStorage.ns_me=JSON.stringify(me);
    db.collection("logins").add({k:me.k,u:me.u,n:me.n,at:firebase.firestore.FieldValue.serverTimestamp()}).catch(()=>{});
    enter();
  }catch(e){showErr("Network problem. Check your internet and try again.")}
  finally{$("signin").disabled=false}
}
function logout(){localStorage.removeItem("ns_me");localStorage.removeItem("ns_s");me=null;S=null;clearInterval(tmr);$("u").value="";$("p").value="";show("login")}
$("eye").onclick=()=>{const p=$("p");p.type=p.type==="password"?"text":"password"};
["u","p"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter")login()}));
$("signin").onclick=login;
$("logout").onclick=logout;

/* ---------- dashboard ---------- */
async function loadSettings(){try{const d=await db.collection("settings").doc("main").get();SET=d.exists?d.data():{}}catch(e){}return SET}
function paintAnn(){const a=$("ann");a.textContent="📢 "+(SET.banner||"");a.classList.toggle("hide",!SET.banner)}
function enter(){
  show("app");view("dash");
  $("wId").textContent=me.u;$("pId").textContent=me.u;$("pN").textContent=me.n;$("pU").textContent=me.u;
  $("exlist").innerHTML=PAPERS.map(p=>`<button class="exc" data-k="${p.k}"><span class="l">🔓</span><span><b>${p.n}</b><em>Duration: 3 hours</em><em>No of Question: ${TOTAL}</em></span></button>`).join("");
  $("exlist").onclick=e=>{const b=e.target.closest(".exc");if(b)openPin(b.dataset.k)};
  loadSettings().then(paintAnn);
  retryPending();
}
$("nDash").onclick=()=>view("dash");
$("nExam").onclick=()=>view("list");
$("goObj").onclick=()=>view("list");
$("goRes").onclick=()=>view("res");
document.querySelectorAll("[data-na]").forEach(b=>b.onclick=()=>msg("<div class='ok'>ℹ️</div><p style='margin-top:8px;font-size:13px'>This section is not available yet. Use <b>Objective Questions</b> to take your paper.</p>"));

/* ---------- local results history (this device only) ---------- */
const hist=()=>JSON.parse(localStorage.ns_hist||"[]");
function addHist(r){const h=hist();h.push(r);localStorage.ns_hist=JSON.stringify(h.slice(-200))}
function paintResults(){
  const it=hist().filter(x=>x.k===me.k).sort((a,b)=>b.t-a.t);
  $("reslist").innerHTML=it.length?`<table class="at"><tr><th>Paper</th><th>Score</th><th>%</th><th>Date</th></tr>${it.map(x=>`<tr><td>${esc(papName(x.paper))}</td><td>${x.correct}/${x.total}${x.auto?" (time up)":""}</td><td>${x.pct}%</td><td>${new Date(x.t).toLocaleString()}</td></tr>`).join("")}</table>`:'<p style="padding:12px">No attempts yet on this device. Take a paper from <b>Objective Questions</b> and your scores will show here.</p>';
}

/* ---------- paper PIN ---------- */
function openPin(k){PAPER=PAPERS.find(p=>p.k===k);$("mc").textContent=PAPER.n;$("pin").value="";$("merr").textContent="";$("ov").classList.remove("hide");$("pin").focus()}
$("mx").onclick=()=>$("ov").classList.add("hide");
$("mgo").onclick=goPin;
$("pin").addEventListener("keydown",e=>{if(e.key==="Enter")goPin()});
async function goPin(){
  const pin=$("pin").value.trim();
  if(!pin) return $("merr").textContent="Please enter the PIN.";
  $("mgo").disabled=true;
  try{
    await loadSettings();
    const pk=PAPER.k, h=(SET.pinh||{})[pk];
    if(!h||await pinHash(pk,pin)!==h) return $("merr").textContent="Wrong PIN for "+PAPER.n+". Check and try again.";
    const qs=(BANK[pk]||[]).filter(q=>q&&q.q);
    if(!qs.length) return $("merr").textContent=PAPER.n+" questions are not available yet.";
    const ids=shuffle(qs.map(q=>q.id)).slice(0,TOTAL);
    S={k:pk,ids,a:{},f:{},i:0,start:Date.now(),dur:SECS};
    save();$("ov").classList.add("hide");room();
  }catch(e){$("merr").textContent="Network problem. Try again."}
  finally{$("mgo").disabled=false}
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
function pick(l){S.a[S.ids[S.i]]=l;save();draw()}
function toggleFlag(){const id=S.ids[S.i];if(S.f[id])delete S.f[id];else S.f[id]=1;save();draw()}
function draw(){
  const n=S.ids.length,id=S.ids[S.i],q=getQ(S.k,id),done=Object.keys(S.a).length;
  $("cA").textContent=done;$("cR").textContent=n-done;$("cT").textContent=n;
  $("qn").textContent="Question "+(S.i+1)+" of "+n;
  $("qt").textContent=q.q;
  $("opts").innerHTML=q.o.map((o,j)=>`<button class="opt ${S.a[id]===L[j]?"sel":""}" data-l="${L[j]}"><b>${L[j]}.</b> ${esc(o)}</button>`).join("");
  document.querySelectorAll(".opt").forEach(b=>b.onclick=()=>pick(b.dataset.l));
  $("flag").textContent=S.f[id]?"⚑ Flagged":"⚑ Flag";
  $("dots").innerHTML=S.ids.map((x,j)=>`<button class="dot ${S.a[x]?"ans":""} ${j===S.i?"cur":""} ${S.f[x]?"flg":""}" data-j="${j}">${j+1}</button>`).join("");
  document.querySelectorAll(".dot").forEach(b=>b.onclick=()=>go(+b.dataset.j));
  $("pv").disabled=S.i===0;$("nx").disabled=S.i===n-1;
}
$("pv").onclick=()=>go(S.i-1);
$("nx").onclick=()=>go(S.i+1);
$("flag").onclick=toggleFlag;
document.addEventListener("keydown",e=>{
  if(!S||$("room").classList.contains("hide")||!$("ov3").classList.contains("hide"))return;
  const k=e.key.toUpperCase();
  if(k.length===1&&"ABCD".includes(k))pick(k);else if(k==="N")go(S.i+1);else if(k==="P")go(S.i-1);
});
$("submit").onclick=()=>{
  const n=S.ids.length,un=S.ids.filter(x=>!S.a[x]),fl=S.ids.filter(x=>S.f[x]);
  const chips=arr=>arr.map(x=>{const j=S.ids.indexOf(x);return `<button class="chip" data-j="${j}">${j+1}</button>`}).join("")||"<i>none</i>";
  $("ov3b").innerHTML=`<h3>Review before submitting</h3><p>Answered <b>${n-un.length}</b> of ${n}</p><p><b>Unanswered</b> (tap a number to go there)</p><div class="chips">${chips(un)}</div><p><b>Flagged for review</b></p><div class="chips">${chips(fl)}</div>`;
  $("ov3").classList.remove("hide");
  document.querySelectorAll("#ov3b .chip").forEach(b=>b.onclick=()=>{$("ov3").classList.add("hide");go(+b.dataset.j)});
};
$("ov3k").onclick=()=>$("ov3").classList.add("hide");
$("ov3s").onclick=()=>{$("ov3").classList.add("hide");finish(false)};

/* ---------- saving results ---------- */
async function saveResult(r){
  await db.collection("results").add({k:r.k,u:r.u,n:r.n,paper:r.paper,correct:r.correct,total:r.total,pct:r.pct,t:firebase.firestore.FieldValue.serverTimestamp()});
}
function pend(r){const p=JSON.parse(localStorage.ns_p||"[]");p.push(r);localStorage.ns_p=JSON.stringify(p)}
async function retryPending(){
  const p=JSON.parse(localStorage.ns_p||"[]");if(!p.length)return true;
  const rest=[];for(const r of p){try{await saveResult(r)}catch(e){rest.push(r)}}
  if(rest.length)localStorage.ns_p=JSON.stringify(rest);else localStorage.removeItem("ns_p");
  return !rest.length;
}
async function finish(auto){
  clearInterval(tmr);if(!S)return;
  const rows=S.ids.map((id,i)=>({i,q:getQ(S.k,id),p:S.a[id]}));
  const total=rows.length,ok=rows.filter(r=>r.p===r.q.a).length,pct=Math.round(ok/total*100);
  const rec={k:me.k,u:me.u,n:me.n,paper:S.k,correct:ok,total,pct,auto:!!auto,t:Date.now()};
  S=null;localStorage.removeItem("ns_s");
  let saved=true;try{await saveResult(rec)}catch(e){saved=false;pend(rec)}
  addHist(rec);
  REV={rows};
  show("rev");
  $("revT").textContent=(auto?"Time up, exam submitted · ":"Exam submitted · ")+papName(rec.paper);
  $("revS").textContent=ok+" / "+total;
  $("revI").textContent=pct+"% · "+(total-ok)+" missed"+(saved?"":" · Not saved online yet");
  $("revRetry").classList.toggle("hide",saved);
  drawRev("a");scrollTo(0,0);
}
function drawRev(f){
  $("tgA").classList.toggle("on",f==="a");$("tgM").classList.toggle("on",f==="m");
  $("revL").innerHTML=REV.rows.filter(r=>f==="a"||r.p!==r.q.a).map(r=>{
    const c=r.p===r.q.a;
    return `<div class="rvc ${c?"good":r.p?"bad":"skip"}"><div class="st">Question ${r.i+1} · ${c?"Correct":r.p?"Incorrect":"Not answered"}</div><div class="rq">${esc(r.q.q)}</div>${r.q.o.map((o,j)=>{const a=L[j]===r.q.a,w=L[j]===r.p&&!a;return `<div class="ro ${a?"cor":w?"wr":""}"><b>${L[j]}.</b> ${esc(o)}${a?'<i style="color:#178a3a">✓ Correct answer</i>':w?'<i style="color:#be123c">✗ Your answer</i>':""}</div>`}).join("")}<div class="why"><b>Explanation:</b> ${esc(r.q.e||"Explanation coming soon.")}</div></div>`;
  }).join("")||'<div class="revh">Perfect score. No missed questions.</div>';
}
$("tgA").onclick=()=>drawRev("a");
$("tgM").onclick=()=>drawRev("m");
$("revBack").onclick=()=>{show("app");view("list")};
$("revRetry").onclick=async()=>{
  if(await retryPending()){$("revRetry").classList.add("hide");$("revI").textContent=$("revI").textContent.replace(" · Not saved online yet"," · Saved");toast("Result saved")}
  else toast("Still no connection. Try again.");
};

/* ---------- admin ---------- */
const ADMIN_NAV='<nav><div class="brand">Nsam Technologies<small>ADMIN</small></div><div class="nl"><a id="aRf">Refresh</a><a class="lo" id="aLo">Logout</a></div></nav>';
function showAdminLogin(m=""){
  show("admin");
  $("admin").innerHTML=`<div class="alog"><div class="ac acard"><div class="logo im" style="margin:0 auto 14px"><img src="logo.png" alt="Nsam Technologies logo"></div><div class="abadge">ADMIN ACCESS</div><h2>Administrator Login</h2><p class="asub">Sign in to manage students and results.</p><input id="ae" type="email" placeholder="Admin email" autocomplete="username"><input id="ap" type="password" placeholder="Password" autocomplete="current-password"><button class="ab" id="ag" style="width:100%;margin-top:10px">➜&nbsp; SIGN IN</button><p class="aerr">${esc(m)}</p><a class="aback" href="#">← Back to student login</a></div><div class="afoot">Nsam Technologies · Nursing CBT Practice Portal</div></div>`;
  $("ap").addEventListener("keydown",e=>{if(e.key==="Enter")$("ag").click()});
  $("ag").onclick=async()=>{
    try{await auth.signInWithEmailAndPassword($("ae").value.trim(),$("ap").value)}
    catch(e){
      const m={"auth/user-not-found":"No admin account exists with this email. Create it in Firebase Authentication first.",
        "auth/wrong-password":"Password is incorrect.",
        "auth/invalid-credential":"Email or password is incorrect.",
        "auth/invalid-email":"That email address is not valid.",
        "auth/operation-not-allowed":"Email/password sign-in is not turned on. Enable it in Firebase Authentication → Sign-in method.",
        "auth/too-many-requests":"Too many attempts. Wait a few minutes and try again.",
        "auth/network-request-failed":"Network problem. Check your internet and try again."}[e.code]||("Sign-in failed ("+(e.code||"unknown")+").");
      showAdminLogin(m);
    }
  };
}
async function loadAdmin(){
  show("admin");
  $("admin").innerHTML='<div class="ac">Loading…</div>';
  try{
    if(auth.currentUser){await auth.currentUser.reload();await auth.currentUser.getIdToken(true)}
    const [st,rs]=await Promise.all([db.collection("students").get(),db.collection("results").get()]);
    ADM.st=st.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.username.localeCompare(b.username));
    ADM.rs=rs.docs.map(d=>d.data()).sort((a,b)=>ms(b.t)-ms(a.t));
    adminView();
  }catch(e){
    const u=auth.currentUser;
    let box='<div class="ac"><p style="color:#be123c">Could not load data. Make sure you are signed in with the admin account.</p></div>';
    if(u&&!u.emailVerified){
      box=`<div class="ac"><h2>Verify your admin email first</h2><p class="asub">The security rules only open the dashboard to a verified admin email. Click the button, open the verification link sent to ${esc(u.email)}, then press Refresh.</p><div class="atop"><button class="ab" id="sendVer">Send verification email</button></div></div>`;
    }
    $("admin").innerHTML=ADMIN_NAV+box;
    bindAdminNav();
    if($("sendVer"))$("sendVer").onclick=async()=>{try{await u.sendEmailVerification();toast("Verification email sent. Check your inbox and spam folder.")}catch(err){toast("Could not send: "+(err.code||err.message))}};
  }
}
function bindAdminNav(){$("aRf").onclick=loadAdmin;$("aLo").onclick=()=>auth.signOut()}
function adminView(){
  const act=ADM.st.filter(s=>s.active).length;
  $("admin").innerHTML=ADMIN_NAV+`<div class="ahead"><h1>Admin Dashboard</h1><p>Manage students and results</p></div>
  <div class="ac"><div class="astats"><div><b>${ADM.st.length}</b>Students</div><div><b>${act}</b>Active</div><div><b>${ADM.rs.length}</b>Results</div></div></div>
  <div class="ac"><h2>Add a student</h2><p class="asub">Saving an existing username replaces that student. Give the student their password; it cannot be shown again.</p><input id="nu" type="text" placeholder="Username (e.g. DOM/3Y1S/05)"><input id="np" type="text" placeholder="Password"><input id="nn" type="text" placeholder="Full name"><div class="atop"><button class="ab" id="addStu">Save student</button></div></div>
  <div class="ac"><h2>Students</h2><div id="ls"></div></div>
  <div class="ac"><div class="atop"><h2 style="margin:0">Results</h2><button class="ab s" id="csv">Export CSV</button></div><div id="rl"></div></div>`;
  bindAdminNav();
  $("addStu").onclick=addStudent;$("csv").onclick=exportCsv;
  $("ls").innerHTML=ADM.st.length?ADM.st.map(s=>`<div class="arow" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>${esc(s.name)}</b><small style="display:block;color:#6b7785">${esc(s.username)}</small></span><label class="sw"><input type="checkbox" data-id="${esc(s.id)}" ${s.active?"checked":""}><i></i></label></div>`).join(""):'<p class="asm">No students yet.</p>';
  document.querySelectorAll("[data-id]").forEach(c=>c.onchange=()=>toggleStudent(c.dataset.id,c.checked));
  $("rl").innerHTML=ADM.rs.length?`<table class="at"><tr><th>Student</th><th>Paper</th><th>Score</th><th>%</th><th>When</th></tr>${ADM.rs.slice(0,300).map(r=>`<tr><td>${esc(r.n)}<br><small>${esc(r.u)}</small></td><td>${esc(papName(r.paper))}</td><td>${r.correct}/${r.total}</td><td>${r.pct}%</td><td>${fmtTime(r.t)}</td></tr>`).join("")}</table>`:'<p class="asm">No results yet.</p>';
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
    toast("Student saved. Password: "+pw);
    loadAdmin();
  }catch(e){toast("Could not save the student.")}
}
function exportCsv(){
  const rows=[["Name","Username","Paper","Correct","Total","Percent","Date"],...ADM.rs.map(r=>[r.n,r.u,papName(r.paper),r.correct,r.total,r.pct+"%",fmtTime(r.t)])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="nursing-results.csv";a.click();
}

/* ---------- routing ---------- */
function route(){
  if(location.hash==="#admin"){return auth.currentUser?loadAdmin():showAdminLogin()}
  if(!me&&localStorage.ns_me)me=JSON.parse(localStorage.ns_me);
  if(!me)return show("login");
  if(!S&&localStorage.ns_s)S=JSON.parse(localStorage.ns_s);
  if(S){if(left()<=0)return finish(true);return room()}
  enter();
}
addEventListener("hashchange",route);
auth.onAuthStateChanged(()=>{if(location.hash==="#admin")route()});
route();
