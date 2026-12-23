/* Bimbel Fun: seven-feature workspace. Loaded after portal.js. */
(function () {
"use strict";
const byId = id => document.getElementById(id);
const money = n => "Rp " + Number(n || 0).toLocaleString("id-ID");
const monthNow = () => new Date().getFullYear() + "-" + String(new Date().getMonth()+1).padStart(2,"0");
const monthStart = m => m + "-01";
const monthEnd = m => { const d=new Date(m+"-01T12:00:00"); d.setMonth(d.getMonth()+1); d.setDate(0); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const safe = v => esc(v);
const dayLabel = n => ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"][Number(n)%7] || "-";
const printWindow = (title, body) => {
 const w=window.open("","_blank"); if(!w){alert("Izinkan pop-up untuk membuka dokumen.");return;}
 w.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+safe(title)+"</title><style>body{font:15px Arial;color:#183b39;max-width:800px;margin:30px auto;padding:20px}header{display:flex;align-items:center;gap:18px;border-bottom:3px solid #24c7bd;padding-bottom:18px}header img{max-width:100px;max-height:70px}h1,h2{color:#168f8a}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #dce9e7;text-align:left;vertical-align:top}.muted{color:#64748b}@media print{button{display:none}}</style></head><body><header><img src='assets/bimbelfun-logo.png' alt='Bimbel Fun'><div><h1>BIMBEL FUN</h1><div class='muted'>Make Learning Fun</div></div></header>"+body+"</body></html>");
 w.document.close(); w.onload=()=>w.print();
};
const btn = (label, attrs) => "<button type='button' "+(attrs||"")+" class='small-btn'>"+label+"</button>";
let popupBusy=false, tutorWorkspaceReady=false;
const baseRenderAdmin=renderAdmin;
const baseLoadTutor=loadTutor;
const baseLoadRecords=loadRecords;
const baseOpenRecordForm=openRecordForm;

function addAdminTabs(){
 const nav=byId("adminTabs"); if(!nav) return;
 const items=[["student_registrations","🗂️","Verifikasi Pendaftaran"],["tutor_tasks","📂","Tugas Tentor"],["progress_reports","📘","Perkembangan Murid"],["tutor_payroll","💰","Gaji Tentor"],["accounts","🔐","Akun & Login"]];
 items.forEach(([view,icon,label])=>{if(!nav.querySelector("[data-view='"+view+"']"))nav.insertAdjacentHTML("beforeend","<button data-view='"+view+"'><span class='nav-icon'>"+icon+"</span><span>"+label+"</span></button>");});
}
async function renderAdminStudentRegistrations(){
 const root=byId("adminContent");
 root.innerHTML="<h2>Verifikasi Pendaftaran Murid</h2><p class='portal-muted'>Periksa dan koreksi data sebelum menyetujui pengajuan. Murid baru masuk ke database aktif setelah Admin menyetujuinya.</p><div id='bfStudentRegistrationList'>Memuat pengajuan...</div>";
 const {data,error}=await db.from("student_registration_requests").select("id,full_name,gender,education_level,school_name,guardian_name,guardian_phone,address,selected_subjects,package_sessions,source,status,admin_note,created_at,submitted_by_tutor_id,tutors(full_name)").eq("status","pending").order("created_at",{ascending:true}).limit(200);
 const list=byId("bfStudentRegistrationList");
 if(error){list.textContent="Gagal memuat pengajuan: "+safe(error.message);return;}
 if(!data?.length){list.innerHTML="<p class='portal-muted'>Tidak ada pengajuan yang menunggu verifikasi.</p>";return;}
 list.innerHTML=data.map(r=>"<article class='bf-feature-card' data-student-request='"+r.id+"'><strong>"+safe(r.full_name)+"</strong><div class='portal-muted'>Sumber: "+(r.source==="tutor"?"Tentor · "+safe(r.tutors?.full_name||"-"):"Pendaftaran online orang tua")+" · "+safe(r.created_at?.slice(0,16).replace("T"," "))+"</div><div><strong>Mata pelajaran:</strong> "+safe((r.selected_subjects||[]).join(", ")||"-")+"</div><div><strong>Paket pertemuan:</strong> "+safe(r.package_sessions?r.package_sessions+" pertemuan":"-")+"</div><form class='admin-form' data-request-edit=''><label>Nama murid<input name='full_name' maxlength='150' required value='"+safe(r.full_name)+"'></label><label>Jenis kelamin<select name='gender'><option value=''>Belum diisi</option><option value='Perempuan' "+(r.gender==="Perempuan"?"selected":"")+">Perempuan</option><option value='Laki-laki' "+(String(r.gender||"").toLowerCase().startsWith("laki")?"selected":"")+">Laki-Laki</option></select></label><label>Jenjang pendidikan<input name='education_level' value='"+safe(r.education_level||"")+"'></label><label>Sekolah<input name='school_name' value='"+safe(r.school_name||"")+"'></label><label>Nama orang tua/wali<input name='guardian_name' value='"+safe(r.guardian_name||"")+"'></label><label>Nomor WhatsApp wali<input name='guardian_phone' value='"+safe(r.guardian_phone||"")+"'></label><label>Alamat<textarea name='address' rows='2'>"+safe(r.address||"")+"</textarea></label><label>Catatan Admin<textarea name='admin_note' rows='2'>"+safe(r.admin_note||"")+"</textarea></label><button class='small-btn' type='submit'>Simpan Koreksi</button><span class='portal-muted' data-request-message></span></form><div class='portal-actions'><button class='portal-btn' type='button' data-request-approve='"+r.id+"'>Setujui & Aktifkan Murid</button><button class='small-btn danger' type='button' data-request-reject='"+r.id+"'>Tolak Pengajuan</button></div></article>").join("");
 list.querySelectorAll("[data-request-edit]").forEach(form=>form.addEventListener("submit",async e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(form).entries()),id=form.dataset.requestEdit;
  const {admin_note,...studentFields}=values;
  const {error}=await db.from("student_registration_requests").update({...studentFields,admin_note:admin_note||null}).eq("id",id).eq("status","pending");
  const msg=form.querySelector("[data-request-message]");msg.textContent=error?"Gagal menyimpan: "+error.message:"Koreksi tersimpan.";
 }));
 list.querySelectorAll("[data-request-approve]").forEach(button=>button.onclick=async()=>{
  const card=button.closest("[data-student-request]"),form=card.querySelector("[data-request-edit]"),values=Object.fromEntries(new FormData(form).entries()),{admin_note,...studentFields}=values;
  if(!confirm("Simpan koreksi, setujui pengajuan, dan aktifkan murid di database?"))return;
  button.disabled=true;
  const saved=await db.from("student_registration_requests").update({...studentFields,admin_note:admin_note||null}).eq("id",button.dataset.requestApprove).eq("status","pending");
  if(saved.error){alert("Gagal menyimpan koreksi: "+saved.error.message);button.disabled=false;return;}
  const {error}=await db.rpc("bimbelfun_admin_review_student_registration",{p_request_id:button.dataset.requestApprove,p_approve:true,p_admin_note:admin_note||null});
  if(error){alert("Gagal menyetujui: "+error.message);button.disabled=false;return;}
  alert("Pengajuan disetujui. Murid sudah aktif.");await renderAdminStudentRegistrations();
 });
 list.querySelectorAll("[data-request-reject]").forEach(button=>button.onclick=async()=>{
  const card=button.closest("[data-student-request]"),note=card.querySelector("[name='admin_note']").value;
  if(!confirm("Tolak pengajuan murid ini?"))return;
  button.disabled=true;const {error}=await db.rpc("bimbelfun_admin_review_student_registration",{p_request_id:button.dataset.requestReject,p_approve:false,p_admin_note:note||null});
  if(error){alert("Gagal menolak: "+error.message);button.disabled=false;return;}
  await renderAdminStudentRegistrations();
 });
}
async function getPendingBankRequests(){
 const {data,error}=await db.from("tutor_bank_access_requests").select("id,question_id,requester_tutor_id,requested_at").eq("status","pending").order("requested_at",{ascending:true}).limit(100);
 if(error) return {data:[],error};
 const rows=data||[];
 const qids=[...new Set(rows.map(x=>x.question_id))], tids=[...new Set(rows.map(x=>x.requester_tutor_id))];
 const [q,t]=await Promise.all([
  qids.length?db.from("tutor_bank_questions").select("id,title,owner_tutor_id").in("id",qids):Promise.resolve({data:[]}),
  tids.length?db.from("tutors").select("id,full_name").in("id",tids):Promise.resolve({data:[]})
 ]);
 const owners=[...new Set((q.data||[]).map(x=>x.owner_tutor_id))];
 const o=owners.length?await db.from("tutors").select("id,full_name").in("id",owners):{data:[]};
 const qm=new Map((q.data||[]).map(x=>[x.id,x]));
 const tm=new Map([...(t.data||[]),...(o.data||[])].map(x=>[x.id,x.full_name]));
 return {data:rows.map(r=>({...r,question:qm.get(r.question_id),requester:tm.get(r.requester_tutor_id)||"Tentor",owner:tm.get(qm.get(r.question_id)?.owner_tutor_id)||"Tentor"})),error:null};
}
let studentRegistrationPollTimer=null;
let studentRegistrationPopupBusy=false;
const studentRegistrationNotifiedMemory=new Set();
function getStudentRegistrationNotified(){
 try{
  const saved=JSON.parse(localStorage.getItem("bfStudentRegistrationNotified")||"[]");
  return new Set(Array.isArray(saved)?saved.map(String):[]);
 }catch{return new Set(studentRegistrationNotifiedMemory);}
}
function saveStudentRegistrationNotified(ids){
 ids.forEach(id=>studentRegistrationNotifiedMemory.add(String(id)));
 try{
  const merged=new Set([...getStudentRegistrationNotified(),...ids.map(String)]);
  localStorage.setItem("bfStudentRegistrationNotified",JSON.stringify([...merged].slice(-500)));
 }catch{}
}
async function maybeShowStudentRegistrationPopup(){
 if(studentRegistrationPopupBusy||!currentUser||selectedLoginRole!=="admin"||document.hidden)return;
 const {data,error}=await db.from("student_registration_requests")
  .select("id,full_name,guardian_name,guardian_phone,created_at")
  .eq("source","public").eq("status","pending")
  .order("created_at",{ascending:false}).limit(30);
 if(error||!data?.length)return;
 const notified=getStudentRegistrationNotified();
 const fresh=data.filter(row=>!notified.has(String(row.id)));
 if(!fresh.length||document.getElementById("bfStudentRegistrationDialog"))return;
 studentRegistrationPopupBusy=true;
 saveStudentRegistrationNotified(fresh.map(row=>row.id));
 const rows=fresh.map(row=>"<article class='bf-request-row'><strong>"+safe(row.full_name)+"</strong><div>Orang tua/wali: "+safe(row.guardian_name||"-")+"</div><div>WhatsApp: "+safe(row.guardian_phone||"-")+"</div><div class='portal-muted'>Dikirim: "+safe(row.created_at?new Date(row.created_at).toLocaleString("id-ID"):"-")+"</div></article>").join("");
 document.body.insertAdjacentHTML("beforeend","<div id='bfStudentRegistrationDialog' class='bf-modal-backdrop'><section class='bf-modal' role='dialog' aria-modal='true' aria-labelledby='bfStudentRegistrationTitle'><div class='portal-head'><div><h2 id='bfStudentRegistrationTitle'>Pendaftaran Murid Baru</h2><p class='portal-muted'>Ada "+fresh.length+" pendaftaran online baru yang menunggu verifikasi Admin.</p></div><button type='button' id='bfCloseStudentRegistration' class='small-btn'>Tutup</button></div>"+rows+"<div class='portal-actions'><button type='button' id='bfOpenStudentRegistration' class='portal-btn'>Buka Verifikasi Pendaftaran</button></div></section></div>");
 const close=()=>{byId("bfStudentRegistrationDialog")?.remove();studentRegistrationPopupBusy=false;};
 byId("bfCloseStudentRegistration").onclick=close;
 byId("bfOpenStudentRegistration").onclick=()=>{
  close();
  const tab=document.querySelector("#adminTabs [data-view='student_registrations']");
  if(tab)tab.click();
  else{currentView="student_registrations";renderAdmin();}
 };
}
function startStudentRegistrationPolling(){
 if(studentRegistrationPollTimer||!currentUser||selectedLoginRole!=="admin")return;
 maybeShowStudentRegistrationPopup();
 studentRegistrationPollTimer=window.setInterval(()=>{
  if(!document.hidden)maybeShowStudentRegistrationPopup();
 },30000);
}
async function maybeShowBankRequestPopup(){
 if(popupBusy || !currentUser) return;
 const result=await getPendingBankRequests(); if(result.error || !result.data.length) return;
 const root=byId("adminContent"); if(!root) return;
 const count=result.data.length;
 if(!root.querySelector("#bfBankRequestBanner")){
  root.insertAdjacentHTML("afterbegin","<div id='bfBankRequestBanner' class='bf-notice'><strong>"+count+" permintaan akses Bank Soal menunggu pemeriksaan.</strong> <button id='bfOpenBankRequests' class='small-btn'>Periksa permintaan</button></div>");
  byId("bfOpenBankRequests").onclick=()=>showBankRequestDialog(result.data);
 }
 if(!document.getElementById("bfBankRequestDialog")) showBankRequestDialog(result.data);
}
function showBankRequestDialog(rows){
 if(!rows.length || document.getElementById("bfBankRequestDialog")) return;
 popupBusy=true;
 const html=rows.map(r=>"<article class='bf-request-row'><strong>"+safe(r.requester)+" meminta akses</strong><div>Soal: "+safe(r.question?.title||"Soal")+"</div><div class='portal-muted'>Pemilik: "+safe(r.owner)+" · "+safe(r.requested_at?.slice(0,16).replace("T"," "))+"</div><label>Catatan Admin (opsional)<input id='bf-note-"+r.id+"' type='text' placeholder='Alasan atau catatan'></label><div class='portal-actions'><button class='portal-btn' data-approve='"+r.id+"'>Setujui</button><button class='small-btn danger' data-reject='"+r.id+"'>Tolak</button></div></article>").join("");
 document.body.insertAdjacentHTML("beforeend","<div id='bfBankRequestDialog' class='bf-modal-backdrop'><section class='bf-modal'><div class='portal-head'><div><h2>Permintaan Akses Bank Soal</h2><p class='portal-muted'>Admin menentukan Tentor yang boleh melihat soal milik Tentor lain.</p></div><button id='bfCloseBankRequests' class='small-btn'>Tutup</button></div>"+html+"</section></div>");
 byId("bfCloseBankRequests").onclick=()=>{byId("bfBankRequestDialog")?.remove();popupBusy=false;};
 document.querySelectorAll("[data-approve],[data-reject]").forEach(b=>b.onclick=async()=>{
  const id=b.dataset.approve||b.dataset.reject, approve=!!b.dataset.approve;
  b.disabled=true;
  const note=byId("bf-note-"+id)?.value||null;
  const {error}=await db.rpc("bimbelfun_admin_review_bank_access_request",{p_request_id:id,p_approve:approve,p_admin_note:note});
  if(error){alert("Gagal memproses permintaan: "+error.message);b.disabled=false;return;}
  byId("bfBankRequestDialog")?.remove();popupBusy=false;await renderAdmin();
 });
}
async function renderAdminAccounts(){
 const root=byId("adminContent");
 root.innerHTML="<h2>Akun & Login Tentor</h2><p class='portal-muted'>Lihat username dan email login Tentor. Kata sandi asli tidak dapat ditampilkan; gunakan tautan reset jika Tentor lupa kata sandi.</p><div id='bfAccountList'>Memuat akun...</div><div id='bfAccountResetResult' class='bf-feature-card portal-hidden' aria-live='polite'></div>";
 const list=byId("bfAccountList");
 const {data,error}=await db.functions.invoke("admin-user-management",{body:{action:"list"}});
 if(error||data?.error){list.innerHTML="<p class='portal-error'>Gagal memuat akun: "+safe(data?.error||error?.message||"Layanan belum tersedia.")+"</p>";return;}
 const users=data?.users||[];
 if(!users.length){list.innerHTML="<p class='portal-muted'>Belum ada akun Tentor.</p>";return;}
 list.innerHTML=users.map(u=>"<article class='bf-feature-card' data-account-user='"+safe(u.user_id)+"'><strong>"+safe(u.full_name||"Tentor")+"</strong><div>Username: <b>"+safe(u.username||"-")+"</b></div><div>Email: "+safe(u.email||"-")+"</div><div>Status: "+(u.email_confirmed_at?"Email terverifikasi":"Menunggu verifikasi")+"</div><div class='portal-muted'>Login terakhir: "+safe(u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString("id-ID"):"Belum pernah login")+"</div><div class='portal-actions'><button type='button' class='small-btn' data-reset-account='"+safe(u.user_id)+"'>Buat tautan reset kata sandi</button></div></article>").join("");
 list.querySelectorAll("[data-reset-account]").forEach(button=>button.onclick=async()=>{
  const user=users.find(x=>x.user_id===button.dataset.resetAccount);
  if(!user||!confirm("Buat tautan reset kata sandi untuk "+(user.full_name||user.email)+"?"))return;
  button.disabled=true;button.textContent="Membuat tautan...";
  const result=await db.functions.invoke("admin-user-management",{body:{action:"reset_password",user_id:user.user_id}});
  button.disabled=false;button.textContent="Buat tautan reset kata sandi";
  const output=byId("bfAccountResetResult");output.classList.remove("portal-hidden");
  if(result.error||result.data?.error){output.innerHTML="<strong>Gagal membuat tautan reset</strong><p>"+safe(result.data?.error||result.error?.message||"Terjadi kesalahan.")+"</p>";return;}
  const temporaryPassword=String(result.data?.temporary_password||"");
  if(!temporaryPassword){output.innerHTML="<strong>Kata sandi sementara tidak tersedia.</strong>";return;}
  output.innerHTML="<strong>Kata sandi sementara untuk "+safe(user.full_name||user.email)+"</strong><p>Kirim kata sandi ini secara pribadi kepada Tentor. Kata sandi ini menggantikan kata sandi lama dan hanya ditampilkan pada proses reset ini.</p><input id='bfAccountTemporaryPassword' type='text' readonly value='"+safe(temporaryPassword)+"' autocomplete='off'><button type='button' class='small-btn' id='bfCopyAccountTemporaryPassword'>Salin kata sandi</button>";
  byId("bfCopyAccountTemporaryPassword").onclick=async()=>{try{await navigator.clipboard.writeText(temporaryPassword);byId("bfCopyAccountTemporaryPassword").textContent="Tersalin";}catch{byId("bfAccountTemporaryPassword").focus();byId("bfAccountTemporaryPassword").select();}};
  output.scrollIntoView({behavior:"smooth",block:"nearest"});
 });
}
let adminTutorTaskSection="documentation";
async function renderAdminTutorTasks(){
 await (adminTutorTaskSection==="documentation"?renderAdminDocumentation():renderAdminVideoTasks());
 const root=byId("adminContent");
 const bar=document.createElement("div");
 bar.className="portal-actions";
 bar.innerHTML="<button type='button' class='small-btn "+(adminTutorTaskSection==="documentation"?"active":"")+"' data-admin-task-section='documentation'>Dokumentasi Kegiatan</button><button type='button' class='small-btn "+(adminTutorTaskSection==="content"?"active":"")+"' data-admin-task-section='content'>Tugas Konten</button><a class='small-btn' href='https://drive.google.com/drive/folders/1T-BR2H2CCJ5lf4D-qNQ27ihjuA1ylh4Q' target='_blank' rel='noopener'>Buka Arsip Google Drive</a>";
 root.insertBefore(bar,root.firstChild);
 bar.querySelectorAll("[data-admin-task-section]").forEach(button=>button.onclick=async()=>{
  adminTutorTaskSection=button.dataset.adminTaskSection;
  await renderAdminTutorTasks();
 });
}
async function renderAdminVideoTasks(){
 const root=byId("adminContent");
 root.innerHTML="<h2>Tugas Konten Video</h2><p class='portal-muted'>Buat tugas individu atau kelompok. Tugas kelompok harus berisi tepat 7 Tentor dan cukup mengumpulkan satu video.</p><div id='bfTaskFormWrap'></div><div id='bfTaskList'></div><h3>Pengumpulan dan Penilaian</h3><div id='bfSubmissionList'>Memuat...</div>";
 const {data:tutors,error}=await db.from("tutors").select("id,full_name").order("full_name");
 if(error){byId("bfTaskFormWrap").textContent=error.message;return;}
 const tutorNameMap=new Map((tutors||[]).map(t=>[t.id,t.full_name]));
 const options=(tutors||[]).map(t=>"<label class='bf-tutor-choice'><input type='checkbox' name='tutor_ids' value='"+t.id+"'> "+safe(t.full_name)+"</label>").join("");
 byId("bfTaskFormWrap").innerHTML="<form id='bfTaskForm' class='admin-form'><h3>Buat Tugas Baru</h3><label>Judul tugas<input name='title' required></label><label>Instruksi<textarea name='instructions' rows='3' required></textarea></label><label>Batas waktu<input name='due_at' type='datetime-local'></label><label>Jenis tugas<select name='assignment_type' id='bfTaskType'><option value='individual'>Individu</option><option value='group'>Kelompok (7 Tentor)</option></select></label><label id='bfGroupNameWrap' class='portal-hidden'>Nama kelompok<input name='group_name' placeholder='Contoh: Kelompok A'></label><fieldset class='bf-tutor-choices'><legend>Pilih Tentor</legend><div id='bfTaskTutors'>"+options+"</div><small class='portal-muted'>Pilih satu atau beberapa Tentor. Untuk kelompok, pilih tepat 7 orang.</small></fieldset><div class='portal-actions'><button class='portal-btn' type='submit'>Buat Tugas</button></div><p id='bfTaskMessage' class='portal-muted'></p></form>";
 byId("bfTaskType").onchange=()=>byId("bfGroupNameWrap").classList.toggle("portal-hidden",byId("bfTaskType").value!=="group");
 byId("bfTaskForm").onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget),ids=fd.getAll("tutor_ids");
  if(!ids.length){byId("bfTaskMessage").textContent="Pilih Tentor terlebih dahulu.";return;}
  if(fd.get("assignment_type")==="group"&&ids.length!==7){byId("bfTaskMessage").textContent="Tugas kelompok harus terdiri dari tepat 7 Tentor.";return;}
  const due=fd.get("due_at")?new Date(fd.get("due_at")).toISOString():null;
  const {data,error}=await db.rpc("bimbelfun_admin_create_video_task",{p_title:fd.get("title"),p_instructions:fd.get("instructions"),p_due_at:due,p_assignment_type:fd.get("assignment_type"),p_tutor_ids:ids,p_group_name:fd.get("group_name")||null});
  if(error){byId("bfTaskMessage").textContent="Gagal membuat tugas: "+error.message;return;}
  byId("bfTaskMessage").textContent="Tugas berhasil dibuat.";e.currentTarget.reset();byId("bfGroupNameWrap").classList.add("portal-hidden");await renderAdminVideoTasks();
 };
 const {data:tasks,error:taskError}=await db.from("tutor_video_tasks").select("id,title,instructions,due_at,assignment_type,created_at,tutor_video_task_targets(id,target_type,tutor_id,group_id,tutor_groups(group_name))").order("created_at",{ascending:false}).limit(100);
 byId("bfTaskList").innerHTML=taskError?"Gagal memuat tugas: "+safe(taskError.message):(tasks||[]).map(t=>{
  const targets=t.tutor_video_task_targets||[];
  const who=targets.map(x=>x.target_type==="group"?(x.tutor_groups?.group_name||"Kelompok"):(tutorNameMap.get(x.tutor_id)||"Tentor")).join(", ");
  return "<article class='bf-feature-card'><strong>"+safe(t.title)+"</strong><div>"+safe(t.assignment_type==="group"?"Kelompok":"Individu")+" · "+safe(who)+"</div><div class='portal-muted'>Batas waktu: "+safe(t.due_at?new Date(t.due_at).toLocaleString("id-ID"):"Tidak ditentukan")+"</div><p>"+safe(t.instructions)+"</p></article>";
 }).join("")||"<p class='portal-muted'>Belum ada tugas video.</p>";
 const {data:subs,error:subError}=await db.from("tutor_video_submissions").select("id,drive_url,submitted_at,status,score,admin_comment,tutor_video_task_targets(task_id,tutor_id,group_id,tutor_groups(group_name),tutors(full_name),tutor_video_tasks(title))").order("submitted_at",{ascending:false}).limit(200);
 byId("bfSubmissionList").innerHTML=subError?"Gagal memuat pengumpulan: "+safe(subError.message):(subs||[]).map(s=>{
  const target=s.tutor_video_task_targets||{}, name=target.tutors?.full_name||target.tutor_groups?.group_name||"Kelompok";
  return "<article class='bf-feature-card' data-submission='"+s.id+"'><strong>"+safe(target.tutor_video_tasks?.title||"Tugas Video")+"</strong><div>Tentor/Kelompok: "+safe(name)+" · "+safe(s.submitted_at?.slice(0,16).replace("T"," "))+"</div><a href='"+safe(s.drive_url)+"' target='_blank' rel='noopener'>Buka video Google Drive</a><div class='admin-form'><label>Status<select data-status><option value='submitted' "+(s.status==="submitted"?"selected":"")+">Sudah dikumpulkan</option><option value='revision' "+(s.status==="revision"?"selected":"")+">Perlu revisi</option><option value='approved' "+(s.status==="approved"?"selected":"")+">Disetujui</option></select></label><label>Nilai 0–100<input data-score type='number' min='0' max='100' value='"+(s.score??"")+"'></label><label>Komentar Admin<textarea data-comment rows='2'>"+safe(s.admin_comment||"")+"</textarea></label><button class='small-btn' data-save-review>Simpan penilaian</button></div></article>";
 }).join("")||"<p class='portal-muted'>Belum ada video yang dikumpulkan.</p>";
 byId("bfSubmissionList").querySelectorAll("[data-save-review]").forEach(b=>b.onclick=async()=>{
  const card=b.closest("[data-submission]"),id=card.dataset.submission;
  const payload={status:card.querySelector("[data-status]").value,score:card.querySelector("[data-score]").value===""?null:Number(card.querySelector("[data-score]").value),admin_comment:card.querySelector("[data-comment]").value||null};
  if(payload.score!==null&&(payload.score<0||payload.score>100)){alert("Nilai harus 0 sampai 100.");return;}
  const {error}=await db.from("tutor_video_submissions").update(payload).eq("id",id);
  if(error)alert("Gagal menyimpan penilaian: "+error.message);else alert("Penilaian berhasil disimpan.");
 });
}
async function renderAdminProgressReports(){
 const root=byId("adminContent");
 root.innerHTML="<h2>Catatan Perkembangan Murid</h2><p class='portal-muted'>Laporan yang dibuat Tentor. Admin dapat memeriksa, mencetak PDF, dan membagikan ringkasan kepada orang tua.</p><div id='bfProgressAdminList'>Memuat...</div>";
 const {data,error}=await db.from("student_progress_reports").select("id,report_date,period_start,period_end,material,strengths,improvements,notes,shared_to_parent,students(full_name,guardian_phone),tutors(full_name)").order("report_date",{ascending:false}).limit(500);
 const sortedReports=(data||[]).slice().sort((a,b)=>String(a.tutors?.full_name||"").localeCompare(String(b.tutors?.full_name||""),"id")||String(a.students?.full_name||"").localeCompare(String(b.students?.full_name||""),"id")||String(b.report_date||"").localeCompare(String(a.report_date||"")));
 byId("bfProgressAdminList").innerHTML=error?"Gagal memuat laporan: "+safe(error.message):(sortedReports).map(r=>"<article class='bf-feature-card' data-report='"+r.id+"'><strong>"+safe(r.students?.full_name||"Murid")+" · "+safe(r.tutors?.full_name||"Tentor")+"</strong><div class='portal-muted'>Tanggal: "+safe(r.report_date)+" · Periode: "+safe(r.period_start||"-")+" s.d. "+safe(r.period_end||"-")+"</div><p><b>Materi:</b> "+safe(r.material)+"</p><p><b>Kelebihan:</b> "+safe(r.strengths||"-")+"</p><p><b>Perlu ditingkatkan:</b> "+safe(r.improvements||"-")+"</p><p>"+safe(r.notes||"")+"</p><div class='portal-actions'><button class='small-btn' data-print-report>Cetak / PDF</button><button class='small-btn' data-share-report>"+(r.shared_to_parent?"Bagikan lagi":"Bagikan ke orang tua")+"</button><button class='small-btn danger' data-delete-report>Hapus</button></div></article>").join("")||"<p class='portal-muted'>Belum ada catatan perkembangan.</p>";
 byId("bfProgressAdminList").querySelectorAll("[data-report]").forEach(card=>{
  const r=data.find(x=>x.id===card.dataset.report);
  card.querySelector("[data-print-report]").onclick=()=>printProgressReport(r);
  card.querySelector("[data-share-report]").onclick=async()=>{
   const phone=normalizeWhatsAppPhone(r.students?.guardian_phone||"");
   if(!phone){alert("Nomor WhatsApp orang tua belum diisi pada data murid.");return;}
   await db.from("student_progress_reports").update({shared_to_parent:true,shared_at:new Date().toISOString()}).eq("id",r.id);
   const msg="Laporan perkembangan Bimbel Fun untuk "+(r.students?.full_name||"murid")+". Periode "+(r.period_start||"-")+" sampai "+(r.period_end||"-")+". Materi: "+r.material+". Kelebihan: "+(r.strengths||"-")+". Perlu ditingkatkan: "+(r.improvements||"-")+".";
   window.open("https://wa.me/"+phone+"?text="+encodeURIComponent(msg),"_blank");
   await renderAdminProgressReports();
  };
  card.querySelector("[data-delete-report]").onclick=async()=>{if(!confirm("Hapus catatan perkembangan ini?"))return;const {error}=await db.from("student_progress_reports").delete().eq("id",r.id);if(error)alert(error.message);else await renderAdminProgressReports();};
 });
}
function printProgressReport(r){
 const body="<h2>Laporan Perkembangan Murid</h2><table><tr><th>Nama Murid</th><td>"+safe(r.students?.full_name||"-")+"</td></tr><tr><th>Tentor</th><td>"+safe(r.tutors?.full_name||"-")+"</td></tr><tr><th>Tanggal</th><td>"+safe(r.report_date)+"</td></tr><tr><th>Periode</th><td>"+safe(r.period_start||"-")+" s.d. "+safe(r.period_end||"-")+"</td></tr><tr><th>Materi</th><td>"+safe(r.material)+"</td></tr><tr><th>Kelebihan</th><td>"+safe(r.strengths||"-")+"</td></tr><tr><th>Perlu ditingkatkan</th><td>"+safe(r.improvements||"-")+"</td></tr><tr><th>Catatan</th><td>"+safe(r.notes||"-")+"</td></tr></table><p class='muted'>Bimbel Fun · Make Learning Fun</p>";
 printWindow("Laporan Perkembangan Murid",body);
}
async function renderAdminAttendance(){
 const root=byId("adminContent"),defaultMonth=monthNow();
 root.innerHTML="<h2>Rekap Presensi Tentor</h2><div class='bf-filter'><label>Bulan rekap<input id='bfAttendanceMonth' type='month' value='"+defaultMonth+"'></label><button id='bfReloadAttendance' class='small-btn'>Muat ulang</button></div><p class='portal-muted'>Rekap ditampilkan per Tentor. Tutup rekap setelah pemeriksaan selesai; data tetap tersimpan sebagai arsip.</p><div id='bfAttendanceSummary'>Memuat...</div><h3>Rincian Presensi</h3><div id='bfAttendanceDetails'>Memuat...</div>";
 async function load(){
  const m=byId("bfAttendanceMonth").value||defaultMonth,start=monthStart(m),end=monthEnd(m);
  const [tr,ar,cl]=await Promise.all([
   db.from("tutors").select("id,full_name").order("full_name"),
   db.from("attendance_records").select("id,tutor_id,schedule_id,attendance_date,check_in,check_out,status,subject,student_name_snapshot,class_name_snapshot,duration_minutes_snapshot,group_student_count,students(full_name),schedules(duration_minutes)").gte("attendance_date",start).lte("attendance_date",end).order("attendance_date",{ascending:false}).limit(3000),
   db.from("attendance_monthly_closures").select("tutor_id,period_start,closed_at").eq("period_start",start)
  ]);
  if(tr.error||ar.error||cl.error){byId("bfAttendanceSummary").textContent=(tr.error||ar.error||cl.error).message;return;}
  const closed=new Set((cl.data||[]).map(x=>x.tutor_id));
  const byTutor=new Map((tr.data||[]).map(t=>[t.id,[]]));
  (ar.data||[]).forEach(a=>{if(!byTutor.has(a.tutor_id))byTutor.set(a.tutor_id,[]);byTutor.get(a.tutor_id).push(a);});
  byId("bfAttendanceSummary").innerHTML="<div style='overflow:auto'><table class='portal-table'><thead><tr><th>Tentor</th><th>Jumlah Pertemuan</th><th>Status Rekap</th><th>Aksi</th></tr></thead><tbody>"+[...byTutor.entries()].map(([id,rows])=>{
   const sessions=new Set(rows.map(r=>r.attendance_date+"|"+(r.schedule_id||r.id))).size, isClosed=closed.has(id);
   return "<tr><td>"+safe((tr.data||[]).find(t=>t.id===id)?.full_name||"-")+"</td><td>"+sessions+"</td><td>"+(isClosed?"Diarsipkan":"Belum ditutup")+"</td><td>"+(isClosed?"<button class='small-btn' data-reopen='"+id+"'>Buka kembali</button>":"<button class='small-btn' data-close='"+id+"'>Tutup Rekap Bulan Ini</button>")+"</td></tr>";
  }).join("")+"</tbody></table></div>";
  const tutorNameById=new Map((tr.data||[]).map(t=>[t.id,t.full_name]));
  const attendanceRowsSorted=(ar.data||[]).slice().sort((a,b)=>String(tutorNameById.get(a.tutor_id)||"").localeCompare(String(tutorNameById.get(b.tutor_id)||""),"id")||String(a.student_name_snapshot||a.students?.full_name||"").localeCompare(String(b.student_name_snapshot||b.students?.full_name||""),"id")||String(a.attendance_date).localeCompare(String(b.attendance_date)));
  byId("bfAttendanceDetails").innerHTML=attendanceRowsSorted.length?"<div style='overflow:auto'><table class='portal-table'><thead><tr><th>Tanggal</th><th>Tentor</th><th>Murid</th><th>Kelas</th><th>Mapel</th><th>Masuk</th><th>Pulang</th><th>Kelompok</th><th>Aksi</th></tr></thead><tbody>"+attendanceRowsSorted.map(r=>{
   const isClosed=closed.has(r.tutor_id);
   return "<tr><td>"+safe(r.attendance_date)+"</td><td>"+safe((tr.data||[]).find(t=>t.id===r.tutor_id)?.full_name||"-")+"</td><td>"+safe(r.student_name_snapshot||r.students?.full_name||"-")+"</td><td>"+safe(r.class_name_snapshot||"-")+"</td><td>"+safe(r.subject||"-")+"</td><td>"+safe(r.check_in?new Date(r.check_in).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}):"-")+"</td><td>"+safe(r.check_out?new Date(r.check_out).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}):"-")+"</td><td>"+safe(r.group_student_count||"-")+"</td><td><button class='small-btn danger' data-att-delete='"+r.id+"' "+(isClosed?"disabled":"")+">Hapus</button></td></tr>";
  }).join("")+"</tbody></table></div>":"<p class='portal-muted'>Belum ada presensi pada periode ini.</p>";
  byId("bfAttendanceSummary").querySelectorAll("[data-close]").forEach(b=>b.onclick=async()=>{const {error}=await db.rpc("bimbelfun_admin_close_attendance_month",{p_tutor_id:b.dataset.close,p_period_start:start});if(error)alert("Gagal menutup rekap: "+error.message);else await load();});
  byId("bfAttendanceSummary").querySelectorAll("[data-reopen]").forEach(b=>b.onclick=async()=>{if(!confirm("Buka kembali arsip presensi Tentor ini?"))return;const {error}=await db.rpc("bimbelfun_admin_reopen_attendance_month",{p_tutor_id:b.dataset.reopen,p_period_start:start});if(error)alert(error.message);else await load();});
  byId("bfAttendanceDetails").querySelectorAll("[data-att-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Hapus catatan presensi ini? Data kelas dan murid tidak akan dihapus."))return;const {error}=await db.from("attendance_records").delete().eq("id",b.dataset.attDelete);if(error)alert("Gagal menghapus presensi: "+error.message);else await load();});
 }
 byId("bfAttendanceMonth").onchange=load;byId("bfReloadAttendance").onclick=load;await load();
}
async function renderAdminPayroll(){
 const root=byId("adminContent"),m=monthNow();
 root.innerHTML="<h2>Invoice Gaji Tentor</h2><p class='portal-muted'>Gaji dihitung dari jumlah sesi presensi selesai × tarif per sesi, lalu Admin dapat menambah atau mengurangi penyesuaian.</p><div class='bf-filter'><label>Bulan penggajian<input id='bfPayrollMonth' type='month' value='"+m+"'></label><button id='bfPayrollReload' class='small-btn'>Muat ulang</button></div><div id='bfPayrollRows'>Memuat...</div>";
 async function load(){
  const month=byId("bfPayrollMonth").value||m,start=monthStart(month),end=monthEnd(month);
  const [t,p,c,a]=await Promise.all([
   db.from("tutors").select("id,full_name").order("full_name"),
   db.from("tutor_payrolls").select("*").eq("period_start",start),
   db.from("attendance_monthly_closures").select("tutor_id").eq("period_start",start),
   db.from("attendance_records").select("tutor_id,attendance_date,schedule_id,id,check_in,check_out").gte("attendance_date",start).lte("attendance_date",end).not("check_in","is",null).not("check_out","is",null).limit(3000)
  ]);
  if(t.error||p.error||c.error||a.error){byId("bfPayrollRows").textContent=(t.error||p.error||c.error||a.error).message;return;}
  const payrolls=new Map((p.data||[]).map(x=>[x.tutor_id,x])),closed=new Set((c.data||[]).map(x=>x.tutor_id)),counts=new Map();
  (a.data||[]).forEach(x=>{if(!counts.has(x.tutor_id))counts.set(x.tutor_id,new Set());counts.get(x.tutor_id).add(x.attendance_date+"|"+(x.schedule_id||x.id));});
  byId("bfPayrollRows").innerHTML="<div style='overflow:auto'><table class='portal-table'><thead><tr><th>Tentor</th><th>Sesi</th><th>Tarif / sesi</th><th>Penyesuaian (+/-)</th><th>Catatan</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead><tbody>"+(t.data||[]).map(x=>{
   const p=payrolls.get(x.id),n=counts.get(x.id)?.size||0,base=n*Number(p?.rate_per_session||0),adj=Number(p?.adjustment_amount||0);
   return "<tr data-payroll-tutor='"+x.id+"'><td>"+safe(x.full_name)+"</td><td>"+(p?.session_count??n)+"</td><td><input data-rate type='number' min='0' value='"+(p?.rate_per_session??"")+"' placeholder='Tarif Rp' "+(p?.status==="paid"?"disabled":"")+"></td><td><input data-adjust type='number' value='"+(p?.adjustment_amount??0)+"' "+(p?.status==="paid"?"disabled":"")+"></td><td><input data-note value='"+safe(p?.adjustment_note||"")+"' placeholder='Catatan' "+(p?.status==="paid"?"disabled":"")+"></td><td>"+money(p?.net_amount??(base+adj))+"</td><td>"+(p?.status==="paid"?"Sudah dibayar":p?"Belum dibayar":closed.has(x.id)?"Belum dibuat":"Rekap belum ditutup")+"</td><td><button class='small-btn' data-generate "+(!closed.has(x.id)||p?.status==="paid"?"disabled":"")+">Hitung / Buat Invoice</button> "+(p?"<button class='small-btn' data-payroll-print>Cetak PDF</button> "+(p.status!=="paid"?"<button class='small-btn' data-mark-paid>Tandai dibayar</button>":""):"")+"</td></tr>";
  }).join("")+"</tbody></table></div>";
  byId("bfPayrollRows").querySelectorAll("[data-payroll-tutor]").forEach(row=>{
   const id=row.dataset.payrollTutor,p=payrolls.get(id);
   row.querySelector("[data-generate]")?.addEventListener("click",async()=>{
    const rate=Number(row.querySelector("[data-rate]").value),adjust=Number(row.querySelector("[data-adjust]").value||0),note=row.querySelector("[data-note]").value||null;
    if(!Number.isFinite(rate)||rate<0){alert("Isi tarif per pertemuan yang valid.");return;}
    const {error}=await db.rpc("bimbelfun_admin_generate_tutor_payroll",{p_tutor_id:id,p_period_start:start,p_rate_per_session:rate,p_adjustment_amount:adjust,p_adjustment_note:note});
    if(error)alert("Gagal membuat invoice gaji: "+error.message);else await load();
   });
   row.querySelector("[data-mark-paid]")?.addEventListener("click",async()=>{if(!confirm("Tandai invoice gaji ini sudah dibayar?"))return;const {error}=await db.from("tutor_payrolls").update({status:"paid",paid_at:new Date().toISOString()}).eq("id",p.id);if(error)alert(error.message);else await load();});
   row.querySelector("[data-payroll-print]")?.addEventListener("click",()=>printPayroll({...p,tutor_name:t.data?.find(tutor=>tutor.id===id)?.full_name||"Tentor"}));
  });
 }
 byId("bfPayrollMonth").onchange=load;byId("bfPayrollReload").onclick=load;await load();
}
function printPayroll(p){
 const body="<h2>Invoice Gaji Tentor</h2><table><tr><th>Nomor Invoice</th><td>"+safe(p.invoice_number||"-")+"</td></tr><tr><th>Tentor</th><td>"+safe(p.tutor_name||"Bimbel Fun")+"</td></tr><tr><th>Periode</th><td>"+safe(p.period_start)+" s.d. "+safe(p.period_end)+"</td></tr><tr><th>Jumlah sesi</th><td>"+p.session_count+"</td></tr><tr><th>Tarif per sesi</th><td>"+money(p.rate_per_session)+"</td></tr><tr><th>Subtotal</th><td>"+money(p.base_amount)+"</td></tr><tr><th>Penyesuaian</th><td>"+money(p.adjustment_amount)+"</td></tr><tr><th>Total gaji</th><td><b>"+money(p.net_amount)+"</b></td></tr><tr><th>Status</th><td>"+safe(p.status)+"</td></tr></table><p class='muted'>Bimbel Fun · Make Learning Fun</p>";
 printWindow("Invoice Gaji Tentor",body);
}
async function renderTutorVideoTasks(){
 const root=byId("bfTutorVideoSection");if(!root)return;
 root.innerHTML="<h2>Tugas Konten Video</h2><p class='portal-muted'>Tugas individu dan kelompok dari Admin. Tugas kelompok hanya membutuhkan satu pengumpulan untuk seluruh anggota. Unggah video langsung; nama file dibuat otomatis.</p><div id='bfTutorTasks'>Memuat...</div>";
 const {data,error}=await db.from("tutor_video_tasks").select("id,title,instructions,due_at,assignment_type,tutor_video_task_targets(id,target_type,tutor_id,group_id,tutor_groups(group_name),tutor_video_submissions(id,drive_url,status,admin_comment,score,submitted_at))").order("created_at",{ascending:false}).limit(100);
 if(error){byId("bfTutorTasks").textContent=error.message;return;}
 const targets=(data||[]).flatMap(t=>(t.tutor_video_task_targets||[]).map(x=>({task:t,target:x,submission:x.tutor_video_submissions?.[0]||null})));
 byId("bfTutorTasks").innerHTML=targets.map(({task,target,submission})=>{
  const group=target.target_type==="group";
  const statusHtml=submission?"<p>Status: <b>"+safe(submission.status)+"</b>"+(submission.score!==null?" · Nilai: "+submission.score:"")+"</p>"+(submission.admin_comment?"<p>Catatan Admin: "+safe(submission.admin_comment)+"</p>":"")+(submission.drive_url?"<a href='"+safe(submission.drive_url)+"' target='_blank' rel='noopener'>Lihat video yang dikumpulkan</a>":""):"<p class='portal-muted'>Belum dikumpulkan.</p>";
  const formHtml=(!submission||submission.status==="revision")?"<form class='bf-submit-video'><label>File video (MP4, MOV, WEBM · maks. 20 MB)<input name='video_file' type='file' accept='video/mp4,video/quicktime,video/webm' required></label><button class='small-btn' type='submit'>"+(submission?"Kirim revisi":"Kumpulkan video")+"</button><p class='portal-muted' role='status'></p></form>":"";
  return "<article class='bf-feature-card' data-target='"+target.id+"'><strong>"+safe(task.title)+"</strong><div class='portal-muted'>"+(group?"Kelompok: "+safe(target.tutor_groups?.group_name||"Kelompok"):"Tugas individu")+" · Tenggat: "+safe(task.due_at?new Date(task.due_at).toLocaleString("id-ID"):"Tidak ditentukan")+"</div><p>"+safe(task.instructions)+"</p>"+statusHtml+formHtml+"</article>";
 }).join("")||"<p class='portal-muted'>Belum ada tugas video untuk Anda.</p>";
 byId("bfTutorTasks").querySelectorAll("[data-target]").forEach(card=>{
  card.querySelector("form")?.addEventListener("submit",async e=>{
   e.preventDefault();const form=e.currentTarget,file=new FormData(form).get("video_file"),status=form.querySelector("[role='status']"),button=form.querySelector("button");
   if(!(file instanceof File)||!file.size){status.textContent="Pilih video terlebih dahulu.";return;}
   if(!["video/mp4","video/quicktime","video/webm"].includes(file.type)||file.size>20*1024*1024){status.textContent="Video harus MP4, MOV, atau WEBM dan maksimal 20 MB.";return;}
   button.disabled=true;status.textContent="Mengunggah video ke Google Drive...";
   try{
    const targetId=card.dataset.target,entry=targets.find(x=>x.target.id===targetId),existing=entry?.submission,group=entry?.target.target_type==="group";
    const who=group?(entry?.target.tutor_groups?.group_name||"Kelompok"):(tutorRecord.full_name||"Tentor");
    const ext=file.type==="video/quicktime"?"mov":file.type==="video/webm"?"webm":"mp4";
    const dateLabel=new Date().toLocaleDateString("id-ID").replace(/\//g,"-");
    const filename=(who+" - "+(group?"Tugas Kelompok":"Tugas Individu")+" - "+dateLabel+"."+ext).replace(/[\\/:*?"<>|]/g,"-");
    const drive=await bimbelFunDriveUpload(file,group?"group_video":"individual_video",filename);
    const payload={target_id:targetId,drive_url:drive.url,submitted_by:currentUser.id,submitted_at:new Date().toISOString(),status:"submitted"};
    const result=existing?await db.from("tutor_video_submissions").update({drive_url:drive.url,submitted_by:currentUser.id,submitted_at:payload.submitted_at,status:"submitted"}).eq("id",existing.id):await db.from("tutor_video_submissions").insert(payload);
    if(result.error){status.textContent="Video tersimpan di Drive, tetapi gagal mencatat pengumpulan: "+result.error.message;button.disabled=false;return;}
    await renderTutorVideoTasks();
   }catch(error){status.textContent="Gagal mengunggah video: "+error.message;button.disabled=false;}
  });
 });
}
async function renderTutorProgressReports(){
 const root=byId("bfTutorProgressSection");if(!root)return;
 const {data:students,error}=await db.from("students").select("id,full_name").order("full_name");
 if(error){root.textContent=error.message;return;}
 root.innerHTML="<h2>Catatan Perkembangan Murid</h2><form id='bfTutorProgressForm' class='admin-form'><label>Murid<select name='student_id' required><option value=''>Pilih murid</option>"+(students||[]).map(s=>"<option value='"+s.id+"'>"+safe(s.full_name)+"</option>").join("")+"</select></label><label>Tanggal laporan<input name='report_date' type='date' value='"+new Date().toISOString().slice(0,10)+"' required></label><div class='form-grid'><label>Periode mulai<input name='period_start' type='date'></label><label>Periode selesai<input name='period_end' type='date'></label></div><label>Materi yang dipelajari<textarea name='material' required rows='3'></textarea></label><label>Kelebihan / perkembangan<textarea name='strengths' rows='2'></textarea></label><label>Hal yang perlu ditingkatkan<textarea name='improvements' rows='2'></textarea></label><label>Catatan tambahan<textarea name='notes' rows='2'></textarea></label><button class='portal-btn' type='submit'>Simpan Catatan</button><p id='bfTutorProgressMessage' class='portal-muted'></p></form><h3>Catatan Saya</h3><div id='bfTutorProgressList'>Memuat...</div>";
 byId("bfTutorProgressForm").onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget);
  const payload={student_id:fd.get("student_id"),tutor_id:tutorRecord.id,report_date:fd.get("report_date"),period_start:fd.get("period_start")||null,period_end:fd.get("period_end")||null,material:fd.get("material"),strengths:fd.get("strengths")||null,improvements:fd.get("improvements")||null,notes:fd.get("notes")||null};
  const {error}=await db.from("student_progress_reports").insert(payload);
  byId("bfTutorProgressMessage").textContent=error?"Gagal menyimpan: "+error.message:"Catatan perkembangan berhasil disimpan.";
  if(!error){e.currentTarget.reset();await load();}
 };
 async function load(){
  const {data,error}=await db.from("student_progress_reports").select("id,report_date,period_start,period_end,material,strengths,improvements,notes,students(full_name)").eq("tutor_id",tutorRecord.id).order("report_date",{ascending:false}).limit(100);
  byId("bfTutorProgressList").innerHTML=error?safe(error.message):(data||[]).map(r=>"<article class='bf-feature-card'><strong>"+safe(r.students?.full_name||"Murid")+"</strong><div class='portal-muted'>"+safe(r.report_date)+" · "+safe(r.period_start||"-")+" s.d. "+safe(r.period_end||"-")+"</div><p><b>Materi:</b> "+safe(r.material)+"</p><p><b>Kelebihan:</b> "+safe(r.strengths||"-")+"</p><p><b>Perlu ditingkatkan:</b> "+safe(r.improvements||"-")+"</p><p>"+safe(r.notes||"")+"</p></article>").join("")||"<p class='portal-muted'>Belum ada catatan.</p>";
 }
 await load();
}

async function bimbelFunDriveUpload(file, folderKey, filename) {
 const sessionResult=await db.auth.getSession(), session=sessionResult.data?.session;
 if(sessionResult.error||!session?.access_token) throw new Error("Sesi login berakhir. Silakan login kembali.");
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(new Error("File tidak dapat dibaca."));reader.readAsDataURL(file);});
 const response=await fetch("https://eoghhxnxugvsxxjotenu.supabase.co/functions/v1/google-drive-upload",{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":"sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe","Content-Type":"application/json"},body:JSON.stringify({folderKey,fileBase64:base64,filename,mimeType:file.type})});
 const result=await response.json().catch(()=>({success:false,error:"Respons server tidak valid."}));
 if(!response.ok||!result.success) throw new Error(result.error||"Unggah ke Google Drive gagal.");
 return result;
}

async function renderTutorDocumentation(){
 const root=byId("bfTutorDocumentationSection");if(!root)return;
 const assigned=await getTutorDirectoryData();
 if(assigned.error){root.textContent=assigned.error;return;}
 root.innerHTML="<h2>Dokumentasi Kegiatan</h2><p class='portal-muted'>Unggah foto kegiatan belajar bersama murid. Foto hanya dapat dilihat oleh Tentor pemilik dan Admin.</p><form id='bfTutorDocumentationForm' class='admin-form'><label>Judul kegiatan<input name='title' maxlength='150' required placeholder='Contoh: Belajar mengenal huruf'></label><label>Murid (opsional untuk kegiatan kelompok)<select name='student_id'><option value=''>Kegiatan kelompok / umum</option>"+(assigned.students||[]).map(s=>"<option value='"+s.id+"'>"+safe(s.full_name)+"</option>").join("")+"</select></label><label>Tanggal kegiatan<input name='activity_date' type='date' value='"+new Date().toISOString().slice(0,10)+"' required></label><label>Catatan kegiatan<textarea name='description' rows='2' maxlength='1000'></textarea></label><label>Foto kegiatan (JPG, PNG, WEBP · maks. 8 MB)<input name='photo' type='file' accept='image/jpeg,image/png,image/webp' required></label><button class='portal-btn' type='submit'>Unggah Dokumentasi</button><p id='bfTutorDocumentationMessage' class='portal-muted' role='status'></p></form><h3>Arsip Dokumentasi Saya</h3><div id='bfTutorDocumentationList'>Memuat...</div>";
 const form=byId("bfTutorDocumentationForm");
 form.onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(form),file=fd.get("photo"),msg=byId("bfTutorDocumentationMessage");
  if(!(file instanceof File)||!file.size){msg.textContent="Pilih foto terlebih dahulu.";return;}
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8388608){msg.textContent="Format foto harus JPG, PNG, atau WEBP dan maksimal 8 MB.";return;}
  const button=form.querySelector("button[type='submit']");button.disabled=true;msg.textContent="Mengunggah foto...";

  try {
   const studentName=fd.get("student_id")?(assigned.students||[]).find(x=>x.id===fd.get("student_id"))?.full_name:"Kegiatan Kelompok";
   const dateLabel=String(fd.get("activity_date")||new Date().toISOString().slice(0,10)).split("-").reverse().join("-");
   const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
   const filename=(tutorRecord.full_name+" - "+(studentName||"Kegiatan")+" - "+dateLabel+"."+ext).replace(/[\\/:*?"<>|]/g,"-");
   const drive=await bimbelFunDriveUpload(file,"documentation",filename);
   const saved=await db.from("tutor_activity_documentation").insert({tutor_id:tutorRecord.id,student_id:fd.get("student_id")||null,title:fd.get("title"),description:fd.get("description")||null,activity_date:fd.get("activity_date"),file_path:"drive:"+drive.fileId,file_name:drive.filename,mime_type:file.type,file_size:file.size,drive_file_id:drive.fileId,drive_url:drive.url,storage_provider:"google_drive"});
   if(saved.error){msg.textContent="File sudah masuk Google Drive, tetapi arsip website gagal dicatat: "+saved.error.message+". Hubungi Admin.";button.disabled=false;return;}
   form.reset();form.elements.activity_date.value=new Date().toISOString().slice(0,10);msg.textContent="Dokumentasi berhasil dikirim ke Google Drive.";button.disabled=false;await loadOwnDocs();
  } catch(error) { msg.textContent="Gagal mengunggah: "+error.message;button.disabled=false; }
 };
 async function loadOwnDocs(){
  const list=byId("bfTutorDocumentationList");
  const {data,error}=await db.from("tutor_activity_documentation").select("id,title,description,activity_date,file_path,file_name,drive_url,storage_provider,students(full_name)").eq("tutor_id",tutorRecord.id).order("activity_date",{ascending:false}).limit(100);
  if(error){list.textContent=error.message;return;}

  const cards=await Promise.all((data||[]).map(async d=>{const signed=d.drive_url?{signedUrl:d.drive_url}:(await db.storage.from("tutor-activity-docs").createSignedUrl(d.file_path,3600)).data;return "<article class='bf-feature-card'><strong>"+safe(d.title)+"</strong><div class='portal-muted'>"+safe(d.activity_date)+" · "+safe(d.students?.full_name||"Kegiatan kelompok / umum")+"</div>"+(signed?.signedUrl?"<a href='"+safe(signed.signedUrl)+"' target='_blank' rel='noopener'><img class='bf-documentation-image' src='"+safe(signed.signedUrl)+"' alt='"+safe(d.title)+"'></a>":"<p class='portal-muted'>Foto tidak dapat dibuka.</p>")+"<p>"+safe(d.description||"")+"</p><div class='portal-actions'><a class='small-btn' href='"+safe(signed?.signedUrl||"#")+"' target='_blank' rel='noopener'>Lihat Foto</a><button class='small-btn danger' data-delete-own-doc='"+d.id+"'>Hapus</button></div></article>";}));

  list.innerHTML=cards.join("")||"<p class='portal-muted'>Belum ada dokumentasi kegiatan.</p>";
  list.querySelectorAll("[data-delete-own-doc]").forEach(b=>b.onclick=async()=>{const doc=data.find(x=>x.id===b.dataset.deleteOwnDoc);if(!doc||!confirm("Hapus dokumentasi ini?"))return;const removed=await db.from("tutor_activity_documentation").delete().eq("id",doc.id);if(removed.error){alert(removed.error.message);return;}await db.storage.from("tutor-activity-docs").remove([doc.file_path]);await loadOwnDocs();});
 }
 await loadOwnDocs();
}
async function renderAdminDocumentation(){
 const root=byId("adminContent");
 root.innerHTML="<h2>Dokumentasi Kegiatan Tentor</h2><p class='portal-muted'>Arsip foto kegiatan dari seluruh Tentor. Foto hanya dapat dilihat Admin dan Tentor pemilik.</p><div id='bfAdminDocumentationList'>Memuat dokumentasi...</div>";
 const {data,error}=await db.from("tutor_activity_documentation").select("id,title,description,activity_date,file_path,file_name,drive_url,storage_provider,tutors(full_name),students(full_name)").order("activity_date",{ascending:false}).limit(500);
 const list=byId("bfAdminDocumentationList");
 if(error){list.textContent=error.message;return;}

 const cards=await Promise.all((data||[]).map(async d=>{const signed=d.drive_url?{signedUrl:d.drive_url}:(await db.storage.from("tutor-activity-docs").createSignedUrl(d.file_path,3600)).data;return "<article class='bf-feature-card'><strong>"+safe(d.title)+"</strong><div class='portal-muted'>"+safe(d.activity_date)+" · Tentor: "+safe(d.tutors?.full_name||"-")+" · Murid: "+safe(d.students?.full_name||"Kelompok / umum")+"</div>"+(signed?.signedUrl?"<a href='"+safe(signed.signedUrl)+"' target='_blank' rel='noopener'><img class='bf-documentation-image' src='"+safe(signed.signedUrl)+"' alt='"+safe(d.title)+"'></a>":"<p class='portal-muted'>Foto tidak dapat dibuka.</p>")+"<p>"+safe(d.description||"")+"</p></article>";}));

 list.innerHTML=cards.join("")||"<p class='portal-muted'>Belum ada dokumentasi yang diunggah.</p>";
}
async function renderTutorPayroll(){
 const root=byId("bfTutorPayrollSection");
 const {data,error}=await db.from("tutor_payrolls").select("*").eq("tutor_id",tutorRecord.id).order("period_start",{ascending:false});
 root.innerHTML="<h2>Gaji Saya</h2><p class='portal-muted'>Invoice gaji bulanan dan status pembayarannya.</p>"+(error?"<p>"+safe(error.message)+"</p>":(data||[]).map(p=>"<article class='bf-feature-card'><strong>"+safe(p.invoice_number||"-")+"</strong><div>"+safe(p.period_start)+" s.d. "+safe(p.period_end)+"</div><div>Jumlah sesi: "+p.session_count+"</div><div>Tarif per sesi: "+money(p.rate_per_session)+"</div><div>Subtotal: "+money(p.base_amount)+"</div><div>Penyesuaian: "+money(p.adjustment_amount)+"</div><h3>Total: "+money(p.net_amount)+"</h3><p>Status: <b>"+(p.status==="paid"?"Sudah dibayar":"Belum dibayar")+"</b></p><button class='small-btn' data-payroll-print='"+p.id+"'>Cetak / PDF</button></article>").join("")||"<p class='portal-muted'>Belum ada invoice gaji.</p>");
 root.querySelectorAll("[data-payroll-print]").forEach(b=>b.onclick=()=>printPayroll({...data.find(x=>x.id===b.dataset.payrollPrint),tutor_name:tutorRecord.full_name}));
}
async function renderTutorBankQuestions(){
 const section=byId("learningResources");if(!section)return;
 let host=byId("bfTutorBankWorkspace");
 if(!host){host=document.createElement("div");host.id="bfTutorBankWorkspace";host.className="bf-feature-card";section.insertBefore(host,section.firstChild);}
 host.innerHTML="<h2>Bank Soal Tentor</h2><p class='portal-muted'>Soal yang Anda buat langsung tersimpan. Tentor lain harus meminta izin Admin untuk melihat isi soal.</p><form id='bfBankQuestionForm' class='admin-form'><h3>Tambah Soal</h3><label>Judul soal<input name='title' required></label><div class='form-grid'><label>Jenjang<input name='education_level' placeholder='SD / SMP / SMA'></label><label>Kelas<input name='grade' placeholder='Kelas 5'></label></div><div class='form-grid'><label>Mata pelajaran<input name='subject' required></label><label>Topik<input name='topic'></label></div><label>Jenis soal<select name='question_type'><option value='essay'>Uraian</option><option value='multiple_choice'>Pilihan ganda</option></select></label><label>Pertanyaan / ringkasan<textarea name='question_text' rows='3' placeholder='Boleh dikosongkan jika mengunggah dokumen.'></textarea></label><label>Pilihan jawaban (satu per baris, khusus pilihan ganda)<textarea name='options' rows='4' placeholder='A. ...&#10;B. ...&#10;C. ...'></textarea></label><label>Jawaban benar<textarea name='correct_answer' rows='2'></textarea></label><label>Pembahasan<textarea name='explanation' rows='2'></textarea></label><label>Lampiran Bank Soal (PDF, DOC, DOCX, PPT, PPTX · maks. 20 MB)<input name='attachment' type='file' accept='.pdf,.doc,.docx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation'></label><p id='bfBankCurrentFile' class='portal-muted'></p><button class='portal-btn' type='submit' id='bfBankQuestionSubmit'>Simpan Soal</button><p id='bfBankQuestionMessage' class='portal-muted'></p></form><h3>Daftar Bank Soal</h3><div id='bfBankQuestionList'>Memuat...</div><div id='bfBankQuestionDetail'></div>";
 let editingQuestionId=null;
 byId("bfBankQuestionForm").onsubmit=async e=>{
   e.preventDefault();const fd=new FormData(e.currentTarget),type=fd.get("question_type"),file=fd.get("attachment");
   const opts=type==="multiple_choice"?String(fd.get("options")||"").split("\n").map(x=>x.trim()).filter(Boolean):[];
   const mimeByExt={pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation"},allowedTypes=Object.values(mimeByExt);
   const ext=file?.name?.split(".").pop().toLowerCase(),mime=allowedTypes.includes(file?.type)?file.type:mimeByExt[ext];
   if(file?.size&&(!mime||file.size>20971520)){byId("bfBankQuestionMessage").textContent="Lampiran harus PDF, DOC, DOCX, PPT, atau PPTX dan maksimal 20 MB.";return;}
   const existing=editingQuestionId?await db.from("tutor_bank_question_files").select("file_path,file_name").eq("question_id",editingQuestionId).maybeSingle():{data:null,error:null};
   if(existing.error){byId("bfBankQuestionMessage").textContent="Gagal memeriksa lampiran: "+existing.error.message;return;}
   if(!String(fd.get("question_text")||"").trim()&&!file?.size&&!existing.data){byId("bfBankQuestionMessage").textContent="Isi pertanyaan atau unggah satu dokumen Bank Soal.";return;}
   const payload={owner_tutor_id:tutorRecord.id,title:fd.get("title"),education_level:fd.get("education_level")||null,grade:fd.get("grade")||null,subject:fd.get("subject"),topic:fd.get("topic")||null,question_type:type,question_text:String(fd.get("question_text")||"").trim()||null,options:opts,correct_answer:fd.get("correct_answer")||null,explanation:fd.get("explanation")||null};
   const result=editingQuestionId?await db.from("tutor_bank_questions").update(payload).eq("id",editingQuestionId).select("id").single():await db.from("tutor_bank_questions").insert(payload).select("id").single();
   if(result.error){byId("bfBankQuestionMessage").textContent="Gagal menyimpan soal: "+result.error.message;return;}
   const questionId=result.data.id;
   if(file?.size){
    try{
     const dateLabel=new Date().toLocaleDateString("id-ID").replace(/\//g,"-");
     const filename=(tutorRecord.full_name+" - Bank Soal - "+dateLabel+"."+ext).replace(/[\\/:*?"<>|]/g,"-");
     const drive=await bimbelFunDriveUpload(file,"bank_questions",filename);
     const saved=await db.from("tutor_bank_question_files").upsert({question_id:questionId,owner_tutor_id:tutorRecord.id,file_path:"drive:"+drive.fileId,file_name:drive.filename,mime_type:mime,file_size:file.size,drive_file_id:drive.fileId,drive_url:drive.url,storage_provider:"google_drive"},{onConflict:"question_id"});
     if(saved.error){byId("bfBankQuestionMessage").textContent="File sudah masuk Google Drive, tetapi pencatatan gagal: "+saved.error.message;return;}
    }catch(error){editingQuestionId=questionId;byId("bfBankQuestionSubmit").textContent="Simpan Perubahan";byId("bfBankQuestionMessage").textContent="Soal tersimpan, tetapi unggah Drive gagal: "+error.message;return;}
   }
   byId("bfBankQuestionMessage").textContent=editingQuestionId?"Perubahan soal berhasil disimpan.":"Soal berhasil ditambahkan ke Bank Soal Anda.";
   editingQuestionId=null;e.currentTarget.reset();byId("bfBankQuestionSubmit").textContent="Simpan Soal";byId("bfBankCurrentFile").textContent="";await load();
  };
  async function load(){
  const [catalog,grants,requests,tutors]=await Promise.all([
   db.from("tutor_bank_question_catalog").select("*").order("created_at",{ascending:false}).limit(500),
   db.from("tutor_bank_access_grants").select("question_id").eq("tutor_id",tutorRecord.id),
   db.from("tutor_bank_access_requests").select("question_id,status,requested_at").eq("requester_tutor_id",tutorRecord.id).order("requested_at",{ascending:false}),
   db.from("tutors").select("id,full_name")
  ]);
  if(catalog.error){byId("bfBankQuestionList").textContent=catalog.error.message;return;}
  const ids=(catalog.data||[]).map(x=>x.id);
  const files=ids.length?await db.from("tutor_bank_question_files").select("question_id,file_path,file_name,drive_url,storage_provider").in("question_id",ids):{data:[],error:null};
  const fileMap=new Map((files.data||[]).map(x=>[x.question_id,x]));
  const grantSet=new Set((grants.data||[]).map(x=>x.question_id)),reqMap=new Map();
  (requests.data||[]).forEach(x=>{if(!reqMap.has(x.question_id))reqMap.set(x.question_id,x);});
  const tutorMap=new Map((tutors.data||[]).map(x=>[x.id,x.full_name]));
  const cards=await Promise.all((catalog.data||[]).map(async q=>{
   const own=q.owner_tutor_id===tutorRecord.id,granted=grantSet.has(q.id),req=reqMap.get(q.id),file=fileMap.get(q.id);
   const action=own||granted?"<button class='small-btn' data-view-question='"+q.id+"'>Lihat soal</button>":req?.status==="pending"?"<span class='portal-muted'>Menunggu persetujuan Admin</span>":"<button class='small-btn' data-request-question='"+q.id+"'>"+(req?.status==="rejected"?"Ajukan akses lagi":"Minta akses")+"</button>";
   let fileLink="";if(file&&(own||granted)){const signed=file.drive_url?{data:{signedUrl:file.drive_url}}:await db.storage.from("tutor-bank-files").createSignedUrl(file.file_path,3600);if(signed.data?.signedUrl)fileLink="<a class='small-btn' href='"+safe(signed.data.signedUrl)+"' target='_blank' rel='noopener' download='"+safe(file.file_name)+"'>Unduh "+safe(file.file_name)+"</a>";}
   return "<article class='bf-feature-card'><strong>"+safe(q.title)+"</strong><div>"+safe(q.subject)+" · "+safe(q.grade||q.education_level||"-")+" · Pemilik: "+safe(tutorMap.get(q.owner_tutor_id)||"Tentor")+"</div><div class='portal-actions'>"+action+fileLink+(own?" <button class='small-btn' data-edit-question='"+q.id+"'>Ubah</button> <button class='small-btn danger' data-delete-question='"+q.id+"'>Hapus</button>":"")+"</div></article>";
  }));
  byId("bfBankQuestionList").innerHTML=cards.join("")||"<p class='portal-muted'>Belum ada soal.</p>";
  byId("bfBankQuestionList").querySelectorAll("[data-view-question]").forEach(b=>b.onclick=async()=>{
   const {data,error}=await db.from("tutor_bank_questions").select("*").eq("id",b.dataset.viewQuestion).single();
   if(error){alert("Akses belum disetujui atau soal tidak ditemukan: "+error.message);return;}
   const detail=byId("bfBankQuestionDetail");
   const attached=await db.from("tutor_bank_question_files").select("file_path,file_name,drive_url,storage_provider").eq("question_id",data.id).maybeSingle();const signed=attached.data?(attached.data.drive_url?{data:{signedUrl:attached.data.drive_url}}:await db.storage.from("tutor-bank-files").createSignedUrl(attached.data.file_path,3600)):{data:null};detail.innerHTML="<article class='bf-feature-card'><h3>"+safe(data.title)+"</h3><div>"+safe(data.subject)+" · "+safe(data.grade||"-")+"</div><p>"+safe(data.question_text||"")+"</p>"+(signed.data?.signedUrl?"<a class='small-btn' href='"+safe(signed.data.signedUrl)+"' target='_blank' rel='noopener' download='"+safe(attached.data.file_name)+"'>Buka / Unduh "+safe(attached.data.file_name)+"</a>":"")+(data.options||[]).map(x=>"<div>"+safe(x)+"</div>").join("")+"<p><b>Jawaban:</b> "+safe(data.correct_answer||"-")+"</p><p><b>Pembahasan:</b> "+safe(data.explanation||"-")+"</p></article>";
  });
  byId("bfBankQuestionList").querySelectorAll("[data-request-question]").forEach(b=>b.onclick=async()=>{
   const {error}=await db.from("tutor_bank_access_requests").insert({question_id:b.dataset.requestQuestion,requester_tutor_id:tutorRecord.id});
   if(error)alert("Gagal mengajukan akses: "+error.message);else await load();
  });
  byId("bfBankQuestionList").querySelectorAll("[data-edit-question]").forEach(b=>b.onclick=async()=>{
   const {data,error}=await db.from("tutor_bank_questions").select("*").eq("id",b.dataset.editQuestion).single();
   if(error){alert(error.message);return;}
   const form=byId("bfBankQuestionForm");
   ["title","education_level","grade","subject","topic","question_type","question_text","correct_answer","explanation"].forEach(k=>form.elements[k].value=data[k]??"");
   form.elements.options.value=(data.options||[]).join("\n");
   editingQuestionId=data.id;const current=await db.from("tutor_bank_question_files").select("file_name").eq("question_id",data.id).maybeSingle();byId("bfBankCurrentFile").textContent=current.data?.file_name?"Lampiran saat ini: "+current.data.file_name:"Belum ada lampiran.";byId("bfBankQuestionSubmit").textContent="Simpan Perubahan";
   form.scrollIntoView({behavior:"smooth",block:"start"});
  });
  byId("bfBankQuestionList").querySelectorAll("[data-delete-question]").forEach(b=>b.onclick=async()=>{
   if(!confirm("Hapus soal dan lampirannya?"))return;
   const existing=await db.from("tutor_bank_question_files").select("file_path").eq("question_id",b.dataset.deleteQuestion).maybeSingle();
   if(existing.data?.file_path)await db.storage.from("tutor-bank-files").remove([existing.data.file_path]);
   const {error}=await db.from("tutor_bank_questions").delete().eq("id",b.dataset.deleteQuestion);
   if(error)alert(error.message);else await load();
  });
 }
 await load();
}
async function getTutorDirectoryData(){
 const tutorId=tutorRecord?.id;
 if(!tutorId)return {students:[],classes:[],error:"Data Tentor belum tersedia."};
 const [direct,assigned]=await Promise.all([
  db.from("tutor_students").select("student_id").eq("tutor_id",tutorId),
  db.from("class_tutors").select("class_id,classes(id,class_name,student_id,class_students(student_id,status))").eq("tutor_id",tutorId).eq("is_active",true)
 ]);
 if(direct.error||assigned.error)return {students:[],classes:[],error:(direct.error||assigned.error).message};
 const ids=new Set((direct.data||[]).map(x=>x.student_id).filter(Boolean));
 const classes=[];
 (assigned.data||[]).forEach(link=>{
  const c=link.classes;if(!c)return;
  const members=(c.class_students||[]).filter(x=>!["inactive","nonaktif","removed"].includes(String(x.status||"active").toLowerCase()));
  members.forEach(x=>{if(x.student_id)ids.add(x.student_id)});
  if(!members.length&&c.student_id)ids.add(c.student_id);
  classes.push({...c,memberIds:members.length?members.map(x=>x.student_id):c.student_id?[c.student_id]:[]});
 });
 const studentIds=[...ids];
 if(!studentIds.length)return {students:[],classes,error:null};
 const result=await db.from("students").select("id,full_name,gender,education_level,school_name,guardian_name,guardian_phone,address,status").in("id",studentIds).order("full_name");
 if(result.error)return {students:[],classes,error:result.error.message};
 const studentMap=new Map((result.data||[]).map(x=>[x.id,x]));
 return {students:[...studentMap.values()],classes:classes.map(c=>({...c,members:c.memberIds.map(id=>studentMap.get(id)).filter(Boolean)})),error:null};
}
function tutorGenderLabel(value){
 const v=String(value||"").trim().toLowerCase();
 if(v.startsWith("laki"))return "Laki-Laki";
 if(v.startsWith("perempuan"))return "Perempuan";
 return "Belum diisi";
}
async function renderTutorDashboard(){
 const root=byId("bfTutorDashboardSection");if(!root)return;
 root.innerHTML="<div id='siteBannerHost'></div><div class='bf-tutor-welcome'><div><span class='bf-tutor-kicker'>BIMBEL FUN · TUTOR SPACE</span><h2>Halo, "+safe(tutorRecord?.full_name||"Tentor")+"! 👋</h2><p>Semangat mendampingi murid tumbuh dan belajar hari ini.</p><p id='bfTutorDateTime' class='bf-tutor-clock'></p><a class='small-btn' href='tambah-murid.html'>+ Daftarkan Murid Baru</a></div><span class='bf-tutor-welcome-mark'>✦</span></div><div class='bf-tutor-stat-grid'><article class='bf-tutor-stat bf-stat-mint'><span class='bf-stat-icon'>👧</span><small>Murid yang diajar</small><strong id='bfTutorStudentCount'>—</strong></article><article class='bf-tutor-stat bf-stat-lilac'><span class='bf-stat-icon'>🏫</span><small>Total kelas</small><strong id='bfTutorClassCount'>—</strong></article><article class='bf-tutor-stat bf-stat-peach'><span class='bf-stat-icon'>👦</span><small>Murid laki-laki</small><strong id='bfTutorMaleCount'>—</strong></article><article class='bf-tutor-stat bf-stat-yellow'><span class='bf-stat-icon'>👧</span><small>Murid perempuan</small><strong id='bfTutorFemaleCount'>—</strong></article></div><div class='bf-tutor-chart-grid'><article class='bf-tutor-chart-card'><h3>Komposisi Gender Murid</h3><div id='bfTutorGenderChart' class='bf-gender-chart-wrap'><div class='bf-donut'><span>—</span></div><div class='bf-chart-legend'></div></div></article><article class='bf-tutor-chart-card'><h3>Ringkasan Kelas</h3><div id='bfTutorClassChart' class='bf-class-chart'><p class='portal-muted'>Memuat data kelas...</p></div></article></div><p class='bf-tutor-dashboard-note'>Terima kasih sudah menjadi bagian dari perjalanan belajar murid bersama Bimbel Fun. 💚</p>";
 if(window.BimbelFunRefreshBanner)window.BimbelFunRefreshBanner();
  const data=await getTutorDirectoryData();
 if(data.error){byId("bfTutorDashboardSection").insertAdjacentHTML("beforeend","<p class='portal-error'>Gagal memuat ringkasan: "+safe(data.error)+"</p>");return;}
 const students=data.students||[],male=students.filter(s=>String(s.gender||"").toLowerCase().startsWith("laki")).length,female=students.filter(s=>String(s.gender||"").toLowerCase().startsWith("perempuan")).length,unknown=students.length-male-female;
 byId("bfTutorStudentCount").textContent=students.length;
 byId("bfTutorClassCount").textContent=new Set(data.classes.map(c=>c.id)).size;
 byId("bfTutorMaleCount").textContent=male;
 byId("bfTutorFemaleCount").textContent=female;
 const known=male+female,pct=known?Math.round(male/known*100):0;
 byId("bfTutorGenderChart").innerHTML="<div class='bf-donut' style='--male:"+pct+"%'><span>"+(known?students.length?Math.round(known/students.length*100)+"%":"0%":"—")+"</span></div><div class='bf-chart-legend'><span><i class='bf-legend-dot male'></i>Laki-Laki <b>"+male+"</b></span><span><i class='bf-legend-dot female'></i>Perempuan <b>"+female+"</b></span>"+(unknown?"<span><i class='bf-legend-dot unknown'></i>Belum diisi <b>"+unknown+"</b></span>":"")+"</div>";
 const max=Math.max(1,...data.classes.map(c=>c.members.length));
 byId("bfTutorClassChart").innerHTML=data.classes.length?data.classes.map(c=>"<div class='bf-class-bar-row'><div><span>"+safe(c.class_name||"Kelas")+"</span><b>"+c.members.length+" murid</b></div><div class='bf-class-bar-track'><i style='width:"+Math.max(5,Math.round(c.members.length/max*100))+"%'></i></div></div>").join(""):"<p class='portal-muted'>Belum ada kelas yang ditugaskan.</p>";
}
function showTutorStudentDialog(student){
 const old=byId("bfTutorStudentDialog");if(old)old.remove();
 const fields=[["Jenis kelamin",tutorGenderLabel(student.gender)],["Jenjang pendidikan",student.education_level],["Sekolah",student.school_name],["Nama orang tua/wali",student.guardian_name],["Nomor WhatsApp wali",student.guardian_phone],["Alamat",student.address],["Status",student.status]];
 const html=fields.map(([label,value])=>"<div class='bf-student-detail-row'><span>"+label+"</span><strong>"+safe(value||"-")+"</strong></div>").join("");
 document.body.insertAdjacentHTML("beforeend","<div id='bfTutorStudentDialog' class='bf-student-dialog-backdrop'><section class='bf-student-dialog' role='dialog' aria-modal='true' aria-labelledby='bfStudentDialogTitle'><div class='bf-student-dialog-head'><div><span class='bf-tutor-kicker'>PROFIL MURID</span><h2 id='bfStudentDialogTitle'>"+safe(student.full_name)+"</h2></div><button type='button' id='bfCloseStudentDialog' aria-label='Tutup'>×</button></div><div class='bf-student-detail-list'>"+html+"</div><p class='bf-student-dialog-foot'>Data murid yang ditampilkan sesuai penugasan Tentor.</p></section></div>");
 const dialog=byId("bfTutorStudentDialog");
 byId("bfCloseStudentDialog").onclick=()=>dialog.remove();
 dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.remove()});
}
async function renderTutorStudentDirectory(){
 const root=byId("tutorAssignmentsSummary");if(!root)return;
 root.innerHTML="<div class='bf-student-directory-head'><div><span class='bf-tutor-kicker'>DAFTAR BELAJAR</span><h2>Nama Murid yang Saya Ajar</h2><p>Pilih nama murid untuk melihat informasi lengkapnya.</p></div><span class='bf-directory-count' id='bfTutorDirectoryCount'>… murid</span></div><div id='bfTutorStudentList' class='bf-tutor-student-grid'><p class='portal-muted'>Memuat daftar murid...</p></div>";
 const data=await getTutorDirectoryData();
 if(data.error){byId("bfTutorStudentList").innerHTML="<p class='portal-error'>Gagal memuat murid: "+safe(data.error)+"</p>";return;}
 byId("bfTutorDirectoryCount").textContent=data.students.length+" murid";
 byId("bfTutorStudentList").innerHTML=data.students.length?data.students.map((s,i)=>"<button type='button' class='bf-tutor-student-button' data-student-index='"+i+"'><span class='bf-student-avatar'>"+safe((s.full_name||"M").trim().charAt(0).toUpperCase())+"</span><span class='bf-student-name'><strong>"+safe(s.full_name)+"</strong><small>"+safe(s.education_level||"Jenjang belum diisi")+" · "+safe(s.school_name||"Sekolah belum diisi")+"</small></span><span class='bf-student-open'>›</span></button>").join(""):"<div class='bf-empty-students'><span>🌱</span><strong>Belum ada murid yang ditugaskan</strong><p>Daftar murid akan muncul setelah Admin mengatur penugasan.</p></div>";
 byId("bfTutorStudentList").querySelectorAll("[data-student-index]").forEach(b=>b.onclick=()=>showTutorStudentDialog(data.students[Number(b.dataset.studentIndex)]));
}
function setupTutorWorkspace(){
 const panel=byId("tutorPanel");if(!panel)return;
 let nav=byId("bfTutorNav");
 if(!nav){
  nav=document.createElement("nav");nav.id="bfTutorNav";nav.className="bf-tutor-nav";
  nav.innerHTML="<button data-tutor-view='dashboard' class='active'><span class='bf-tutor-nav-icon'>⌂</span><span>Dashboard</span></button><button data-tutor-view='murid'><span class='bf-tutor-nav-icon'>👧</span><span>Murid</span></button><button data-tutor-view='jadwal'><span class='bf-tutor-nav-icon'>🗓️</span><span>Jadwal</span></button><button data-tutor-view='tasks'><span class='bf-tutor-nav-icon'>📂</span><span>Tugas Tentor</span></button><button data-tutor-view='bank'><span class='bf-tutor-nav-icon'>📚</span><span>Bank Soal</span></button><button data-tutor-view='progress'><span class='bf-tutor-nav-icon'>📝</span><span>Catatan</span></button><button data-tutor-view='payroll'><span class='bf-tutor-nav-icon'>💰</span><span>Gaji</span></button>";
  panel.insertBefore(nav,panel.firstChild);
 }else if(!nav.querySelector("[data-tutor-view='dashboard']")){
  nav.insertAdjacentHTML("afterbegin","<button data-tutor-view='dashboard'><span class='bf-tutor-nav-icon'>⌂</span><span>Dashboard</span></button>");
  nav.style.gridTemplateColumns="repeat(7,minmax(0,1fr))";
 }
 const summary=byId("tutorAssignmentsSummary"),today=byId("todayDate"),history=byId("tutorAttendanceHistory"),resources=byId("learningResources");
 const markPanelSection=(element,section)=>{
  if(!element)return;
  let top=element;
  while(top.parentElement&&top.parentElement!==panel)top=top.parentElement;
  if(top.parentElement===panel)top.dataset.bfSection=section;
 };
 const legacyHeading=summary?.previousElementSibling;
 if(legacyHeading){legacyHeading.textContent="";markPanelSection(legacyHeading,"murid");}
 markPanelSection(summary,"murid");
 const todayHeading=today?.previousElementSibling;
 markPanelSection(todayHeading,"jadwal");
 markPanelSection(today,"jadwal");
 markPanelSection(panel.querySelector(".admin-form"),"jadwal");
 markPanelSection(byId("checkInBtn")?.parentElement,"jadwal");
 markPanelSection(byId("attendanceState"),"jadwal");
 const historyTable=history?.closest("table");
 const historyWrap=historyTable?.parentElement;
 markPanelSection(historyWrap?.previousElementSibling,"jadwal");
 markPanelSection(historyWrap,"jadwal");
 markPanelSection(resources,"bank");
 Array.from(panel.children).forEach(el=>{
  if(el!==nav&&!el.dataset.bfSection)el.dataset.bfSection="jadwal";
 });
 let dashboard=byId("bfTutorDashboardSection");
 if(!dashboard){dashboard=document.createElement("section");dashboard.id="bfTutorDashboardSection";dashboard.className="bf-tutor-dashboard";dashboard.dataset.bfSection="dashboard";panel.insertBefore(dashboard,nav.nextSibling);}
 const ensure=(id,title,section)=>{let el=byId(id);if(!el){el=document.createElement("section");el.id=id;el.className="portal-panel";el.dataset.bfSection=section;panel.appendChild(el);}return el;};
 ensure("bfTutorVideoSection","Tugas Konten Video","tasks");
 ensure("bfTutorProgressSection","Catatan Perkembangan Murid","progress");
 ensure("bfTutorPayrollSection","Gaji Saya","payroll");
  ensure("bfTutorDocumentationSection","Dokumentasi Kegiatan","tasks");
 const show=view=>{
  panel.querySelectorAll("[data-bf-section]").forEach(el=>el.style.display=el.dataset.bfSection===view?"":"none");
  nav.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.tutorView===view));
  if(view==="dashboard")renderTutorDashboard();
  if(view==="murid")renderTutorStudentDirectory();
  if(view==="tasks"){renderTutorVideoTasks();renderTutorDocumentation();}
  if(view==="progress")renderTutorProgressReports();
  if(view==="payroll")renderTutorPayroll();
  if(view==="bank")renderTutorBankQuestions();

 };
 nav.querySelectorAll("button").forEach(b=>b.onclick=()=>show(b.dataset.tutorView));
 show("dashboard");
}
loadTutor=async function(uid){await baseLoadTutor(uid);setupTutorWorkspace();};
loadTutor=async function(uid){await baseLoadTutor(uid);setupTutorWorkspace();};
async function loadAdminClasses(cfg){
 const {data,error}=await db.from("classes").select("id,class_name,student_id,subject,class_grade,class_day,has_group_learning,students(full_name,address),class_students(student_id,status,students(full_name,address)),schedules(id,day_of_week,subject,duration_minutes,is_active),class_tutors(tutor_id,is_active,tutors(full_name))").limit(1000);
 const head=byId("recordHead"),body=byId("recordRows");if(error){body.innerHTML="<tr><td>"+safe(error.message)+"</td></tr>";return;}
 head.innerHTML="<tr><th>Tentor</th><th>Murid</th><th>Hari</th><th>Mapel</th><th>Kelas</th><th>Kelompok belajar</th><th>Durasi</th><th>Alamat murid</th><th>Aksi</th></tr>";
 const groups=new Map(),dayNames=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
 (data||[]).forEach(c=>{
  const assigned=(c.class_tutors||[]).filter(x=>x.is_active!==false&&x.tutors?.full_name);
  const tutors=assigned.length?assigned:[{tutor_id:"unassigned",tutors:{full_name:"-"}}];
  const active=(c.schedules||[]).filter(s=>s.is_active!==false);
  if(!active.length)return;
  const members=(c.class_students||[])
   .filter(z=>!["inactive","nonaktif","removed"].includes(String(z.status||"active").toLowerCase()))
   .map(z=>({name:z.students?.full_name,address:z.students?.address}))
   .filter(z=>z.name)
   .sort((a,b)=>a.name.localeCompare(b.name,"id"));
  if(!members.length)members.push({name:c.students?.full_name||c.class_name||"-",address:c.students?.address||""});
  tutors.forEach(t=>{
   const key=t.tutor_id||"unassigned";
   if(!groups.has(key))groups.set(key,{name:t.tutors?.full_name||"-",items:[],days:new Set()});
   const g=groups.get(key);
   active.forEach(s=>{const day=dayNames[Number(s.day_of_week)];if(day)g.days.add(day);});
   members.forEach(student=>g.items.push({c,schedules:active,student}));
  });
 });
 const dayOrder=new Map(dayNames.map((d,i)=>[d,i]));
 const grouped=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,"id"));
 body.innerHTML=grouped.map(g=>{
  const items=g.items.sort((a,b)=>a.student.name.localeCompare(b.student.name,"id")||String(a.c.class_name||"").localeCompare(String(b.c.class_name||""),"id"));
  const days=[...g.days].sort((a,b)=>dayOrder.get(a)-dayOrder.get(b)).join(", ")||"-";
  return items.map(({c,schedules,student},index)=>{
   const dayCell=index===0?"<td rowspan='"+items.length+"'>"+safe(days)+"</td>":"";
   const subjects=[...new Set(schedules.map(s=>s.subject||c.subject||"-"))].join(", ");
   const durations=[...new Set(schedules.map(s=>(s.duration_minutes||60)+" menit"))].join(", ");
   const actions="<div class='schedule-row-actions'><button class='small-btn' data-class-edit='"+c.id+"'>Ubah</button> "+schedules.map(s=>"<button class='small-btn danger' data-schedule-delete='"+s.id+"'>Hapus jadwal · "+safe(dayNames[Number(s.day_of_week)]||"")+"</button>").join(" ")+"</div>";
   return "<tr><td>"+safe(g.name)+"</td><td>"+safe(student.name)+"</td>"+dayCell+"<td>"+safe(subjects)+"</td><td>"+safe(c.class_grade||"-")+"</td><td>"+safe(c.has_group_learning?"Ada":"Tidak ada")+"</td><td>"+safe(durations)+"</td><td>"+safe(student.address||c.students?.address||"-")+"</td><td>"+actions+"</td></tr>";
  }).join("");
 }).join("")||"<tr><td colspan='9'>Belum ada jadwal.</td></tr>";
 body.querySelectorAll("[data-class-edit]").forEach(b=>b.onclick=()=>baseOpenRecordForm(cfg,(data||[]).find(c=>c.id===b.dataset.classEdit)));
 body.querySelectorAll("[data-schedule-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Nonaktifkan jadwal ini? Riwayat presensi tetap disimpan."))return;const {error}=await db.from("schedules").update({is_active:false}).eq("id",b.dataset.scheduleDelete);if(error)alert("Gagal menghapus jadwal: "+error.message);else await loadAdminClasses(cfg);});
}
async function getTutorStudentsAndClasses(tutorId){
 const [direct,assigned]=await Promise.all([
  db.from("tutor_students").select("student_id,students(id,full_name)").eq("tutor_id",tutorId),
  db.from("class_tutors").select("classes(id,class_name,student_id,subject,has_group_learning,students(id,full_name),class_students(student_id,status,students(id,full_name)))").eq("tutor_id",tutorId).eq("is_active",true)
 ]);
 const students=new Map(),classes=[];
 (direct.data||[]).forEach(x=>{if(x.students?.id)students.set(x.students.id,x.students);});
 (assigned.data||[]).forEach(x=>{
  const c=x.classes;if(!c)return;classes.push(c);
  if(c.students?.id)students.set(c.students.id,c.students);
  (c.class_students||[]).filter(z=>!["inactive","nonaktif","removed"].includes(String(z.status||"active").toLowerCase())).forEach(z=>{if(z.students?.id)students.set(z.students.id,z.students);});
 });
 return {students:[...students.values()].sort((a,b)=>a.full_name.localeCompare(b.full_name,"id")),classes};
}
async function openStudentPackageForm(cfg,row){
 const wrap=byId("recordFormWrap");editId=row?.id||null;
 const {data:tutors,error}=await db.from("tutors").select("id,full_name").order("full_name");
 if(error){alert(error.message);return;}
 wrap.innerHTML="<form id='bfPackageForm' class='admin-form'><h3>"+(row?"Ubah Paket Pertemuan":"Tambah Paket Pertemuan")+"</h3><label>Tentor<select name='tutor_id' id='bfPackageTutor' required><option value=''>Pilih Tentor</option>"+(tutors||[]).map(t=>"<option value='"+t.id+"' "+(row?.tutor_id===t.id?"selected":"")+">"+safe(t.full_name)+"</option>").join("")+"</select></label><label>Murid<select name='student_id' id='bfPackageStudent' required disabled><option value=''>Pilih Tentor dahulu</option></select></label><label>Kelas / Jadwal<select name='class_id' id='bfPackageClass' disabled><option value=''>Tidak dikaitkan ke kelas</option></select></label><p id='bfPackageGroupHint' class='portal-muted'>Pilih Tentor, Murid, dan kelas untuk menentukan aturan paket.</p><label>Mata pelajaran<select name='subject' id='bfPackageSubject' required><option value=''>Pilih mata pelajaran</option>"+["Calistung","All Mapel","English Course","Mengaji","Kreativitas","Bilingual"].map(v=>"<option>"+v+"</option>").join("")+"</select></label><label>Jumlah pertemuan<select name='package_meetings' required>"+[4,8,12,16].map(v=>"<option value='"+v+"' "+(Number(row?.package_meetings||4)===v?"selected":"")+">"+v+" pertemuan</option>").join("")+"</select></label><label>Harga paket (Rp)<input name='price' type='number' min='0' step='1' value='"+(row?.price??"")+"'></label><label>Tanggal pembayaran<input name='purchased_at' type='date' value='"+safe(row?.purchased_at||"")+"'></label><label>Tanggal berakhir (opsional)<input name='expires_at' type='date' value='"+safe(row?.expires_at||"")+"'></label><label>Status<select name='status'><option value='active' "+(row?.status==="active"?"selected":"")+">Aktif</option><option value='completed' "+(row?.status==="completed"?"selected":"")+">Selesai</option><option value='cancelled' "+(row?.status==="cancelled"?"selected":"")+">Dibatalkan</option></select></label><label>Catatan<textarea name='notes' rows='2'>"+safe(row?.notes||"")+"</textarea></label><div class='portal-actions'><button class='portal-btn' type='submit'>Simpan Paket</button><button class='small-btn' type='button' id='bfPackageCancel'>Batal</button></div><p id='bfPackageMessage' class='portal-muted'></p></form>";
 const form=byId("bfPackageForm"),tutorSel=byId("bfPackageTutor"),studentSel=byId("bfPackageStudent"),classSel=byId("bfPackageClass"),subjectSel=byId("bfPackageSubject");
 let assigned={students:[],classes:[]};
 const classForStudent=studentId=>assigned.classes.filter(c=>c.student_id===studentId||(c.class_students||[]).some(z=>z.student_id===studentId&&!["inactive","nonaktif","removed"].includes(String(z.status||"active").toLowerCase())));
 const updateGroup=()=>{
  const c=assigned.classes.find(x=>x.id===classSel.value),group=!!c?.has_group_learning;
  const price=form.elements.price,date=form.elements.purchased_at;
  price.required=!group;date.required=!group;
  byId("bfPackageGroupHint").textContent=group?"Kelompok belajar: Ada. Harga dan tanggal pembayaran boleh dikosongkan.":"Jadwal biasa: harga dan tanggal pembayaran wajib diisi.";
  if(c?.subject)subjectSel.value=c.subject;
 };
 const loadClasses=()=>{
  const list=classForStudent(studentSel.value);
  classSel.disabled=!studentSel.value;
  classSel.innerHTML="<option value=''>Tidak dikaitkan ke kelas</option>"+list.map(c=>"<option value='"+c.id+"'>"+safe(c.class_name||"Kelas")+" · "+(c.has_group_learning?"Kelompok belajar":"Reguler")+"</option>").join("");
  if(row?.class_id)classSel.value=row.class_id;
  updateGroup();
 };
 const loadStudents=async()=>{
  const tid=tutorSel.value;studentSel.disabled=!tid;classSel.disabled=true;
  studentSel.innerHTML="<option value=''>"+(tid?"Memuat murid...":"Pilih Tentor dahulu")+"</option>";
  if(!tid){assigned={students:[],classes:[]};return;}
  assigned=await getTutorStudentsAndClasses(tid);
  studentSel.innerHTML="<option value=''>Pilih murid</option>"+assigned.students.map(s=>"<option value='"+s.id+"'>"+safe(s.full_name)+"</option>").join("");
  if(row?.student_id)studentSel.value=row.student_id;
  loadClasses();
 };
 byId("bfPackageCancel").onclick=()=>{wrap.innerHTML="";editId=null;};
 tutorSel.onchange=async()=>{row=null;await loadStudents();};
 studentSel.onchange=loadClasses;classSel.onchange=updateGroup;
 if(row?.tutor_id)await loadStudents();if(row?.subject)subjectSel.value=row.subject;
 form.onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(form),selectedClass=assigned.classes.find(x=>x.id===fd.get("class_id")),group=!!selectedClass?.has_group_learning;
  const price=fd.get("price"),purchased=fd.get("purchased_at");
  if(!group&&(!price||!purchased)){byId("bfPackageMessage").textContent="Untuk jadwal biasa, harga dan tanggal pembayaran wajib diisi.";return;}
  const payload={tutor_id:fd.get("tutor_id"),student_id:fd.get("student_id"),class_id:fd.get("class_id")||null,subject:fd.get("subject"),package_meetings:Number(fd.get("package_meetings")),price:price===""?null:Number(price),purchased_at:purchased||null,expires_at:fd.get("expires_at")||null,status:fd.get("status"),notes:fd.get("notes")||null};
  if(!editId)payload.created_by=currentUser.id;
  const result=editId?await db.from("student_packages").update(payload).eq("id",editId):await db.from("student_packages").insert(payload);
  if(result.error){byId("bfPackageMessage").textContent="Gagal menyimpan: "+result.error.message;return;}
  editId=null;wrap.innerHTML="";await loadAdminPackages(cfg);
 };
}
async function loadAdminPackages(cfg){
 const {data,error}=await db.from("student_packages").select("id,student_id,tutor_id,class_id,subject,package_meetings,used_meetings,price,purchased_at,expires_at,status,notes,students(full_name,education_level,school_name),tutors(full_name),classes(class_name,has_group_learning)").order("created_at",{ascending:false}).limit(500);
 const head=byId("recordHead"),body=byId("recordRows");if(error){body.innerHTML="<tr><td>"+safe(error.message)+"</td></tr>";return;}
 head.innerHTML="<tr><th>Tentor</th><th>Murid</th><th>Mapel</th><th>Kelas</th><th>Pertemuan</th><th>Biaya</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr>";
 body.innerHTML=(data||[]).sort((a,b)=>String(a.tutors?.full_name||"").localeCompare(String(b.tutors?.full_name||""),"id")||String(a.students?.full_name||"").localeCompare(String(b.students?.full_name||""),"id")).map(x=>"<tr><td>"+safe(x.tutors?.full_name||"-")+"</td><td>"+safe(x.students?.full_name||"-")+"</td><td>"+safe(x.subject)+"</td><td>"+safe(x.classes?.class_name||"-")+(x.classes?.has_group_learning?" (Kelompok)":"")+"</td><td>"+Number(x.used_meetings||0)+" / "+Number(x.package_meetings||0)+"</td><td>"+(x.price===null?"-":money(x.price))+"</td><td>"+safe(x.purchased_at||"-")+"</td><td>"+safe(x.status)+"</td><td><button class='small-btn' data-pkg-edit='"+x.id+"'>Ubah</button> <button class='small-btn danger' data-pkg-delete='"+x.id+"'>Hapus</button></td></tr>").join("")||"<tr><td colspan='9'>Belum ada paket.</td></tr>";
 body.querySelectorAll("[data-pkg-edit]").forEach(b=>b.onclick=()=>openStudentPackageForm(cfg,data.find(x=>x.id===b.dataset.pkgEdit)));
 body.querySelectorAll("[data-pkg-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Hapus paket ini? Pastikan paket belum digunakan."))return;const {error}=await db.from("student_packages").delete().eq("id",b.dataset.pkgDelete);if(error)alert(error.message);else await loadAdminPackages(cfg);});
}
loadRecords=async function(cfg){
 if(cfg.table==="classes")return loadAdminClasses(cfg);
 if(cfg.table==="student_packages")return loadAdminPackages(cfg);
 return baseLoadRecords(cfg);
};
openRecordForm=async function(cfg,row){
 if(cfg.table==="student_packages")return openStudentPackageForm(cfg,row);
 return baseOpenRecordForm(cfg,row);
};
renderAdmin=async function(){
 addAdminTabs();
 if(currentView==="attendance"){await renderAdminAttendance();}
 else if(currentView==="student_registrations"){await renderAdminStudentRegistrations();}
 else if(currentView==="accounts"){await renderAdminAccounts();}
 else if(currentView==="tutor_tasks"){await renderAdminTutorTasks();}
 else if(currentView==="activity_documentation"){await renderAdminDocumentation();}
 else if(currentView==="content_tasks"){await renderAdminVideoTasks();}
 else if(currentView==="progress_reports"){await renderAdminProgressReports();}
 else if(currentView==="tutor_payroll"){await renderAdminPayroll();}
 else {await baseRenderAdmin();}
 installAdminPageSearch();
 startStudentRegistrationPolling();
 await maybeShowBankRequestPopup();
};
function installAdminPageSearch(){
 const root=byId("adminContent");
 if(!root||!currentUser||selectedLoginRole!=="admin")return;
 let host=byId("bfAdminPageSearchHost");
 if(!host){
  host=document.createElement("div");
  host.id="bfAdminPageSearchHost";
  host.className="bf-admin-page-search";
  host.innerHTML="<label for='bfAdminPageSearchInput'>Cari data pada halaman ini</label><input id='bfAdminPageSearchInput' type='search' autocomplete='off' placeholder='Cari nama, kode, nomor, atau informasi...'><span id='bfAdminPageSearchCount' class='portal-muted' aria-live='polite'></span>";
  root.insertBefore(host,root.firstChild);
 }
 const input=byId("bfAdminPageSearchInput"),count=byId("bfAdminPageSearchCount");
 if(!input||input.dataset.bound==="true")return;
 input.dataset.bound="true";
 input.addEventListener("input",()=>{
  const query=input.value.trim().toLocaleLowerCase("id");
  const items=[...root.querySelectorAll("article, tbody tr, .stat-card")].filter(el=>!el.closest("#bfAdminPageSearchHost"));
  let visible=0;
  items.forEach(el=>{
   const fieldValues=[...el.querySelectorAll("input,textarea,select")].map(field=>field.value||"").join(" ");
   const searchableText=(el.textContent+" "+fieldValues).toLocaleLowerCase("id");
   const match=!query||searchableText.includes(query);
   el.hidden=!match;
   if(match)visible++;
  });
  count.textContent=query?visible+" hasil cocok":"";
 });
}
const originalInitTutorResources=initTutorResources;
initTutorResources=function(){originalInitTutorResources();setupTutorWorkspace();};
document.addEventListener("DOMContentLoaded",addAdminTabs);
addAdminTabs();
})();
