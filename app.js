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
let QB={};
const getQ=(pk,id)=>(QB[pk]||BANK[pk]||[]).find(q=>q.id===id);
async function loadBank(pk){
  try{
    const d=await db.collection("questions").doc(pk).get();
    const items=d.exists?(d.data().items||[]):[];
    QB[pk]=items.length?items.filter(q=>q&&q.q&&Array.isArray(q.o)):(BANK[pk]||[]);
  }catch(e){QB[pk]=BANK[pk]||[]}
  return QB[pk];
}
const toast=t=>{const e=$("toast");e.textContent=t;e.classList.remove("hide");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add("hide"),5000)};

firebase.initializeApp(FB);
const db=firebase.firestore(), auth=firebase.auth();
let me=null, S=null, tmr=null, PAPER=null, SET={}, REV=null;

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
  loadMe().then(()=>{paintRef();paintBundle()});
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
    await loadBank(pk);
    const qs=(QB[pk]||[]).filter(q=>q&&q.q);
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

/* ---------- referral and class bundle (student side) ---------- */
const PRICE=2000, BUNDLE_PRICE=1500, BUNDLE_MIN=5, BUNDLE_MAX=40, REF_TARGET=10, REF_CASH=10000, SITE_URL="https://nsamtech.github.io/";
const naira=n=>"₦"+(+n||0).toLocaleString();
let MEDOC={};
async function loadMe(){try{const d=await db.collection("students").doc(me.k).get();MEDOC=d.exists?d.data():{}}catch(e){MEDOC={}}}
function paintRef(){
  const el=$("refBox");if(!el||!me)return;
  const code=me.u.trim().toUpperCase(), cnt=+(MEDOC.refCount||0);
  const into=cnt%REF_TARGET, earned=Math.floor(cnt/REF_TARGET)*REF_CASH;
  const link=SITE_URL+"?ref="+encodeURIComponent(code);
  el.innerHTML=`<h3>Refer friends and earn ${naira(REF_CASH)}</h3>
  <p class="sm">Bring ${REF_TARGET} friends who pay and earn ${naira(REF_CASH)} cash. Every ${REF_TARGET} paying friends earns another ${naira(REF_CASH)}. Only paying friends count.</p>
  <p class="sm" style="margin-top:8px">Ask them to type your code <b>${esc(code)}</b> when they pay, or send them this link:</p>
  <p style="word-break:break-all;font-size:12px;margin-top:4px"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>
  <p class="sm" style="margin-top:10px"><b>Progress:</b> ${into} of ${REF_TARGET} paying friends · Total earned: ${naira(earned)}</p>
  <div style="height:8px;background:#e5e7eb;border-radius:4px;margin:6px 0 12px"><i style="display:block;height:100%;width:${into*10}%;background:#22b24c;border-radius:4px"></i></div>
  <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Practise NMCN nursing exams on NsamTech. Use my referral code "+code+" when you pay: "+link)}">Share on WhatsApp</a>`;
}
function paintBundle(){
  const el=$("bundleBox");if(!el||!me)return;
  el.innerHTML=`<h3>Class bundle</h3>
  <p class="sm">Groups of ${BUNDLE_MIN} or more students pay ${naira(PRICE-BUNDLE_PRICE)} less each. Each person pays ${naira(BUNDLE_PRICE)} instead of ${naira(PRICE)}.</p>
  ${MEDOC.bundle?`<p class="sm" style="margin-top:8px">You are in bundle: <b>${esc(MEDOC.bundle)}</b></p>`:""}
  <p class="sm" style="margin-top:10px">Send a request with your class or group name and the usernames of the others (you are included automatically).</p>
  <input id="gName" placeholder="Class or group name" style="width:100%;height:36px;margin:8px 0;border:1px solid #d9e6dd;border-radius:8px;padding:0 10px;font-size:13px">
  <input id="gMem" placeholder="Other usernames, separated by commas" style="width:100%;height:36px;margin:0 0 8px;border:1px solid #d9e6dd;border-radius:8px;padding:0 10px;font-size:13px">
  <button class="btn" id="gSend">Send bundle request</button>
  <p id="gMsg" class="sm" style="margin-top:8px;min-height:16px"></p>`;
  $("gSend").onclick=sendBundle;
}
async function sendBundle(){
  const name=$("gName").value.trim();
  const others=$("gMem").value.split(",").map(x=>x.trim()).filter(Boolean);
  const members=[...new Set([me.u,...others].map(x=>x.toUpperCase()))];
  if(!name) return $("gMsg").textContent="Enter a class or group name.";
  if(members.length<BUNDLE_MIN) return $("gMsg").textContent=`A bundle needs at least ${BUNDLE_MIN} people, including you. You have ${members.length}.`;
  if(members.length>BUNDLE_MAX) return $("gMsg").textContent=`A bundle can have at most ${BUNDLE_MAX} people.`;
  $("gSend").disabled=true;
  try{
    await db.collection("groups").add({name,members,by:me.k,status:"pending",t:firebase.firestore.FieldValue.serverTimestamp()});
    $("gMsg").textContent="Request sent. The admin will confirm your bundle on WhatsApp.";
    $("gName").value="";$("gMem").value="";
  }catch(e){$("gMsg").textContent="Could not send. Check your internet and try again."}
  finally{$("gSend").disabled=false}
}

/* ---------- admin ---------- */
const ADMIN_NAV='<nav><div class="brand">Nsam Technologies<small>ADMIN</small></div><div class="nl"><a id="aRf">Refresh</a><a class="lo" id="aLo">Logout</a></div></nav>';
const ADM={st:[],rs:[],rsBy:{},lg:{},pw:{},groups:[],qc:{}};
function showAdminLogin(m=""){
  show("admin");
  $("admin").innerHTML=`<div class="alog"><div class="ac acard"><div class="logo im" style="margin:0 auto 14px"><img src="logo.png" alt="Nsam Technologies logo"></div><div class="abadge">ADMIN ACCESS</div><h2>Administrator Login</h2><p class="asub">Sign in to manage students and results.</p><input id="ae" type="email" placeholder="Admin email" autocomplete="username"><input id="ap" type="password" placeholder="Password" autocomplete="current-password"><button class="ab" id="ag" style="width:100%;margin-top:10px">➜&nbsp; SIGN IN</button><p class="aerr">${esc(m)}</p><a class="aback" href="#">← Back to student login</a></div><div class="afoot">Nsam Technologies · Nursing CBT Practice Portal</div></div>`;
  $("ap").addEventListener("keydown",e=>{if(e.key==="Enter")$("ag").click()});
  $("ag").onclick=async()=>{
    try{await auth.signInWithEmailAndPassword($("ae").value.trim(),$("ap").value)}
    catch(e){
      const msgs={"auth/user-not-found":"No admin account exists with this email. Create it in Firebase Authentication first.","auth/wrong-password":"Password is incorrect.","auth/invalid-credential":"Email or password is incorrect.","auth/invalid-email":"That email address is not valid.","auth/operation-not-allowed":"Email/password sign-in is not turned on. Enable it in Firebase Authentication → Sign-in method.","auth/too-many-requests":"Too many attempts. Wait a few minutes and try again.","auth/network-request-failed":"Network problem. Check your internet and try again."};
      showAdminLogin(msgs[e.code]||("Sign-in failed ("+(e.code||"unknown")+")."));
    }
  };
}
async function loadAdmin(){
  show("admin");
  $("admin").innerHTML='<div class="ac">Loading…</div>';
  try{
    if(auth.currentUser){await auth.currentUser.reload();await auth.currentUser.getIdToken(true)}
    const [st,rs,lo,sc,gr,qd]=await Promise.all([db.collection("students").get(),db.collection("results").get(),db.collection("logins").get(),db.collection("secrets").get(),db.collection("groups").get(),db.collection("questions").get()]);
    ADM.qc={};qd.forEach(d=>ADM.qc[d.id]=(d.data().items||[]).length);
    ADM.st=st.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.username.localeCompare(b.username));
    ADM.rs=rs.docs.map(d=>d.data()).sort((a,b)=>ms(b.t)-ms(a.t));
    ADM.rsBy={};ADM.rs.forEach(r=>(ADM.rsBy[r.k]??=[]).push(r));
    ADM.lg={};lo.forEach(d=>{const x=d.data();(ADM.lg[x.k]??=[]).push(x)});
    ADM.pw={};sc.forEach(d=>ADM.pw[d.id]=d.data().password);
    ADM.groups=gr.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>ms(b.t)-ms(a.t));
    adminView();
  }catch(e){
    const u=auth.currentUser;
    let box='<div class="ac"><p style="color:#be123c">Could not load data. Make sure you are signed in with the admin account.</p></div>';
    if(u&&!u.emailVerified)box=`<div class="ac"><h2>Verify your admin email first</h2><p class="asub">The security rules only open the dashboard to a verified admin email. Click the button, open the link sent to ${esc(u.email)}, then press Refresh.</p><div class="atop"><button class="ab" id="sendVer">Send verification email</button></div></div>`;
    $("admin").innerHTML=ADMIN_NAV+box;
    bindAdminNav();
    if($("sendVer"))$("sendVer").onclick=async()=>{try{await u.sendEmailVerification();toast("Verification email sent. Check your inbox and spam folder.")}catch(err){toast("Could not send: "+(err.code||err.message))}};
  }
}
function bindAdminNav(){$("aRf").onclick=loadAdmin;$("aLo").onclick=()=>auth.signOut()}
function adminView(){
  const act=ADM.st.filter(s=>s.active).length;
  const sum=o=>Object.values(o).reduce((n,a)=>n+a.length,0);
  const paid=ADM.st.filter(s=>s.paid);
  const collected=paid.reduce((n,s)=>n+(+s.paidAmt||0),0);
  $("admin").innerHTML=ADMIN_NAV+`<div class="ahead"><h1>Admin Dashboard</h1><p>Manage students, payments, bundles, referrals and results</p></div>
  <div class="ac"><div class="astats"><div><b>${ADM.st.length}</b>Students</div><div><b>${act}</b>Active</div><div><b>${paid.length}</b>Paid</div><div><b>${naira(collected)}</b>Collected</div><div><b>${sum(ADM.lg)}</b>Logins</div><div><b>${ADM.rs.length}</b>Exams taken</div></div></div>
  <div class="ac"><h2>Students</h2>
    <input id="q" type="text" placeholder="Search by username or name">
    <div class="atop"><button class="ab s" id="aa">Activate all</button><button class="ab s" id="da">Deactivate all</button></div>
    <div id="ls"></div></div>
  <div class="ac"><h2>Class bundle requests</h2><p class="asm">Confirm a request to assign its members to the bundle. Bundle members do not count toward referrals.</p><div id="gl"></div></div>
  <div class="ac"><h2>Add a student</h2><p class="asm">Saving an existing username replaces that student.</p>
    <div class="atop"><input id="nu" type="text" placeholder="Username (e.g. DOM/3Y1S/05)" style="flex:1"><input id="np" type="text" placeholder="Password (3 letters)" style="flex:1"><input id="nn" type="text" placeholder="Full name" style="flex:1"></div>
    <button class="ab" id="addStu">Save student</button></div>
  <div class="ac"><details><summary><b>Import students</b></summary><p class="asm" style="margin:8px 0">One per line: username,password,name. Importing an existing username replaces it.</p><textarea id="csvIn" rows="6" style="width:100%"></textarea><br><button class="ab" id="im">Import</button></details></div>
  ${questionCard()}<div class="ac"><div class="atop"><h2 style="margin:0">Results</h2><button class="ab s" id="exp">Export CSV</button></div><div id="rl"></div></div>`;
  bindAdminNav();
  $("q").oninput=paintList;
  $("aa").onclick=()=>setAllActive(true);
  $("da").onclick=()=>setAllActive(false);
  $("addStu").onclick=addStudent;
  $("im").onclick=importStudents;
  $("exp").onclick=exportCsv;
  paintList();
  paintGroups();
  $("qRep").onclick=()=>saveQuestions("replace");
  $("qApp").onclick=()=>saveQuestions("append");
  $("qClr").onclick=clearQuestions;
  $("rl").innerHTML=ADM.rs.length?`<table class="at"><tr><th>Student</th><th>Paper</th><th>Score</th><th>%</th><th>When</th></tr>${ADM.rs.slice(0,300).map(r=>`<tr><td>${esc(r.n)}<br><small>${esc(r.u)}</small></td><td>${esc(papName(r.paper))}</td><td>${r.correct}/${r.total}</td><td>${r.pct}%</td><td>${fmtTime(r.t)}</td></tr>`).join("")}</table>`:'<p class="asm">No results yet.</p>';
}
function paintList(){
  const f=($("q").value||"").trim().toLowerCase();
  const list=ADM.st.filter(s=>!f||(s.username+" "+s.name).toLowerCase().includes(f));
  $("ls").innerHTML=list.length?list.map(studentRow).join(""):'<p class="asm">No match.</p>';
  document.querySelectorAll("#ls .sw").forEach(l=>l.onclick=e=>e.stopPropagation());
  document.querySelectorAll("[data-act]").forEach(c=>c.onchange=()=>setActive(c.dataset.act,c.checked));
  document.querySelectorAll("[data-cp]").forEach(b=>b.onclick=()=>changePassword(b.dataset.cp));
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>deleteStudent(b.dataset.del));
  document.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>markPaid(b.dataset.pay));
  document.querySelectorAll("[data-unpay]").forEach(b=>b.onclick=()=>undoPaid(b.dataset.unpay));
  document.querySelectorAll("[data-sr]").forEach(b=>b.onclick=()=>saveReferrer(b.dataset.sr));
}
function studentRow(s){
  const g=ADM.lg[s.id]||[], r=ADM.rsBy[s.id]||[];
  const last=g.length?[...g].sort((a,b)=>ms(b.at)-ms(a.at))[0].at:null;
  const payLine=s.paid
    ?`<p>Payment: <b>Paid ${naira(s.paidAmt)}</b> on ${new Date(s.paidAt).toLocaleDateString()} <button class="ab s" data-unpay="${esc(s.id)}">Undo</button></p>`
    :`<p>Payment: <b style="color:#be123c">Not paid</b> <button class="ab s" data-pay="${esc(s.id)}">Mark as paid</button></p>`;
  return `<details class="arow"><summary><span><b>${esc(s.name)}</b><small>${esc(s.username)}</small></span><span class="asm">Logins ${g.length} · Exams ${r.length}</span><label class="sw"><input type="checkbox" data-act="${esc(s.id)}" ${s.active?"checked":""}><i></i></label></summary>
  <div class="adt"><p>Password: <b>${esc(ADM.pw[s.id]||"not stored")}</b></p><p>Last login: ${last?fmtTime(last):"never"}</p>
  ${payLine}
  <p>Bundle: <b>${esc(s.bundle||"none")}</b></p>
  <p>Referred by: <b>${esc(s.refBy||"nobody")}</b> <input id="rf-${esc(s.id)}" placeholder="Referrer username" style="max-width:170px"> <button class="ab s" data-sr="${esc(s.id)}">Save</button></p>
  <p>Paying referrals: <b>${+s.refCount||0}</b></p>
  ${r.length?`<table><tr><th>Paper</th><th>Score</th><th>%</th><th>When</th></tr>${r.map(x=>`<tr><td>${esc(papName(x.paper))}</td><td>${x.correct}/${x.total}${x.auto?" (time up)":""}</td><td>${x.pct}%</td><td>${fmtTime(x.t)}</td></tr>`).join("")}</table>`:'<p class="asm">No exam taken yet.</p>'}
  <div class="atop" style="margin-top:8px"><input type="text" id="np-${esc(s.id)}" placeholder="New password" style="max-width:160px"><button class="ab s" data-cp="${esc(s.id)}">Change password</button><button class="ab s" data-del="${esc(s.id)}" style="color:#be123c">Delete student</button></div></div></details>`;
}
/* payments and referrals */
const refKey=u=>key(u||"");
async function applyReferral(s){
  if(!s.refBy||s.bundle||s.refCounted)return;
  const rid=refKey(s.refBy);
  if(rid===s.id)return;
  if(!ADM.st.some(x=>x.id===rid))return;
  const b=db.batch();
  b.update(db.collection("students").doc(rid),{refCount:firebase.firestore.FieldValue.increment(1)});
  b.update(db.collection("students").doc(s.id),{refCounted:true});
  await b.commit();
}
async function removeReferral(s){
  if(!s.refCounted||!s.refBy)return;
  const rid=refKey(s.refBy);
  const b=db.batch();
  if(ADM.st.some(x=>x.id===rid))b.update(db.collection("students").doc(rid),{refCount:firebase.firestore.FieldValue.increment(-1)});
  b.update(db.collection("students").doc(s.id),{refCounted:false});
  await b.commit();
}
async function markPaid(id){
  const s=ADM.st.find(x=>x.id===id);if(!s)return;
  const amt=s.bundle?BUNDLE_PRICE:PRICE;
  try{
    await db.collection("students").doc(id).update({paid:true,paidAmt:amt,paidAt:Date.now()});
    await applyReferral({...s,paid:true});
    toast("Marked as paid: "+naira(amt));loadAdmin();
  }catch(e){toast("Could not mark as paid.")}
}
async function undoPaid(id){
  const s=ADM.st.find(x=>x.id===id);if(!s)return;
  if(!confirm("Undo the payment for "+s.name+"?"))return;
  try{
    await removeReferral(s);
    await db.collection("students").doc(id).update({paid:false,paidAmt:0,paidAt:null});
    toast("Payment undone.");loadAdmin();
  }catch(e){toast("Could not undo the payment.")}
}
async function saveReferrer(id){
  const s=ADM.st.find(x=>x.id===id);if(!s)return;
  const v=($("rf-"+id)?.value||"").trim();
  if(v&&!ADM.st.some(x=>x.id===refKey(v)))return toast("No student with that username.");
  try{
    if(s.refCounted)await removeReferral(s);
    await db.collection("students").doc(id).update({refBy:v?v.toUpperCase():""});
    const fresh={...s,refBy:v?v.toUpperCase():""};
    if(s.paid)await applyReferral(fresh);
    toast("Referrer saved.");loadAdmin();
  }catch(e){toast("Could not save the referrer.")}
}
/* class bundles */
function paintGroups(){
  if(!ADM.groups.length){$("gl").innerHTML='<p class="asm">No bundle requests yet.</p>';return}
  $("gl").innerHTML=ADM.groups.map(g=>{
    const missing=g.members.filter(m=>!ADM.st.some(s=>s.id===key(m)));
    return `<div class="arow" style="padding:10px 12px;margin:8px 0"><b>${esc(g.name)}</b> <span class="asm">· ${g.members.length} members · ${esc(g.status)}</span>
    <p class="asm" style="margin:6px 0">${g.members.map(esc).join(", ")}</p>
    ${missing.length?`<p class="asm" style="color:#be123c">Not found as students: ${missing.map(esc).join(", ")}</p>`:""}
    <div class="atop"><button class="ab" data-gok="${esc(g.id)}" ${g.status==="confirmed"?"disabled":""}>${g.status==="confirmed"?"Confirmed":"Confirm and assign"}</button><button class="ab s" data-gdel="${esc(g.id)}" style="color:#be123c">Delete request</button></div></div>`;
  }).join("");
  document.querySelectorAll("[data-gok]").forEach(b=>b.onclick=()=>confirmGroup(b.dataset.gok));
  document.querySelectorAll("[data-gdel]").forEach(b=>b.onclick=()=>deleteGroup(b.dataset.gdel));
}
async function confirmGroup(id){
  const g=ADM.groups.find(x=>x.id===id);if(!g)return;
  if(g.members.length<BUNDLE_MIN)return toast("A bundle needs at least "+BUNDLE_MIN+" members.");
  const found=g.members.filter(m=>ADM.st.some(s=>s.id===key(m)));
  if(!found.length)return toast("None of these usernames are students yet.");
  if(!confirm("Assign "+found.length+" student(s) to "+g.name+"?"))return;
  try{
    const b=db.batch();
    found.forEach(m=>b.update(db.collection("students").doc(key(m)),{bundle:g.name}));
    b.update(db.collection("groups").doc(id),{status:"confirmed"});
    await b.commit();
    toast("Bundle confirmed.");loadAdmin();
  }catch(e){toast("Could not confirm the bundle.")}
}
async function deleteGroup(id){
  if(!confirm("Delete this bundle request?"))return;
  try{await db.collection("groups").doc(id).delete();loadAdmin()}
  catch(e){toast("Could not delete the request.")}
}
async function setActive(id,active){
  try{await db.collection("students").doc(id).update({active});loadAdmin()}
  catch(e){toast("Could not update. Try again.")}
}
async function setAllActive(active){
  if(!confirm((active?"Activate":"Deactivate")+" all students?"))return;
  try{
    const b=db.batch();ADM.st.forEach(s=>b.update(db.collection("students").doc(s.id),{active}));
    await b.commit();loadAdmin();
  }catch(e){toast("Could not update all students.")}
}
async function saveStudent(u,pw,n){
  const id=key(u);
  const old=ADM.st.find(x=>x.id===id)||{};
  await db.collection("students").doc(id).set({...old,username:u,name:n,h:await studentHash(u,pw),active:old.active??true});
  await db.collection("secrets").doc(id).set({password:pw});
}
async function addStudent(){
  const u=$("nu").value.trim(),pw=$("np").value.trim(),n=$("nn").value.trim();
  if(!u||!pw||!n)return toast("Fill in username, password and name.");
  try{await saveStudent(u,pw,n);toast("Student saved.");loadAdmin()}
  catch(e){toast("Could not save the student.")}
}
async function importStudents(){
  const lines=$("csvIn").value.split("\n").map(x=>x.trim()).filter(Boolean);
  const rows=lines.map(l=>{const [u,p,...rest]=l.split(",");return{u:(u||"").trim(),p:(p||"").trim(),n:rest.join(",").trim()}}).filter(r=>r.u&&r.p&&r.n);
  if(!rows.length)return toast("No valid lines. Use username,password,name.");
  try{
    for(const r of rows)await saveStudent(r.u,r.p,r.n);
    toast("Imported "+rows.length+" student(s).");$("csvIn").value="";loadAdmin();
  }catch(e){toast("Import stopped. Check the lines and try again.")}
}
async function changePassword(id){
  const pw=($("np-"+id)?.value||"").trim();
  if(!pw)return toast("Type the new password first.");
  const s=ADM.st.find(x=>x.id===id);if(!s)return;
  try{await saveStudent(s.username,pw,s.name);toast("Password changed.");loadAdmin()}
  catch(e){toast("Could not change the password.")}
}
async function deleteStudent(id){
  const s=ADM.st.find(x=>x.id===id);if(!s)return;
  if(!confirm("Delete "+s.name+" ("+s.username+")? Their results stay in the list."))return;
  try{await db.collection("students").doc(id).delete();await db.collection("secrets").doc(id).delete();loadAdmin()}
  catch(e){toast("Could not delete the student.")}
}
function exportCsv(){
  const rows=[["Name","Username","Paper","Correct","Total","Percent","Date"],...ADM.rs.map(r=>[r.n,r.u,papName(r.paper),r.correct,r.total,r.pct+"%",fmtTime(r.t)])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="nursing-results.csv";a.click();
}

/* ---------- question upload ---------- */
function questionCard(){
  const status=["paper1","paper2"].map(k=>papName(k)+": "+(ADM.qc[k]!==undefined?ADM.qc[k]+" uploaded":"none uploaded, using the sample bank ("+((BANK[k]||[]).length)+")")).join(" · ");
  return `<div class="ac"><h2>Questions</h2>
  <p class="asm">Paste one question per line: question,A,B,C,D,correct letter,explanation. Put any text containing a comma in double quotes. A header line is allowed.</p>
  <p class="asm" style="margin:6px 0"><b>Example:</b> Which vitamin is needed for blood clotting?,Vitamin A,Vitamin C,Vitamin K,Vitamin D,C,Vitamin K helps the liver make clotting factors.</p>
  <p class="asm" style="margin:6px 0">${esc(status)}</p>
  <select id="qp"><option value="paper1">Paper I</option><option value="paper2">Paper II</option></select>
  <textarea id="qin" rows="8" style="width:100%;margin-top:8px" placeholder="Paste questions here, one per line"></textarea>
  <div class="atop"><button class="ab" id="qRep">Replace all questions</button><button class="ab s" id="qApp">Add to existing</button><button class="ab s" id="qClr" style="color:#be123c">Clear uploaded questions</button></div></div>`;
}
function parseCsvLine(line){
  const out=[];let cur="",inQ=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(inQ){if(c==='"'){if(line[i+1]==='"'){cur+='"';i++}else inQ=false}else cur+=c}
    else if(c==='"')inQ=true;
    else if(c===','){out.push(cur.trim());cur=""}
    else cur+=c;
  }
  out.push(cur.trim());
  return out;
}
function parseQuestions(text){
  const good=[],bad=[];
  text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach((line,i)=>{
    const f=parseCsvLine(line);
    if(i===0&&/^question$/i.test(f[0]||""))return;
    const a=(f[5]||"").toUpperCase();
    if(f.length<6||!f[0]||f.slice(1,5).some(x=>!x)||a.length!==1||!"ABCD".includes(a)){bad.push(i+1);return}
    good.push({q:f[0],o:f.slice(1,5),a,e:f[6]||""});
  });
  return {good,bad};
}
async function saveQuestions(mode){
  const pk=$("qp").value;
  if(!$("qin").value.trim())return toast("Paste the questions first.");
  const {good,bad}=parseQuestions($("qin").value);
  if(bad.length)return toast("Check these lines: "+bad.slice(0,8).join(", ")+(bad.length>8?" …":""));
  if(!good.length)return toast("No valid questions found.");
  try{
    const d=await db.collection("questions").doc(pk).get();
    const old=mode==="append"&&d.exists?(d.data().items||[]):[];
    let next=old.reduce((m,q)=>Math.max(m,+q.id||0),0);
    const items=good.map(q=>({id:++next,q:q.q,o:q.o,a:q.a,e:q.e}));
    const all=[...old,...items];
    if(all.length>1000)return toast("Too many questions. The limit is 1000 per paper.");
    await db.collection("questions").doc(pk).set({items:all,updated:firebase.firestore.FieldValue.serverTimestamp()});
    $("qin").value="";
    toast(items.length+" question(s) saved to "+papName(pk)+". Total now "+all.length+".");
    loadAdmin();
  }catch(e){toast("Could not save the questions.")}
}
async function clearQuestions(){
  const pk=$("qp").value;
  if(!confirm("Remove the uploaded questions for "+papName(pk)+"? Students will see the sample bank instead."))return;
  try{await db.collection("questions").doc(pk).delete();toast("Uploaded questions removed.");loadAdmin()}
  catch(e){toast("Could not remove the questions.")}
}

/* ---------- routing ---------- */
async function route(){
  if(location.hash==="#admin"){return auth.currentUser?loadAdmin():showAdminLogin()}
  if(!me&&localStorage.ns_me)me=JSON.parse(localStorage.ns_me);
  if(!me)return show("login");
  if(!S&&localStorage.ns_s)S=JSON.parse(localStorage.ns_s);
  if(S){await loadBank(S.k);if(left()<=0)return finish(true);return room()}
  enter();
}
addEventListener("hashchange",route);
auth.onAuthStateChanged(()=>{if(location.hash==="#admin")route()});
route();
