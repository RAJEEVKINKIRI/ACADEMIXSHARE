// AcademixShare — frontend. Add your Supabase project URL and anon key below.
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const BUCKET = "study-materials";
const BRANCHES = ["CSE","CSE-AIML","AIML","CSE-DS","ECE","EEE","MECH","CIVIL","IT","CSBS","Other"];

let supabaseClient = null;
let currentUser = null;
let allMaterials = [];
const $ = (id) => document.getElementById(id);

function configured() {
  return SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_") &&
         SUPABASE_ANON_KEY.length > 20 && !SUPABASE_ANON_KEY.includes("YOUR_");
}
function showNotice(id, message, isError=false) {
  const el = $(id); el.textContent = message; el.classList.remove("hidden","error");
  if (isError) el.classList.add("error");
}
function hideNotice(id) { $(id).classList.add("hidden"); }
function toast(message) {
  const el=$("toast"); el.textContent=message; el.classList.remove("hidden");
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.add("hidden"),3500);
}
function setAuthMode(mode) {
  ["loginForm","signupForm","forgotForm","resetForm"].forEach(id=>$(id).classList.add("hidden"));
  $("authTabs").classList.toggle("hidden", mode==="forgot" || mode==="reset");
  if(mode==="login") $("loginForm").classList.remove("hidden");
  if(mode==="signup") $("signupForm").classList.remove("hidden");
  if(mode==="forgot") $("forgotForm").classList.remove("hidden");
  if(mode==="reset") $("resetForm").classList.remove("hidden");
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.mode===mode));
  hideNotice("authMessage");
}
function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function fileIcon(name="") {
  const ext=name.split(".").pop().toLowerCase();
  return ({pdf:"▧",doc:"▤",docx:"▤",ppt:"▥",pptx:"▥",jpg:"▧",jpeg:"▧",png:"▧",zip:"▣",xls:"▦",xlsx:"▦"})[ext] || "▤";
}
function fillBranchChoices() {
  $("branchOptions").innerHTML=BRANCHES.map(x=>`<option value="${x}"></option>`).join("");
  $("branchFilter").innerHTML='<option value="">All departments</option>'+BRANCHES.map(x=>`<option>${x}</option>`).join("");
}
async function handleSignup(e) {
  e.preventDefault(); hideNotice("authMessage");
  const name=$("signupName").value.trim(), email=$("signupEmail").value.trim(), password=$("signupPassword").value;
  if(password.length<8) return showNotice("authMessage","Use a password with at least 8 characters.",true);
  const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:location.origin+location.pathname}});
  if(error) return showNotice("authMessage",error.message,true);
  if(data.session) await enterApp(data.session.user);
  else { showNotice("authMessage","Account created. Check your email for the verification link, then sign in."); setAuthMode("login"); }
}
async function handleLogin(e) {
  e.preventDefault(); hideNotice("authMessage");
  const {data,error}=await supabaseClient.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
  if(error) return showNotice("authMessage",error.message,true);
  await enterApp(data.user);
}
async function handleForgot(e) {
  e.preventDefault(); hideNotice("authMessage");
  const email=$("forgotEmail").value.trim();
  const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  if(error) return showNotice("authMessage",error.message,true);
  $("resetForm").dataset.email=email;
  setAuthMode("reset");
  showNotice("authMessage","Reset code sent. Check your inbox and spam folder.");
}
async function handleReset(e) {
  e.preventDefault(); hideNotice("authMessage");
  const email=$("resetForm").dataset.email || $("forgotEmail").value.trim();
  const token=$("resetOtp").value.trim();
  const password=$("newPassword").value;
  if(!/^\d{6}$/.test(token)) return showNotice("authMessage","Enter the 6-digit code from your email.",true);
  if(password.length<8) return showNotice("authMessage","New password must contain at least 8 characters.",true);
  const {error:verifyError}=await supabaseClient.auth.verifyOtp({email,token,type:"recovery"});
  if(verifyError) return showNotice("authMessage",verifyError.message,true);
  const {error:updateError}=await supabaseClient.auth.updateUser({password});
  if(updateError) return showNotice("authMessage",updateError.message,true);
  showNotice("authMessage","Password updated successfully. You can now sign in.");
  $("resetForm").reset(); setAuthMode("login");
}
async function enterApp(user) {
  currentUser=user;
  $("authView").classList.add("hidden"); $("appView").classList.remove("hidden");
  $("signOutBtn").classList.remove("hidden");
  const name=user.user_metadata?.full_name || user.email.split("@")[0];
  $("welcomeText").textContent=`Welcome, ${name}. Explore resources shared by your student community.`;
  await loadMaterials();
}
async function signOut() {
  await supabaseClient.auth.signOut(); currentUser=null;
  $("appView").classList.add("hidden"); $("authView").classList.remove("hidden");
  $("signOutBtn").classList.add("hidden"); setAuthMode("login");
}
async function loadMaterials() {
  $("materialsGrid").innerHTML='<div class="empty-state">Loading resources…</div>';
  const {data,error}=await supabaseClient.from("materials").select("*").order("created_at",{ascending:false});
  if(error) { $("materialsGrid").innerHTML=""; toast("Could not load resources: "+error.message); return; }
  allMaterials=data||[]; $("totalCount").textContent=allMaterials.length;
  renderMaterials();
}
function renderMaterials() {
  const q=$("searchInput").value.trim().toLowerCase(), branch=$("branchFilter").value,
        sem=$("semesterFilter").value, type=$("typeFilter").value;
  const filtered=allMaterials.filter(m=>{
    const hay=[m.title,m.subject,m.description,m.branch,m.group_name,m.material_type,m.academic_year].join(" ").toLowerCase();
    return (!q||hay.includes(q))&&(!branch||m.branch===branch)&&(!sem||String(m.semester)===sem)&&(!type||m.material_type===type);
  });
  $("resultsLabel").textContent=`${filtered.length} resource${filtered.length===1?"":"s"} found`;
  $("emptyState").classList.toggle("hidden",filtered.length!==0);
  $("materialsGrid").innerHTML=filtered.map(m=>{
    const date=new Date(m.created_at).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
    const uploader=m.uploader_name||"Student contributor";
    return `<article class="material-card">
      <div class="material-top"><span class="type-pill">${escapeHTML(m.material_type)}</span><span class="file-symbol">${fileIcon(m.file_name)}</span></div>
      <h3>${escapeHTML(m.title)}</h3><div class="subject">${escapeHTML(m.subject)}</div>
      <p class="material-description">${escapeHTML(m.description||"Shared with the AcademixShare community.")}</p>
      <div class="meta-line"><span>${escapeHTML(m.branch)}</span><span>Semester ${escapeHTML(m.semester)}</span>${m.group_name?`<span>${escapeHTML(m.group_name)}</span>`:""}${m.academic_year?`<span>${escapeHTML(m.academic_year)}</span>`:""}</div>
      <div class="material-bottom"><span class="uploader" title="${escapeHTML(uploader)}">By ${escapeHTML(uploader)} · ${date}</span><button class="download-link" data-download="${escapeHTML(m.id)}">Download ↗</button></div>
    </article>`;
  }).join("");
  document.querySelectorAll("[data-download]").forEach(btn=>btn.addEventListener("click",()=>downloadMaterial(btn.dataset.download)));
}
async function downloadMaterial(id) {
  const m=allMaterials.find(x=>x.id===id); if(!m) return;
  const {data,error}=await supabaseClient.storage.from(BUCKET).createSignedUrl(m.file_path,60);
  if(error) return toast("Download unavailable: "+error.message);
  const a=document.createElement("a"); a.href=data.signedUrl; a.target="_blank"; a.rel="noopener"; a.download=m.file_name; a.click();
}
function openUpload() { $("uploadModal").classList.remove("hidden"); $("uploadMessage").classList.add("hidden"); }
function closeUpload() { $("uploadModal").classList.add("hidden"); }
async function handleUpload(e) {
  e.preventDefault(); hideNotice("uploadMessage");
  const file=$("materialFile").files[0];
  if(!file) return showNotice("uploadMessage","Please choose a file.",true);
  if(file.size>MAX_FILE_BYTES) return showNotice("uploadMessage","File is larger than 25 MB. Please choose a smaller file.",true);
  const id=crypto.randomUUID(), safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=`${currentUser.id}/${id}_${safeName}`;
  const uploadBtn=$("uploadForm").querySelector('button[type="submit"]');
  uploadBtn.disabled=true; uploadBtn.textContent="Uploading…";
  const {error:storageError}=await supabaseClient.storage.from(BUCKET).upload(path,file,{upsert:false});
  if(storageError) {uploadBtn.disabled=false;uploadBtn.innerHTML='Upload to AcademixShare <span>→</span>';return showNotice("uploadMessage",storageError.message,true);}
  const row={
    id,owner_id:currentUser.id,title:$("materialTitle").value.trim(),branch:$("materialBranch").value.trim(),
    semester:Number($("materialSemester").value),group_name:$("materialGroup").value.trim()||null,
    subject:$("materialSubject").value.trim(),material_type:$("materialType").value,
    academic_year:$("materialYear").value.trim()||null,description:$("materialDescription").value.trim()||null,
    file_path:path,file_name:file.name,file_size:file.size,mime_type:file.type||"application/octet-stream",
    uploader_name:currentUser.user_metadata?.full_name||currentUser.email.split("@")[0]
  };
  const {error:dbError}=await supabaseClient.from("materials").insert(row);
  if(dbError) {
    await supabaseClient.storage.from(BUCKET).remove([path]);
    uploadBtn.disabled=false;uploadBtn.innerHTML='Upload to AcademixShare <span>→</span>';
    return showNotice("uploadMessage","Could not save material details: "+dbError.message,true);
  }
  $("uploadForm").reset(); $("fileLabel").textContent="Choose a file or drag it here";
  uploadBtn.disabled=false;uploadBtn.innerHTML='Upload to AcademixShare <span>→</span>';
  closeUpload(); toast("Your material has been shared. Thank you!");
  await loadMaterials();
}
function init() {
  fillBranchChoices();
  if(!configured()) {
    showNotice("authMessage","Setup required: add your Supabase Project URL and anon key in app.js. Follow README.md.",true);
  } else {
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
    supabaseClient.auth.getSession().then(({data})=>{if(data.session) enterApp(data.session.user);});
    supabaseClient.auth.onAuthStateChange((event,session)=>{
      if(event==="PASSWORD_RECOVERY" && session) { currentUser=session.user; setAuthMode("reset"); }
    });
  }
  document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>setAuthMode(t.dataset.mode)));
  $("loginForm").addEventListener("submit",handleLogin);
  $("signupForm").addEventListener("submit",handleSignup);
  $("forgotBtn").addEventListener("click",()=>{ $("forgotEmail").value=$("loginEmail").value; setAuthMode("forgot"); });
  $("forgotForm").addEventListener("submit",handleForgot);
  $("resetForm").addEventListener("submit",handleReset);
  document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>setAuthMode("login")));
  $("signOutBtn").addEventListener("click",signOut);
  $("openUpload").addEventListener("click",openUpload);
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeUpload));
  $("uploadForm").addEventListener("submit",handleUpload);
  $("materialFile").addEventListener("change",()=>{$("fileLabel").textContent=$("materialFile").files[0]?.name||"Choose a file or drag it here";});
  ["searchInput","branchFilter","semesterFilter","typeFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderMaterials));
}
document.addEventListener("DOMContentLoaded",init);
