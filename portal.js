// Browser-safe Supabase publishable key only. Never place service_role keys here.
const SUPABASE_URL="https://eoghhxnxugvsxxjotenu.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const timeText=v=>v?new Date(v).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}):"-";
let portalClockTimer=null;
function updatePortalClock(){
 const now=new Date(),date=now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}),clock=now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
 const adminClock=$("adminDateTime");if(adminClock)adminClock.textContent=date+" · "+clock;
 const tutorClock=$("todayDate");if(tutorClock)tutorClock.textContent="Tanggal: "+date+" · "+clock;const tutorDashboardClock=$("bfTutorDateTime");if(tutorDashboardClock)tutorDashboardClock.textContent=date+" · "+clock;
}
function startPortalClock(){
 updatePortalClock();
 if(portalClockTimer)clearInterval(portalClockTimer);
 portalClockTimer=setInterval(updatePortalClock,1000);
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showMessage(t,error=false){$("message").textContent=t;$("message").classList.remove("portal-hidden","portal-error");if(error)$("message").classList.add("portal-error")}
function loginMessage(t){$("loginMessage").textContent=t}
let tutorRecord=null,currentUser=null,rowForPaymentEdit=null,currentView="dashboard",editId=null,selectedScheduleId=null,tutorSchedules=[],realtimeChannel=null;
const reminderClose=$("closeTutorAttendanceReminder");if(reminderClose)reminderClose.onclick=()=>{$("tutorAttendanceReminder").hidden=true;};
const requestedLoginRole=new URLSearchParams(window.location.search).get("role");
let selectedLoginRole=["admin","tentor"].includes(requestedLoginRole)?requestedLoginRole:null;
const configs={
 tutors:{title:"Data Tentor",table:"tutors",fields:[["tutor_code","Kode tentor"],["full_name","Nama lengkap","required"],["phone","Nomor HP"],["email","Email"],["expertise","Keahlian"],["status","Status"]]},
 students:{title:"Database Murid",table:"students",fields:[["full_name","Nama lengkap","required"],["gender","Jenis kelamin","student-gender"],["education_level","Jenjang pendidikan","education"],["school_name","Sekolah"],["guardian_name","Nama orang tua/wali"],["guardian_phone","Telepon wali"],["address","Alamat"],["status","Status","student-status"]]},
 programs:{title:"Program Belajar",table:"programs",fields:[["program_name","Nama program","required"],["education_level","Jenjang","education"],["description","Deskripsi"],["price","Biaya","number"],["status","Status"]]},
 classes:{title:"Kelas & Jadwal",table:"classes",fields:[["student_id","Murid","select:students:id:full_name"],["subject","Mata Pelajaran","class-subject"],["class_grade","Kelas","class-grade"],["group_size","Jumlah murid kelompok","group-size"],["class_day","Hari","class-day"],["status","Status"]]},
 tutor_students:{title:"Penugasan Tutor per Murid",table:"tutor_students",fields:[["student_id","Murid","select:students:id:full_name"],["tutor_id","Tentor","select:tutors:id:full_name"]]},
 class_students:{title:"Pendaftaran Murid ke Kelas",table:"class_students",fields:[["class_id","Kelas","select:classes:id:class_name"],["student_id","Murid","select:students:id:full_name"],["joined_at","Tanggal bergabung","date"],["status","Status"]]},
 schedules:{title:"Jadwal Kelas",table:"schedules",fields:[["class_id","Kelas","select:classes:id:class_name"],["subject","Mata pelajaran","subject"],["day_of_week","Hari (0 Minggu – 6 Sabtu)","number"],["start_time","Jam mulai","time"],["end_time","Jam selesai","time"],["duration_minutes","Durasi per pertemuan","duration"],["location","Lokasi"]] },
 student_packages:{title:"Paket Pertemuan Murid",table:"student_packages",fields:[["student_id","Murid","select:students:id:full_name"],["tutor_id","Tentor","select:tutors:id:full_name"],["subject","Mata pelajaran","subject"],["package_meetings","Jumlah pertemuan","package-count"],["price","Harga paket (Rp)","number"],["purchased_at","Tanggal Pembayaran","date"],["expires_at","Tanggal berakhir","date"],["status","Status paket","package-status"],["notes","Catatan"]]},
 invoices:{title:"Tagihan Orang Tua",table:"invoices",fields:[["student_id","Murid","select:students:id:full_name"],["package_id","Paket","select:student_packages:id:subject"],["invoice_number","Nomor tagihan","required"],["amount","Jumlah tagihan (Rp)","number"],["due_date","Jatuh tempo","date"],["status","Status","invoice-status"],["notes","Catatan"]]},
 payments:{title:"Pembayaran",table:"payments",fields:[["student_id","Murid / Tagihan","select:students:id:full_name"],["amount","Jumlah pembayaran (Rp)","number"],["payment_date","Tanggal pembayaran","date"],["payment_method","Metode pembayaran"],["reference","Referensi"],["notes","Catatan"]]},
 expenses:{title:"Pengeluaran",table:"expenses",fields:[["category","Kategori","required"],["description","Keterangan","required"],["amount","Jumlah (Rp)","number"],["expense_date","Tanggal","date"],["paid_to","Dibayarkan kepada"],["notes","Catatan"]]}
};
async function loadSession(expectedRole=null){
 const {data:{session}}=await db.auth.getSession();if(!session)return;
 const {data:p,error}=await db.from("profiles").select("full_name,role").eq("user_id",session.user.id).single();
 if(error||!p){await db.auth.signOut();$("loginPanel").classList.remove("portal-hidden");loginMessage("Profil belum terdaftar di tabel profiles. Minta admin memeriksanya.");return}
 const actualRole=String(p.role||"").toLowerCase();
 if(expectedRole&&actualRole!==expectedRole){
  await db.auth.signOut();
  $("appPanel").classList.add("portal-hidden");
  $("loginPanel").classList.remove("portal-hidden");
  loginMessage(expectedRole==="admin"?"Akun ini bukan akun Admin. Silakan pilih Login Tentor jika sesuai.":"Akun ini bukan akun Tentor. Silakan pilih Login Admin jika sesuai.");
  return;
 }
 currentUser=session.user;
 $("loginPanel").classList.add("portal-hidden");
 $("appPanel").classList.remove("portal-hidden");
 $("welcome").textContent="Halo, "+(p.full_name||session.user.email);
 $("roleLabel").textContent="Akses: "+actualRole;
 if(actualRole==="admin"){startPortalClock();$("adminPanel").classList.remove("portal-hidden");$("tutorPanel").classList.add("portal-hidden");await renderAdmin();startRealtime("admin")}
 else if(actualRole==="tentor"){startPortalClock();$("tutorPanel").classList.remove("portal-hidden");$("adminPanel").classList.add("portal-hidden");$("todayDate").textContent="Tanggal: "+new Date().toLocaleDateString("id-ID");await loadTutor(session.user.id);initTutorResources();startRealtime("tutor")}
 else {await db.auth.signOut();$("appPanel").classList.add("portal-hidden");$("loginPanel").classList.remove("portal-hidden");loginMessage("Peran akun belum diatur sebagai Admin atau Tentor. Hubungi Admin Bimbel Fun.")}
}
async function loadTutor(uid){
 const {data:t,error}=await db.from("tutors").select("id,full_name").eq("profile_user_id",uid).single();
 if(error||!t){showMessage("Akun belum terhubung dengan data tutors melalui profile_user_id.",true);return}
 tutorRecord=t;
 const {data:assignments,error:assignmentError}=await db.from("class_tutors").select("classes(id,class_name,student_id,class_grade,class_day,group_size,has_group_learning,students(full_name,school_name,address),schedules(id,day_of_week,start_time,end_time,location,duration_minutes,subject,is_active))").eq("tutor_id",t.id).eq("is_active",true);
 if(assignmentError){showMessage("Gagal memuat jadwal: "+assignmentError.message,true);return}
 const dayNames=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
 const directResult=await db.from("tutor_students").select("students(id,full_name,education_level,school_name,address)").eq("tutor_id",t.id);
 const summary=$("tutorAssignmentsSummary");
 if(summary){const classCards=(assignments||[]).map(a=>{const c=a.classes;if(!c)return "";const days=String(c.class_day||"").split(",").map(x=>x.trim()).filter(Boolean).join(", ")||"Jadwal belum diisi";return '<article class="stat-card"><strong>'+esc(c.class_name)+'</strong><span>Kelas: '+esc(c.class_grade||"-")+'</span><span>Hari: '+esc(days)+'</span><span>Kelompok: '+(c.has_group_learning?"Ada":"Tidak ada")+'</span><span>Murid: '+esc(c.students?.full_name||"Kelompok belajar (anggota belum ditentukan)")+'</span><span>Sekolah: '+esc(c.students?.school_name||"-")+'</span><span>Alamat: '+esc(c.students?.address||"-")+'</span></article>'}).join("");const directCards=(directResult.data||[]).map(x=>'<article class="stat-card"><strong>'+esc(x.students?.full_name||"-")+'</strong><span>Penugasan langsung</span><span>Kelas: '+esc(x.students?.education_level||"-")+'</span><span>Sekolah: '+esc(x.students?.school_name||"-")+'</span><span>Alamat: '+esc(x.students?.address||"-")+'</span></article>').join("");summary.innerHTML=classCards+directCards||( '<p class="portal-muted">Belum ada murid atau jadwal yang ditugaskan.</p>');}
 tutorSchedules=(assignments||[]).flatMap(a=>(a.classes?.schedules||[]).map(s=>({...s,class_name:a.classes.class_name,class_id:a.classes.id})));
 const studentSelect=$("tutorStudent"),scheduleSelect=$("tutorSchedule");
 const assignedStudents=new Map();
 (directResult.data||[]).forEach(x=>{if(x.students?.id)assignedStudents.set(x.students.id,x.students)});
 const classIds=(assignments||[]).map(a=>a.classes?.id).filter(Boolean);
 let classStudentLinks=[];
 if(classIds.length){const links=await db.from("class_students").select("class_id,student_id,status,students(id,full_name,education_level,school_name,address)").in("class_id",classIds);if(!links.error)classStudentLinks=links.data||[];}
 tutorSchedules=(assignments||[]).flatMap(a=>{
  const cl=a.classes;if(!cl)return [];
  const linked=classStudentLinks.filter(x=>x.class_id===cl.id&&!["inactive","nonaktif","removed"].includes(String(x.status||"active").toLowerCase())).map(x=>x.students).filter(Boolean);
  const members=linked.length?linked:(cl.student_id&&cl.students?.full_name?[{id:cl.student_id,...cl.students}]:[]);
  members.forEach(st=>{if(st?.id)assignedStudents.set(st.id,st)});
  return (cl.schedules||[]).filter(s=>s.is_active!==false).flatMap(s=>members.map(st=>({...s,class_name:cl.class_name,class_id:cl.id,student_id:st.id,student_name:st.full_name,school_name:st.school_name,student_address:st.address,education_level:st.education_level,has_group_learning:!!cl.has_group_learning})));
 });
 studentSelect.innerHTML='<option value="">Pilih murid terlebih dahulu</option>'+[...assignedStudents.values()].sort((a,b)=>a.full_name.localeCompare(b.full_name,"id")).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.full_name)+'</option>').join("");
 scheduleSelect.innerHTML='<option value="">Pilih murid dahulu</option>';scheduleSelect.disabled=true;
 selectedScheduleId=null;
 studentSelect.onchange=async()=>{
  selectedScheduleId=null;
  const sid=studentSelect.value;
  const matches=tutorSchedules.filter(s=>s.student_id===sid);
  scheduleSelect.disabled=!sid;
  scheduleSelect.innerHTML='<option value="">'+(sid?(matches.length?'Pilih jadwal/pertemuan':'Belum ada jadwal untuk murid ini'):'Pilih murid dahulu')+'</option>'+
   matches.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.class_name)+' — '+esc(dayNames[s.day_of_week]||"")+' ('+esc(s.duration_minutes||60)+' menit)</option>').join("");
  $("tutorSubject").value="";
  
  $("checkInBtn").disabled=true;$("checkOutBtn").disabled=true;
  await refreshTutorAttendance();
 };
 scheduleSelect.onchange=async()=>{selectedScheduleId=scheduleSelect.value||null;await loadTutorAttendanceOptions();await refreshTutorAttendance()};
 await loadTutorAttendanceOptions();
 $("checkInBtn").disabled=true;$("checkOutBtn").disabled=true;
 await refreshTutorAttendance();
 await loadTutorHistory();
 await loadTutorAttendanceRequests();
}
async function loadTutorAttendanceOptions(){
 const s=tutorSchedules.find(x=>x.id===selectedScheduleId);
 const studentSelect=$("tutorStudent"),subjectSelect=$("tutorSubject");
 const addressDisplay=$("teachingAddressDisplay");
 const address=String(s?.student_address||"").trim();
 if(addressDisplay)addressDisplay.textContent=s?(address?"Alamat tempat mengajar: "+address:"Alamat rumah murid belum diisi. Minta Admin melengkapinya di menu Murid."):"Pilih murid dan jadwal untuk melihat alamat tempat mengajar.";
 const countWrap=$("groupStudentCountWrap");if(countWrap)countWrap.classList.toggle("portal-hidden",!s?.has_group_learning);if(!s?.has_group_learning){const count=$("groupStudentCount");if(count)count.value=""}
 if(!s)return
 studentSelect.value=s.student_id;
 subjectSelect.value=s.subject||"";


}

async function loadTutorAttendanceRequests(){
 const body=$("tutorAttendanceRequests");if(!body||!tutorRecord)return;
 const {data,error}=await db.from("attendance_requests").select("id,missed_date,reason,status,admin_note,check_in_time,check_out_time,created_at,reviewed_at,completed_at,students(full_name),schedules(subject,day_of_week)").eq("tutor_id",tutorRecord.id).order("created_at",{ascending:false}).limit(30);
 const labels={pending:"Menunggu Persetujuan",approved:"Disetujui",rejected:"Ditolak",completed:"Selesai"};
 body.innerHTML=error?'<tr><td colspan="6">'+esc(error.message)+'</td></tr>':data?.length?data.map(r=>'<tr><td>'+esc(r.missed_date)+'</td><td>'+esc(r.students?.full_name||"-")+'</td><td>'+esc(r.schedules?.subject||"-")+'</td><td>'+esc((r.check_in_time||"-")+" – "+(r.check_out_time||"-"))+'</td><td>'+esc(labels[r.status]||r.status)+'</td><td>'+esc(r.admin_note||"-")+'</td></tr>').join(""):'<tr><td colspan="6">Belum ada pengajuan presensi.</td></tr>';
 const outstanding=(data||[]).filter(r=>r.status==="approved"&&(!r.check_in_time||!r.check_out_time));
 const modal=$("tutorAttendanceReminder");
 const list=$("tutorAttendanceReminderList");
 if(!modal||!list)return;
 if(!outstanding.length){modal.hidden=true;return;}
 list.innerHTML=outstanding.map(r=>'<form class="bf-attendance-reminder-item" data-reminder-request="'+esc(r.id)+'"><div><strong>'+esc(r.students?.full_name||"Murid")+'</strong><span>'+esc(new Date(r.missed_date+"T12:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}))+' · '+esc(r.schedules?.subject||"")+'</span></div><p>Pengajuan Anda sudah disetujui Admin. Mohon lengkapi jam mengajar yang sebenarnya.</p><div class="bf-reminder-times"><label>Jam masuk<input type="time" name="check_in_time" value="'+esc(r.check_in_time||"")+'" required></label><label>Jam selesai<input type="time" name="check_out_time" value="'+esc(r.check_out_time||"")+'" required></label></div><button class="portal-btn" type="submit">Simpan Jam Mengajar</button><p class="bf-reminder-message" role="status"></p></form>').join("");
 modal.hidden=false;
 list.querySelectorAll("form[data-reminder-request]").forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();
  const checkIn=form.elements.check_in_time.value,checkOut=form.elements.check_out_time.value;
  const message=form.querySelector(".bf-reminder-message"),button=form.querySelector('button[type="submit"]');
  if(!checkIn||!checkOut||checkOut<=checkIn){message.textContent="Jam selesai harus setelah jam masuk.";return;}
  button.disabled=true;message.textContent="Menyimpan...";
  const {data:updated,error:updateError}=await db.from("attendance_requests").update({check_in_time:checkIn,check_out_time:checkOut}).eq("id",form.dataset.reminderRequest).eq("tutor_id",tutorRecord.id).eq("status","approved").select("id").maybeSingle();
  button.disabled=false;
  if(updateError||!updated){message.textContent="Belum berhasil disimpan: "+(updateError?.message||"Pengajuan tidak lagi berstatus Disetujui.");return;}
  message.textContent="Jam berhasil disimpan. Admin dapat memproses pencatatan presensi.";
  await loadTutorAttendanceRequests();
 });
}
async function submitAttendanceRequest(e){
 e.preventDefault();
 if(!tutorRecord||!selectedScheduleId||!$("tutorStudent").value){showMessage("Pilih murid dan jadwal terlebih dahulu.",true);return}
 const schedule=tutorSchedules.find(x=>x.id===selectedScheduleId);
 const date=String($("missedAttendanceDate").value||"");
 const reason=String($("missedAttendanceReason").value||"").trim();
 if(!date||!reason){showMessage("Isi tanggal presensi yang terlewat dan alasannya.",true);return}
 if(date>=today()){showMessage("Pengajuan hanya untuk tanggal yang sudah terlewat.",true);return}
 const dayOfWeek=new Date(date+"T12:00:00").getDay();
 if(Number(schedule?.day_of_week)!==dayOfWeek){showMessage("Tanggal yang dipilih bukan hari jadwal murid ini.",true);return}
 const checkIn=String($("missedAttendanceCheckIn").value||""),checkOut=String($("missedAttendanceCheckOut").value||"");
 if(!checkIn||!checkOut||checkOut<=checkIn){showMessage("Isi jam mulai dan jam selesai. Jam selesai harus setelah jam mulai.",true);return}
 const button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;
 const {error}=await db.from("attendance_requests").insert({tutor_id:tutorRecord.id,student_id:$("tutorStudent").value,schedule_id:selectedScheduleId,missed_date:date,reason,check_in_time:checkIn,check_out_time:checkOut,status:"pending"});
 button.disabled=false;
 if(error){showMessage(error.message.includes("duplicate")?"Pengajuan untuk jadwal dan tanggal tersebut sudah tercatat.":error.message,true);return}
 $("attendanceRequestForm").reset();showMessage("Pengajuan berhasil dikirim. Admin dapat memeriksanya melalui menu Pengajuan Presensi.");
 await loadTutorAttendanceRequests();
}

async function loadTutorHistory(){
 const {data:history,error}=await db.from("attendance_records").select("attendance_date,check_in,check_out,status,subject,student_name_snapshot,class_name_snapshot,duration_minutes_snapshot,schedule_day_snapshot,students(full_name),schedule_id,schedules(duration_minutes,classes(class_name))").eq("tutor_id",tutorRecord.id).order("attendance_date",{ascending:false}).limit(60);
 const body=$("tutorAttendanceHistory");if(!body)return;
 body.innerHTML=error?'<tr><td colspan="9">'+esc(error.message)+'</td></tr>':history?.length?history.map(x=>'<tr><td>'+esc(x.attendance_date)+'</td><td>'+esc(x.class_name_snapshot||x.schedules?.classes?.class_name||"-")+'</td><td>'+esc(x.student_name_snapshot||x.students?.full_name||"-")+'</td><td>'+esc(x.subject||"-")+'</td><td>'+timeText(x.check_in)+'</td><td>'+timeText(x.check_out)+'</td><td>'+esc(x.duration_minutes_snapshot||x.schedules?.duration_minutes||"-")+' menit</td><td>'+esc(x.status)+'</td></tr>').join(""):'<tr><td colspan="8">Belum ada riwayat presensi.</td></tr>';
}
function tutorScheduleMatchesToday(schedule){
 return !!schedule && Number(schedule.day_of_week)===new Date().getDay();
}
async function refreshTutorAttendance(){
 const state=$("attendanceState");
 if(!selectedScheduleId){state.textContent=tutorSchedules.length?"Pilih jadwal untuk melakukan presensi.":"Belum ada jadwal kelas yang ditugaskan kepada Anda."; $("checkInBtn").disabled=true;$("checkOutBtn").disabled=true;return}
 const selectedStudentId=$("tutorStudent").value;
 if(!selectedStudentId){state.textContent="Pilih murid terlebih dahulu untuk melihat status presensi."; $("checkInBtn").disabled=true;$("checkOutBtn").disabled=true;return}
 const s=tutorSchedules.find(x=>x.id===selectedScheduleId);
 const matchesToday=tutorScheduleMatchesToday(s);
 const {data:r,error}=await db.from("attendance_records").select("*").eq("tutor_id",tutorRecord.id).eq("schedule_id",selectedScheduleId).eq("student_id",selectedStudentId).eq("attendance_date",today()).maybeSingle();
 if(error){showMessage(error.message,true);return}
 if(!matchesToday){
  const dayNames=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
  state.textContent="Jadwal murid ini adalah hari "+(dayNames[s?.day_of_week]||"yang ditentukan")+". Presensi hanya dapat dilakukan pada hari jadwal. Jika terlewat, kirim pengajuan melalui formulir Pengajuan Presensi.";
  $("checkInBtn").disabled=true;
  $("checkOutBtn").disabled=!r?.check_in||!!r?.check_out;
  return;
 }
 state.textContent="Durasi jadwal: "+(s?.duration_minutes||60)+" menit. "+(r?"Masuk: "+timeText(r.check_in)+" | Pulang: "+timeText(r.check_out):"Belum presensi pertemuan ini.");
 $("checkInBtn").disabled=!!r?.check_in;
 $("checkOutBtn").disabled=!r?.check_in||!!r?.check_out;
}
function startRealtime(role){
 if(realtimeChannel)db.removeChannel(realtimeChannel);
 const tables=["tutors","students","programs","classes","class_tutors","tutor_students","class_students","schedules","attendance_records","attendance_requests","invoices","payments","expenses"];
 realtimeChannel=db.channel("bimbelfun-live-updates");
 for(const table of tables)realtimeChannel=realtimeChannel.on("postgres_changes",{event:"*",schema:"public",table},async()=>{
  if(role==="admin"){await renderAdmin();return}
  if(["class_tutors","tutor_students","class_students","schedules","tutors","students","classes"].includes(table)){await loadTutor(currentUser.id);return}
  if(table==="attendance_records"){await refreshTutorAttendance();await loadTutorHistory()}
  if(table==="attendance_requests"){await loadTutorAttendanceRequests()}
 });
 realtimeChannel.subscribe();
}
async function countRows(table){const {count,error}=await db.from(table).select("*",{count:"exact",head:true});return error?"-":count}
async function loadMonthlyReports(selectedMonth=null){
 const root=$("adminContent"),now=new Date(),currentMonth=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0"),month=selectedMonth||currentMonth;
 const [year,monthNo]=month.split("-").map(Number),start=month+"-01",end=new Date(year,monthNo,1),endText=end.getFullYear()+"-"+String(end.getMonth()+1).padStart(2,"0")+"-01",previous=month<currentMonth;
 const monthOptions=Array.from({length:24},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-i,1),v=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");return '<option value="'+v+'" '+(v===month?"selected":"")+'>'+d.toLocaleDateString("id-ID",{month:"long",year:"numeric"})+'</option>'}).join("");
 root.innerHTML='<div class="portal-head"><div><h2>Laporan Bulanan Bimbel Fun</h2><p class="portal-muted">Rekap otomatis keuangan dan presensi berdasarkan bulan yang dipilih.</p></div><span class="report-period '+(previous?"archived":"current")+'">'+(previous?"Arsip bulan selesai":"Periode berjalan")+'</span></div><div class="report-toolbar"><label>Pilih bulan<select id="reportMonth">'+monthOptions+'</select></label><div class="portal-actions"><button id="printMonthlyReport" class="portal-btn" type="button">Cetak laporan</button><button id="downloadMonthlyReport" class="small-btn" type="button">Unduh CSV</button></div></div><div id="reportStats" class="admin-stats"><div class="stat-card">Memuat laporan...</div></div><section class="report-section"><h3>Rekap Keuangan</h3><div class="report-table-wrap"><table class="portal-table"><thead><tr><th>Tanggal</th><th>Murid</th><th>Nomor Invoice</th><th>Pemasukan</th></tr></thead><tbody id="reportPaymentRows"><tr><td colspan="4">Memuat...</td></tr></tbody></table></div><div class="report-table-wrap"><table class="portal-table"><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Pengeluaran</th></tr></thead><tbody id="reportExpenseRows"><tr><td colspan="3">Memuat...</td></tr></tbody></table></div></section><section class="report-section"><h3>Rekap Presensi</h3><div class="report-table-wrap"><table class="portal-table"><thead><tr><th>Tanggal</th><th>Tentor</th><th>Murid</th><th>Mapel</th><th>Masuk</th><th>Pulang</th><th>Status</th></tr></thead><tbody id="reportAttendanceRows"><tr><td colspan="7">Memuat...</td></tr></tbody></table></div><div id="reportTutorSummary" class="admin-stats"></div></section><p class="portal-muted report-footnote">Arsip bulan sebelumnya dihitung dari transaksi dan presensi pada periode tersebut. Jika Admin memperbaiki data sumber, rekap arsip ikut diperbarui tanpa menghapus riwayat.</p>';
 $("reportMonth").onchange=e=>loadMonthlyReports(e.target.value);
 $("printMonthlyReport").onclick=()=>window.print();
 const [payments,expenses,attendance]=await Promise.all([
  db.from("payments").select("id,amount,payment_date,invoices(invoice_number,students(full_name))").gte("payment_date",start).lt("payment_date",endText).order("payment_date"),
  db.from("expenses").select("id,amount,expense_date,category,description").gte("expense_date",start).lt("expense_date",endText).order("expense_date"),
  db.from("attendance_records").select("id,attendance_date,check_in,check_out,status,subject,student_name_snapshot,students(full_name),tutors(full_name)").gte("attendance_date",start).lt("attendance_date",endText).order("attendance_date")
 ]);
 if(payments.error||expenses.error||attendance.error){root.querySelector("#reportStats").innerHTML='<div class="stat-card"><span>Gagal memuat laporan</span><strong>'+esc((payments.error||expenses.error||attendance.error).message)+'</strong></div>';return}
 const paid=payments.data||[],costs=expenses.data||[],records=attendance.data||[],income=paid.reduce((n,x)=>n+Number(x.amount||0),0),expenseTotal=costs.reduce((n,x)=>n+Number(x.amount||0),0),present=records.filter(x=>String(x.status||"").toLowerCase()==="hadir").length,absent=records.length-present;
 $("reportStats").innerHTML='<div class="stat-card"><span>Total Pemasukan</span><strong>Rp '+income.toLocaleString("id-ID")+'</strong><small>'+paid.length+' transaksi</small></div><div class="stat-card"><span>Total Pengeluaran</span><strong>Rp '+expenseTotal.toLocaleString("id-ID")+'</strong><small>'+costs.length+' transaksi</small></div><div class="stat-card"><span>Saldo Bersih</span><strong>Rp '+(income-expenseTotal).toLocaleString("id-ID")+'</strong></div><div class="stat-card"><span>Total Pertemuan</span><strong>'+records.length+'</strong><small>'+present+' hadir · '+absent+' status lainnya</small></div>';
 $("reportPaymentRows").innerHTML=paid.length?paid.map(x=>'<tr><td>'+esc(x.payment_date)+'</td><td>'+esc(x.invoices?.students?.full_name||"-")+'</td><td>'+esc(x.invoices?.invoice_number||"-")+'</td><td>Rp '+Number(x.amount||0).toLocaleString("id-ID")+'</td></tr>').join(""):'<tr><td colspan="4">Tidak ada pemasukan pada periode ini.</td></tr>';
 $("reportExpenseRows").innerHTML=costs.length?costs.map(x=>'<tr><td>'+esc(x.expense_date)+'</td><td>'+esc(x.category||x.description||"-")+' — '+esc(x.description||"")+'</td><td>Rp '+Number(x.amount||0).toLocaleString("id-ID")+'</td></tr>').join(""):'<tr><td colspan="3">Tidak ada pengeluaran pada periode ini.</td></tr>';
 $("reportAttendanceRows").innerHTML=records.length?records.map(x=>'<tr><td>'+esc(x.attendance_date)+'</td><td>'+esc(x.tutors?.full_name||"-")+'</td><td>'+esc(x.student_name_snapshot||x.students?.full_name||"-")+'</td><td>'+esc(x.subject||"-")+'</td><td>'+timeText(x.check_in)+'</td><td>'+timeText(x.check_out)+'</td><td>'+esc(x.status||"-")+'</td></tr>').join(""):'<tr><td colspan="7">Belum ada presensi pada periode ini.</td></tr>';
 const tutorCounts=new Map();records.forEach(x=>{const name=x.tutors?.full_name||"Tentor";tutorCounts.set(name,(tutorCounts.get(name)||0)+1)});
 $("reportTutorSummary").innerHTML=[...tutorCounts].sort((a,b)=>a[0].localeCompare(b[0],"id")).map(([name,count])=>'<div class="stat-card"><span>'+esc(name)+'</span><strong>'+count+' pertemuan</strong></div>').join("")||'<p class="portal-muted">Belum ada presensi tentor.</p>';
 $("downloadMonthlyReport").onclick=()=>{const rows=[["Jenis","Tanggal","Nama/Keterangan","Referensi","Jumlah"],...paid.map(x=>["Pemasukan",x.payment_date,x.invoices?.students?.full_name||"",x.invoices?.invoice_number||"",x.amount]),...costs.map(x=>["Pengeluaran",x.expense_date,x.description||x.category||"","",x.amount]),...records.map(x=>["Presensi",x.attendance_date,x.tutors?.full_name||"",x.student_name_snapshot||x.students?.full_name||"",x.status])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Laporan-Bimbel-Fun-"+month+".csv";a.click();URL.revokeObjectURL(url)};
}
async function loadAdminBannerManager(){
 const root=$("adminBannerManager");if(!root)return;
 root.innerHTML='<h3>Banner Pintar & Hari Penting</h3><p class="portal-muted">Tulis pengumuman, pilih sasaran dan jadwal. Website akan menyusun desain banner otomatis tanpa perlu mengunggah gambar.</p><label class="portal-inline-check"><input type="checkbox" id="adminNationalCalendarToggle" checked> Aktifkan kalender otomatis hari nasional dan hari besar keagamaan Indonesia</label><p class="portal-muted">Kalender hari penting tetap berjalan terpisah dari banner pengumuman.</p><form id="adminBannerForm" class="admin-form bf-smart-banner-form"><input type="hidden" name="banner_id"><label>Judul banner<input name="title" maxlength="120" required placeholder="Contoh: Selamat Datang, Tentor Bimbel Fun!"></label><label>Isi pengumuman<textarea name="message" maxlength="500" rows="3" required placeholder="Tuliskan pengumuman yang ingin disampaikan..."></textarea></label><div class="admin-form"><label>Gaya banner<select name="banner_type"><option value="info">Lembut & informatif</option><option value="celebration">Ceria & perayaan</option><option value="important">Penting</option></select></label><label>Tampilkan kepada<select name="audience"><option value="tutor">Tentor saja</option><option value="public">Publik saja</option><option value="all">Semua (Publik, Admin & Tentor)</option></select></label></div><div class="admin-form"><label>Mulai tampil<input name="start_at" type="datetime-local" required></label><label>Berakhir<input name="end_at" type="datetime-local" required></label></div><div class="bf-smart-banner-preview-wrap"><div class="bf-smart-banner-preview-label">Pratinjau desain otomatis</div><div id="adminBannerPreview" class="bf-smart-banner-preview bf-banner-info"><span class="bf-smart-banner-icon" aria-hidden="true">✦</span><div><strong>Judul banner akan tampil di sini</strong><p>Pratinjau isi pengumuman akan tampil di sini.</p><small>MAKE LEARNING FUN</small></div></div></div><div class="bf-smart-banner-actions"><button class="portal-btn" type="submit">Terbitkan Banner</button><button class="small-btn" type="button" id="adminBannerReset">Kosongkan Form</button></div><p id="adminBannerMessage" class="portal-muted" role="status"></p></form><div id="adminBannerRows">Memuat daftar banner...</div>';
 const calendarToggle=$("adminNationalCalendarToggle");
 const {data:calendarSettings,error:calendarSettingsError}=await db.from("site_banner_settings").select("national_calendar_enabled").eq("id",true).maybeSingle();
 if(calendarSettingsError){calendarToggle.disabled=true;calendarToggle.parentElement.insertAdjacentHTML("afterend",'<p class="portal-muted">Pengaturan kalender otomatis belum tersedia. Jalankan migrasi kalender hari nasional terlebih dahulu.</p>');}
 else if(calendarSettings)calendarToggle.checked=calendarSettings.national_calendar_enabled!==false;
 calendarToggle.onchange=async()=>{calendarToggle.disabled=true;const saved=await db.from("site_banner_settings").upsert({id:true,national_calendar_enabled:calendarToggle.checked,updated_at:new Date().toISOString()},{onConflict:"id"});calendarToggle.disabled=false;if(saved.error){alert("Gagal menyimpan pengaturan kalender: "+saved.error.message);calendarToggle.checked=!calendarToggle.checked;return;}window.dispatchEvent(new Event("bimbelfun-banner-updated"));};
 const form=$("adminBannerForm"),rows=$("adminBannerRows"),preview=$("adminBannerPreview");
 const localInputValue=date=>{const d=new Date(date);const pad=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes());};
 const escapePreview=v=>esc(v).replace(/\n/g,"<br>");
 const updatePreview=()=>{const title=form.elements.title.value.trim()||"Judul banner akan tampil di sini",message=form.elements.message.value.trim()||"Pratinjau isi pengumuman akan tampil di sini.",type=form.elements.banner_type.value;preview.className="bf-smart-banner-preview bf-banner-"+type;preview.innerHTML='<span class="bf-smart-banner-icon" aria-hidden="true">'+(type==="celebration"?"✦":type==="important"?"!":"✧")+'</span><div><strong>'+escapePreview(title)+'</strong><p>'+escapePreview(message)+'</p><small>MAKE LEARNING FUN · BIMBEL FUN</small></div>';};
 const resetForm=()=>{form.reset();form.elements.banner_id.value="";form.elements.banner_type.value="info";form.elements.audience.value="tutor";const now=new Date(),later=new Date(now.getTime()+24*60*60*1000);form.elements.start_at.value=localInputValue(now);form.elements.end_at.value=localInputValue(later);form.querySelector('button[type="submit"]').textContent="Terbitkan Banner";$("adminBannerMessage").textContent="";updatePreview();};
 form.addEventListener("input",updatePreview);form.addEventListener("change",updatePreview);
 $("adminBannerReset").onclick=resetForm;
 resetForm();
 const {data,error}=await db.from("site_banners").select("id,title,message,banner_type,audience,start_at,end_at,is_active").order("created_at",{ascending:false}).limit(50);
 if(error){rows.textContent="Belum dapat memuat banner: "+error.message;return;}
 const audienceName={tutor:"Tentor",public:"Publik",all:"Semua"};
 const formatDate=v=>v?new Date(v).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}):"-";
 rows.innerHTML=(data||[]).length?'<div style="overflow:auto"><table class="portal-table"><thead><tr><th>Judul</th><th>Tujuan</th><th>Periode tayang</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+data.map(x=>'<tr><td>'+esc(x.title)+'</td><td>'+audienceName[x.audience]+'</td><td>'+esc(formatDate(x.start_at))+'<br>s.d. '+esc(formatDate(x.end_at))+'</td><td>'+(x.is_active?"Aktif":"Nonaktif")+'</td><td><button class="small-btn" data-edit-banner="'+x.id+'">Edit</button> <button class="small-btn" data-toggle-banner="'+x.id+'">'+(x.is_active?"Nonaktifkan":"Aktifkan")+'</button> <button class="small-btn danger" data-delete-banner="'+x.id+'">Hapus</button></td></tr>').join("")+'</tbody></table></div>':'<p class="portal-muted">Belum ada banner.</p>';
 form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),payload=Object.fromEntries(fd.entries()),id=payload.banner_id;delete payload.banner_id;if(payload.end_at<=payload.start_at){$("adminBannerMessage").textContent="Waktu akhir harus setelah waktu mulai.";return;}const start=new Date(payload.start_at),end=new Date(payload.end_at);if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())){$("adminBannerMessage").textContent="Periksa kembali tanggal dan jam tayang.";return;}payload.start_date=payload.start_at.slice(0,10);payload.end_date=payload.end_at.slice(0,10);payload.start_at=start.toISOString();payload.end_at=end.toISOString();payload.created_by=currentUser.id;const button=form.querySelector('button[type="submit"]');button.disabled=true;$("adminBannerMessage").textContent=id?"Menyimpan perubahan...":"Menerbitkan banner...";const result=id?await db.from("site_banners").update(payload).eq("id",id):await db.from("site_banners").insert(payload);button.disabled=false;if(result.error){$("adminBannerMessage").textContent="Gagal menyimpan: "+result.error.message;return;}window.dispatchEvent(new Event("bimbelfun-banner-updated"));await loadAdminBannerManager();};
 rows.querySelectorAll("[data-edit-banner]").forEach(b=>b.onclick=()=>{const item=data.find(x=>x.id===b.dataset.editBanner);if(!item)return;form.elements.banner_id.value=item.id;form.elements.title.value=item.title;form.elements.message.value=item.message;form.elements.banner_type.value=item.banner_type;form.elements.audience.value=item.audience;form.elements.start_at.value=localInputValue(item.start_at);form.elements.end_at.value=localInputValue(item.end_at);form.querySelector('button[type="submit"]').textContent="Simpan Perubahan";$("adminBannerMessage").textContent="Mengedit banner: "+item.title;updatePreview();form.scrollIntoView({behavior:"smooth",block:"start"});});
 rows.querySelectorAll("[data-toggle-banner]").forEach(b=>b.onclick=async()=>{const item=data.find(x=>x.id===b.dataset.toggleBanner);if(!item)return;const result=await db.from("site_banners").update({is_active:!item.is_active}).eq("id",item.id);if(result.error)alert(result.error.message);else{window.dispatchEvent(new Event("bimbelfun-banner-updated"));await loadAdminBannerManager();}});
 rows.querySelectorAll("[data-delete-banner]").forEach(b=>b.onclick=async()=>{if(!confirm("Hapus banner ini?"))return;const result=await db.from("site_banners").delete().eq("id",b.dataset.deleteBanner);if(result.error)alert(result.error.message);else{window.dispatchEvent(new Event("bimbelfun-banner-updated"));await loadAdminBannerManager();}});
}
async function renderAdmin(){
 const root=$("adminContent");
 if(currentView==="dashboard"){
  root.innerHTML='<div class="admin-dashboard-heading"><div><h2>Ringkasan Data</h2><p id="adminDateTime" class="portal-muted admin-date-time"></p></div></div><div id="siteBannerHost"></div><div class="admin-stats" id="stats">Memuat...</div><section id="adminBannerManager" class="portal-panel report-note"></section><p class="portal-muted">Pilih menu di atas untuk mengelola data. Pastikan data awal sudah dimasukkan.</p>';
   if(window.BimbelFunRefreshBanner)window.BimbelFunRefreshBanner();
  const names=[["Tentor","tutors"],["Murid","students"],["Program","programs"],["Kelas","classes"],["Jadwal","schedules"],["Tutor per Murid","tutor_students"],["Presensi","attendance_records"],["Tagihan","invoices"],["Pembayaran","payments"],["Pengeluaran","expenses"]];
  const counts=await Promise.all(names.map(x=>countRows(x[1])));await loadAdminBannerManager();
  $("stats").innerHTML=names.map((x,i)=>'<div class="stat-card"><span>'+x[0]+'</span><strong>'+counts[i]+'</strong></div>').join("");
  const [inv,pay,exp]=await Promise.all([db.from("invoices").select("amount"),db.from("payments").select("amount"),db.from("expenses").select("amount")]);
  if(!inv.error&&!pay.error&&!exp.error){
   const totalBilled=(inv.data||[]).reduce((a,x)=>a+Number(x.amount||0),0);
   const income=(pay.data||[]).reduce((a,x)=>a+Number(x.amount||0),0);
   const costs=(exp.data||[]).reduce((a,x)=>a+Number(x.amount||0),0);
   $("stats").insertAdjacentHTML("afterend",'<div class="admin-stats"><div class="stat-card"><span>Total Tagihan</span><strong>Rp '+totalBilled.toLocaleString("id-ID")+'</strong></div><div class="stat-card"><span>Pembayaran Masuk</span><strong>Rp '+income.toLocaleString("id-ID")+'</strong></div><div class="stat-card"><span>Pengeluaran</span><strong>Rp '+costs.toLocaleString("id-ID")+'</strong></div><div class="stat-card"><span>Saldo Kas</span><strong>Rp '+(income-costs).toLocaleString("id-ID")+'</strong></div></div>');
  }
  return;
 }
 if(currentView==="attendance"){await loadAttendanceAdmin();return}
 if(currentView==="attendance_requests"){await loadAttendanceRequestsAdmin();return}
 if(currentView==="reports"){await loadMonthlyReports();return}
 if(currentView==="invoices"){await loadInvoicesAdmin();return}
 const cfg=configs[currentView];if(!cfg)return;
 root.innerHTML='<div class="portal-head"><div><h2>'+cfg.title+'</h2><p class="portal-muted">Tambah, ubah, dan hapus data.</p></div><div class="portal-actions">'+(currentView==="tutors"?'<button id="createTutorAccount" class="portal-btn">+ Buat Akun Login Tentor</button>':'')+'<button id="addRecord" class="portal-btn">+ Tambah Data</button></div></div><div id="createTutorAccountWrap"></div><div id="recordFormWrap"></div><div style="overflow:auto"><table class="portal-table"><thead id="recordHead"></thead><tbody id="recordRows"><tr><td>Memuat...</td></tr></tbody></table></div>';
 $("addRecord").onclick=()=>openRecordForm(cfg);
 if(currentView==="tutors")$("createTutorAccount").onclick=()=>openTutorAccountForm();
 await loadRecords(cfg);
}
async function openTutorAccountForm(){
 const wrap=$("createTutorAccountWrap");
 wrap.innerHTML='<form id="createTutorAccountForm" class="admin-form"><h3>Buat Akun Login Tentor</h3><p class="portal-muted">Buat username dan password khusus. Email hanya untuk data kontak.</p><label>Nama lengkap<input name="full_name" required autocomplete="name"></label><label>Username<input name="username" type="text" required autocomplete="off" placeholder="contoh: olla.bimbelfun" pattern="[A-Za-z0-9._-]{3,30}" title="3–30 karakter: huruf, angka, titik, garis bawah, atau tanda hubung"></label><label>Email kontak<input name="email" type="email" required autocomplete="email"></label><label>Password awal (minimal 8 karakter)<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>Nomor HP<input name="phone" type="tel"></label><label>Keahlian<input name="expertise" type="text"></label><div class="portal-actions"><button class="portal-btn" type="submit">Buat Akun Tentor</button><button class="small-btn" type="button" id="cancelTutorAccount">Batal</button></div><p id="createTutorAccountMessage" class="portal-muted" role="status"></p></form>';
 $("cancelTutorAccount").onclick=()=>{wrap.innerHTML=""};
 $("createTutorAccountForm").onsubmit=async e=>{
  e.preventDefault();
  const form=new FormData(e.currentTarget);
  const payload=Object.fromEntries(form.entries());
  const submit=e.currentTarget.querySelector('button[type="submit"]');
  const message=$("createTutorAccountMessage");
  submit.disabled=true;message.textContent="Membuat akun Tentor...";
  const {data,error}=await db.functions.invoke("admin-create-tutor",{body:payload});
  submit.disabled=false;
  if(error){
   let detail=error.message||"Terjadi kesalahan.";
   try{
    const response=error.context;
    if(response&&typeof response.json==="function"){
     const body=await response.clone().json();
     if(body?.error)detail=body.error+(body?.diagnostic?" — Detail: "+body.diagnostic:"");
     else if(body?.message)detail=body.message;
    }
   }catch{}
   message.textContent="Gagal membuat akun: "+detail;
   return;
  }
  if(data?.error){message.textContent="Gagal membuat akun: "+data.error;return}
  message.textContent="Berhasil! Kode Tentor: "+(data.tutor_code||"-")+". Login Tentor: "+payload.username+" dan password awal.";
  e.currentTarget.reset();
  await loadRecords(configs.tutors);
 };
}
async function loadRecords(cfg){
 if(cfg.table==="payments"){
  const {data,error}=await db.from("payments").select("id,invoice_id,amount,payment_date,payment_method,reference,notes,invoices(id,student_id,invoice_number,amount,due_date,status,students(full_name,guardian_phone))").order("created_at",{ascending:false}).limit(250);
  const head=$("recordHead"),body=$("recordRows");if(error){body.innerHTML='<tr><td>'+esc(error.message)+'</td></tr>';return}
   head.innerHTML="<tr><th>Murid</th><th>No. Invoice</th><th>Jumlah</th><th>Tanggal</th><th>Metode</th><th>Referensi</th><th>Bukti Pembayaran</th><th>WhatsApp Orang Tua</th><th>Aksi</th></tr>";
   body.innerHTML=(data||[]).length?data.map(x=>"<tr><td>"+esc(x.invoices?.students?.full_name||"-")+"</td><td>"+esc(x.invoices?.invoice_number||"-")+"</td><td>Rp "+Number(x.amount||0).toLocaleString("id-ID")+"</td><td>"+esc(x.payment_date||"-")+"</td><td>"+esc(x.payment_method||"-")+"</td><td>"+esc(x.reference||"-")+"</td><td><button class='small-btn' data-receipt-png='"+x.id+"'>Simpan PNG</button> <button class='small-btn' data-receipt-print='"+x.id+"'>Cetak</button></td><td><button class='small-btn' data-wa-payment='"+x.id+"'>WhatsApp</button></td><td><button class='small-btn' data-edit-payment='"+x.id+"'>Edit</button> <button class='small-btn danger' data-delete-payment='"+x.id+"'>Hapus</button></td></tr>").join(""):'<tr><td colspan="9">Belum ada pembayaran.</td></tr>';
   body.querySelectorAll("[data-receipt-png]").forEach(b=>b.onclick=()=>savePaymentReceiptPNG(data.find(x=>x.id===b.dataset.receiptPng)));body.querySelectorAll("[data-receipt-print]").forEach(b=>b.onclick=()=>printPaymentReceipt(data.find(x=>x.id===b.dataset.receiptPrint)));
   body.querySelectorAll("[data-wa-payment]").forEach(b=>b.onclick=()=>{const p=data.find(x=>x.id===b.dataset.waPayment);if(p?.invoices)shareInvoice(p.invoices)});
  body.querySelectorAll("[data-edit-payment]").forEach(b=>{const p=data.find(x=>x.id===b.dataset.editPayment);b.onclick=()=>openRecordForm(cfg,{...p,student_id:p.invoices?.student_id||""})});
  body.querySelectorAll("[data-delete-payment]").forEach(b=>b.onclick=async()=>{const p=data.find(x=>x.id===b.dataset.deletePayment);if(!p)return;if(!confirm("Hapus catatan pembayaran ini? Invoice tetap disimpan dan statusnya akan dikembalikan menjadi belum dibayar jika tidak ada pembayaran lain."))return;const removed=await db.from("payments").delete().eq("id",p.id);if(removed.error){alert("Gagal menghapus pembayaran: "+removed.error.message);return}if(p.invoice_id){const remaining=await db.from("payments").select("id",{count:"exact",head:true}).eq("invoice_id",p.invoice_id);if(!remaining.error&&remaining.count===0){const reset=await db.from("invoices").update({status:"unpaid"}).eq("id",p.invoice_id);if(reset.error){alert("Pembayaran terhapus, tetapi status invoice gagal diperbarui: "+reset.error.message)}}}await loadRecords(cfg)});
  return;
 }
 if(cfg.table==="student_packages"){const {data,error}=await db.from("student_packages").select("id,student_id,tutor_id,subject,package_meetings,used_meetings,price,purchased_at,expires_at,status,notes,students(full_name,education_level,school_name),tutors(full_name)").order("created_at",{ascending:false}).limit(250);const head=$("recordHead"),body=$("recordRows");if(error){body.innerHTML='<tr><td>'+esc(error.message)+'</td></tr>';return}head.innerHTML="<tr><th>Murid</th><th>Kelas</th><th>Sekolah</th><th>Tentor</th><th>Mapel</th><th>Pertemuan</th><th>Harga</th><th>Status</th><th>Aksi</th></tr>";body.innerHTML=(data||[]).map(x=>'<tr><td>'+esc(x.students?.full_name||"-")+'</td><td>'+esc(x.students?.education_level||"-")+'</td><td>'+esc(x.students?.school_name||"-")+'</td><td>'+esc(x.tutors?.full_name||"-")+'</td><td>'+esc(x.subject)+'</td><td>'+Number(x.used_meetings||0)+' / '+Number(x.package_meetings||0)+'</td><td>Rp '+Number(x.price||0).toLocaleString("id-ID")+'</td><td>'+esc(x.status)+'</td><td><button class="small-btn" data-edit="'+x.id+'">Ubah</button> <button class="small-btn danger" data-delete="'+x.id+'">Hapus</button></td></tr>').join("")||'<tr><td colspan="9">Belum ada paket.</td></tr>';body.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openRecordForm(cfg,data.find(x=>x.id===b.dataset.edit)));body.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(confirm("Hapus paket ini?")){const {error}=await db.from("student_packages").delete().eq("id",b.dataset.delete);if(error)alert(error.message);else await loadRecords(cfg)}});return}
 if(cfg.table==="classes"){
  const {data,error}=await db.from("classes").select("id,class_name,student_id,subject,class_grade,package_meetings,class_day,group_size,has_group_learning,education_level,learning_mode,status,students(full_name,address),schedules(id,day_of_week,start_time,end_time,subject,duration_minutes,is_active),class_tutors(tutor_id,is_active,tutors(full_name))").order("class_name");
  const head=$("recordHead"),body=$("recordRows");if(error){body.innerHTML='<tr><td>'+esc(error.message)+'</td></tr>';return}
  head.innerHTML="<tr><th>Tentor</th><th>Murid</th><th>Hari</th><th>Rincian kelas & jadwal</th></tr>";
  const days=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"],dayOrder=new Map(days.map((d,i)=>[d,i])),groups=new Map();
  (data||[]).forEach(r=>{
   const assigned=(r.class_tutors||[]).filter(t=>t.is_active!==false&&t.tutors?.full_name);
   (assigned.length?assigned:[{tutor_id:"unassigned",tutors:{full_name:"Belum ada tentor"}}]).forEach(t=>{
    const key=t.tutor_id||"unassigned";
    if(!groups.has(key))groups.set(key,{name:t.tutors?.full_name||"Belum ada tentor",rows:[],students:new Set(),days:new Set()});
    const g=groups.get(key);g.rows.push(r);if(r.students?.full_name)g.students.add(r.students.full_name);
    String(r.class_day||"").split(",").map(x=>x.trim()).filter(Boolean).forEach(d=>g.days.add(d));
    (r.schedules||[]).filter(x=>x.is_active!==false).forEach(x=>{const d=days[Number(x.day_of_week)];if(d)g.days.add(d)});
   });
  });
  body.innerHTML=groups.size?[...groups.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name,"id")).map(([key,g])=>{
   const dayList=[...g.days].sort((a,b)=>(dayOrder.get(a)??99)-(dayOrder.get(b)??99)).join(", ")||"-",studentList=[...g.students].sort((a,b)=>a.localeCompare(b,"id")).join(", ")||"-";
   const detail=g.rows.map(r=>{const sch=(r.schedules||[]).filter(x=>x.is_active!==false),scheduleText=sch.map(x=>(days[Number(x.day_of_week)]||"-")+" "+String(x.start_time||"").slice(0,5)+"–"+String(x.end_time||"").slice(0,5)+" ("+(x.duration_minutes||60)+" menit)").join("; ")||"Jadwal belum diisi";return '<div class="tutor-student-item"><span>'+esc(r.students?.full_name||r.class_name||"Kelas")+' · '+esc(r.subject||sch.map(x=>x.subject).filter(Boolean).join(", ")||"-")+' · '+esc(r.class_grade||r.education_level||"-")+' · '+esc(scheduleText)+' · Paket '+esc(r.package_meetings?(r.package_meetings+" kali"):"-")+' · Kelompok '+(r.has_group_learning?"Ada":"Tidak ada")+'</span><button class="small-btn" data-edit="'+esc(r.id)+'">Ubah</button></div>'}).join("");
   return '<tr><td>'+esc(g.name)+'</td><td>'+esc(studentList)+'</td><td>'+esc(dayList)+'</td><td><details class="tutor-student-group"><summary>'+g.rows.length+' data kelas/jadwal</summary><div class="tutor-student-list">'+detail+'</div></details></td></tr>';
  }).join(""):'<tr><td colspan="4">Belum ada data jadwal.</td></tr>';
  body.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openRecordForm(cfg,data.find(r=>r.id===b.dataset.edit)));return;
 }
 if(cfg.table==="tutor_students"){const {data,error}=await db.from("tutor_students").select("id,student_id,tutor_id,students(full_name),tutors(full_name)").order("created_at",{ascending:false}).limit(1000);const head=$("recordHead"),body=$("recordRows");if(error){body.innerHTML='<tr><td>'+esc(error.message)+'</td></tr>';return}const grouped=new Map();(data||[]).forEach(x=>{const key=x.tutor_id||"unknown";if(!grouped.has(key))grouped.set(key,{name:x.tutors?.full_name||"Tentor belum diketahui",items:[]});grouped.get(key).items.push(x)});head.innerHTML="<tr><th>Daftar Tentor dan Murid</th></tr>";body.innerHTML=[...grouped.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name,"id")).map(([key,g])=>'<tr><td><details class="tutor-student-group"><summary><strong>'+esc(g.name)+'</strong><span class="tutor-student-count">'+g.items.length+' murid</span></summary><div class="tutor-student-list">'+g.items.sort((a,b)=>String(a.students?.full_name||"").localeCompare(String(b.students?.full_name||""),"id")).map(x=>'<div class="tutor-student-item"><span>'+esc(x.students?.full_name||"-")+'</span><span><button class="small-btn" data-edit="'+x.id+'">Edit</button> <button class="small-btn danger" data-delete="'+x.id+'">Hapus</button></span></div>').join("")+'</div></details></td></tr>').join("")||'<tr><td>Belum ada penugasan.</td></tr>';body.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openRecordForm(cfg,data.find(x=>x.id===b.dataset.edit)));body.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(confirm("Hapus penugasan ini?")){const {error}=await db.from("tutor_students").delete().eq("id",b.dataset.delete);if(error)alert(error.message);else await loadRecords(cfg)}});return}
  const cols=cfg.fields.map(f=>f[0]).join(",")+(cfg.table==="student_packages"?",used_meetings,education_level":"");
 let query=db.from(cfg.table).select("id,"+cols+(cfg.table==="tutors"?",profile_user_id":""));if(["tutors","students"].includes(cfg.table))query=query.order("full_name",{ascending:true});else if(!["class_tutors","class_students"].includes(cfg.table))query=query.order("created_at",{ascending:false});const {data,error}=await query.limit(250);
 const head=$("recordHead"),body=$("recordRows");
 if(error){body.innerHTML='<tr><td>'+esc(error.message)+'</td></tr>';return}
 head.innerHTML="<tr>"+cfg.fields.map(f=>"<th>"+esc(f[1])+"</th>").join("")+(cfg.table==="student_packages"?"<th>Terpakai / Sisa</th>":"")+"<th>Aksi</th></tr>";
 body.innerHTML=data.length?data.map(row=>"<tr>"+cfg.fields.map(f=>"<td>"+esc(f[0]==="class_level"?(row.class_level||row.education_level||"-"):f[0]==="gender"&&String(row.gender||"").toLowerCase().startsWith("laki")?"Laki-Laki":f[0]==="status"&&cfg.table==="students"?(String(row.status||"").toLowerCase()==="off"?"Off":"Active"):row[f[0]])+"</td>").join("")+(cfg.table==="student_packages"?"<td>"+Number(row.used_meetings||0)+" / "+(Number(row.package_meetings)-Number(row.used_meetings||0))+"</td>":"")+'<td><button class="small-btn" data-edit="'+row.id+'">Ubah</button> <button class="small-btn danger" data-delete="'+row.id+'">Hapus</button>'+(cfg.table==="tutors"&&row.profile_user_id?' <button class="small-btn" data-password="'+row.id+'">Ubah Kata Sandi</button>':'')+'</td></tr>').join(""):'<tr><td colspan="'+(cfg.fields.length+1)+'">Belum ada data.</td></tr>';
 body.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openRecordForm(cfg,data.find(r=>r.id===b.dataset.edit)));
 if(cfg.table==="tutors")body.querySelectorAll("[data-password]").forEach(b=>b.onclick=()=>openTutorPasswordForm(data.find(r=>r.id===b.dataset.password)));
 body.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Yakin ingin menghapus data ini?"))return;const {error}=await db.from(cfg.table).delete().eq("id",b.dataset.delete);if(error)alert(error.message);else await loadRecords(cfg)});
}
async function fieldControl(f,value,table){
 const [name,label,type]=f;let inputType=type==="date"?"date":type==="number"?"number":type==="time"?"time":"text";
 if(type==="student-gender")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="">Pilih jenis kelamin</option>'+[["Perempuan","Perempuan"],["Laki-laki","Laki-Laki"]].map(([v,t])=>'<option value="'+v+'" '+(String(value||"").toLowerCase()===v.toLowerCase()?"selected":"")+'>'+t+'</option>').join("")+'</select></label>';
 if(type==="student-status")return '<label>'+esc(label)+'<select name="'+name+'" required>'+[["active","Active"],["off","Off"]].map(([v,t])=>'<option value="'+v+'" '+(["active","aktif"].includes(String(value||"").toLowerCase())&&v==="active"||String(value||"").toLowerCase()===v?"selected":"")+'>'+t+'</option>').join("")+'</select></label>';
 if(type==="class-subject")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="">Pilih mata pelajaran</option>'+["All Mapel","Calistung","English Course","Mengaji","Bilingual"].map(v=>'<option value="'+esc(v)+'" '+(value===v?"selected":"")+' >'+esc(v)+'</option>').join("")+'</select></label>';
  if(type==="class-grade")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="">Pilih kelas</option>'+["PAUD","TK A","TK B",...Array.from({length:6},(_,i)=>"SD Kelas "+(i+1)),...Array.from({length:3},(_,i)=>"SMP Kelas "+(i+7)),...Array.from({length:3},(_,i)=>"SMA Kelas "+(i+10)),"Kelompok Belajar"].map(v=>'<option value="'+esc(v)+'" '+(value===v?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>';
 if(type==="group-size")return '<label>'+esc(label)+'<select name="'+name+'"><option value="">Pilih jumlah murid (opsional)</option>'+[1,2,3,4,5].map(v=>'<option value="'+v+'" '+(Number(value)===v?"selected":"")+'>'+v+' murid</option>').join("")+'</select></label>';
  if(type==="class-day"){const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"],chosen=String(value||"").split(",").map(x=>x.trim());return '<label>'+esc(label)+'<select name="'+name+'" multiple size="5" required>'+days.map(v=>'<option value="'+v+'" '+(chosen.includes(v)?"selected":"")+'>'+v+'</option>').join("")+'</select><small class="portal-muted">Pilih satu atau beberapa hari.</small></label>'}
  if(type==="education")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="">Pilih jenjang</option>'+["PAUD","TK A","TK B",...Array.from({length:6},(_,i)=>"SD KELAS "+(i+1)),...Array.from({length:3},(_,i)=>"SMP KELAS "+(i+7)),...Array.from({length:3},(_,i)=>"SMA KELAS "+(i+10))].map(v=>'<option value="'+esc(v)+'" '+(value===v?"selected":"")+' >'+esc(v)+'</option>').join("")+'</select></label>';
 if(type==="subject")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="">Pilih mata pelajaran</option>'+["Calistung","All Mapel","English Course","Mengaji","Kreativitas","Bilingual"].map(v=>'<option value="'+esc(v)+'" '+(value===v?"selected":"")+' >'+esc(v)+'</option>').join("")+'</select></label>';
 if(type==="package-count")return '<label>'+esc(label)+'<select name="'+name+'" required>'+[4,8,12,16].map(v=>'<option value="'+v+'" '+(Number(value||4)===v?"selected":"")+' >'+v+' pertemuan</option>').join("")+'</select></label>';
 if(type==="package-status"||type==="invoice-status")return '<label>'+esc(label)+'<select name="'+name+'">'+(type==="package-status"?["active","pending","off"]:["unpaid","partial","paid"]).map(v=>'<option value="'+v+'" '+(value===v?"selected":"")+' >'+(v==="active"?"Active":v==="pending"?"Pending":v==="off"?"Off":v)+'</option>').join("")+'</select></label>';
 if(type==="duration")return '<label>'+esc(label)+'<select name="'+name+'" required><option value="60" '+(String(value??60)==="60"?"selected":"")+' >60 menit</option><option value="90" '+(String(value)==="90"?"selected":"")+' >90 menit</option><option value="120" '+(String(value)==="120"?"selected":"")+' >120 menit</option></select></label>';
 if(type?.startsWith("select:")){const [,optionTable,key,textCol]=type.split(":");const {data}=await db.from(optionTable).select(key+","+textCol).order(textCol);return '<label>'+esc(label)+'<select name="'+name+'" '+(table==="classes"&&name==="student_id"?"":"required")+'><option value="">Pilih '+esc(label)+'</option>'+(data||[]).map(o=>'<option value="'+esc(o[key])+'" '+(o[key]===value?"selected":"")+'>'+esc(o[textCol])+'</option>').join("")+'</select></label>'}
 const required=f[2]==="required"||name==="price";const today=new Date();const localToday=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");const fieldValue=name==="purchased_at"?(value||localToday):(value??"");
 return '<label>'+esc(label)+'<input name="'+name+'" type="'+inputType+'" '+(required?"required":"")+' value="'+esc(fieldValue)+'"></label>';
}
async function openClassScheduleForm(cfg,row=null){
 editId=row?.id||null;
 const dayNames={0:"Minggu",1:"Senin",2:"Selasa",3:"Rabu",4:"Kamis",5:"Jumat",6:"Sabtu"};
 const [tutorRows,assignmentRows]=await Promise.all([
  db.from("tutors").select("id,full_name").order("full_name"),
  db.from("tutor_students").select("tutor_id,student_id,students(id,full_name)").limit(1000)
 ]);
 if(tutorRows.error||assignmentRows.error){alert("Gagal memuat pilihan Tentor/Murid: "+(tutorRows.error||assignmentRows.error).message);return}
 const currentTutor=row?.class_tutors?.find(x=>x.is_active!==false)?.tutor_id||null;
 const activeSchedules=(row?.schedules||[]).filter(x=>x.is_active!==false);
 const days=activeSchedules.map(x=>Number(x.day_of_week));
 const fallbackDays=String(row?.class_day||"").split(",").map(x=>Object.keys(dayNames).find(k=>dayNames[k]===x.trim())).filter(Boolean).map(Number);
 const chosenDays=days.length?days:fallbackDays;
 const firstSchedule=activeSchedules[0]||row?.schedules?.[0]||{};
 const subjects=["Calistung","All Mapel","English Course","Bilingual","Mengaji","Kreativitas"];
 const classGrades=["PAUD","TK A","TK B",...Array.from({length:6},(_,i)=>"SD Kelas "+(i+1)),...Array.from({length:3},(_,i)=>"SMP Kelas "+(i+7)),...Array.from({length:3},(_,i)=>"SMA Kelas "+(i+10)),"Kelompok Belajar"];
 const packageMeetings=[4,8,12,16];
 const opts=(items,value,label)=>items.map(x=>'<option value="'+esc(x[value])+'" '+(String(x[value])===String(label)?"selected":"")+'>'+esc(x[label])+'</option>').join("");
 $("recordFormWrap").innerHTML='<form id="recordForm" class="admin-form"><h3>'+(row?"Ubah Kelas & Jadwal":"Tambah Kelas & Jadwal")+'</h3>'+
 '<label>Tentor<select id="classTutor" name="tutor_id" required><option value="">Pilih Tentor</option>'+tutorRows.data.map(t=>'<option value="'+esc(t.id)+'" '+(t.id===currentTutor?"selected":"")+'>'+esc(t.full_name)+'</option>').join("")+'</select></label>'+
 '<label>Murid<select id="classStudent" name="student_id" required><option value="">Pilih Tentor terlebih dahulu</option></select></label>'+
 '<label>Mata Pelajaran<select id="classSubject" name="subject" required><option value="">Pilih mata pelajaran</option>'+subjects.map(v=>'<option value="'+esc(v)+'" '+(v===(row?.subject||"")?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>'+
 '<label>Kelas<select name="class_grade" required><option value="">Pilih kelas</option>'+classGrades.map(v=>'<option value="'+esc(v)+'" '+(v===(row?.class_grade||row?.education_level||"")?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>'+
 '<label>Paket Pertemuan<select name="package_meetings" required>'+packageMeetings.map(v=>'<option value="'+v+'" '+(Number(row?.package_meetings||4)===v?"selected":"")+'>'+v+' kali pertemuan</option>').join("")+'</select></label>'+

 '<label>Kelompok belajar<select name="has_group_learning" required><option value="false" '+(!row?.has_group_learning?"selected":"")+'>Tidak ada</option><option value="true" '+(row?.has_group_learning?"selected":"")+'>Ada</option></select></label>'+
 '<label>Hari belajar (pilih satu atau beberapa)<select id="classDays" name="days" multiple size="5" required>'+Object.entries(dayNames).map(([n,v])=>'<option value="'+n+'" '+(chosenDays.includes(Number(n))?"selected":"")+'>'+v+'</option>').join("")+'</select></label>'+
 '<label>Durasi per pertemuan<select name="duration_minutes" required>'+[60,90,120].map(v=>'<option value="'+v+'" '+(Number(firstSchedule.duration_minutes||60)===v?"selected":"")+'>'+v+' menit</option>').join("")+'</select></label>'+
 '<p class="portal-muted">Admin mengatur hari dan durasi. Jam mulai dan selesai tidak diisi di sini; Tentor mencatat waktu aktual melalui Presensi Masuk dan Presensi Pulang.</p>'+
 '<div class="portal-actions"><button class="portal-btn" type="submit">Simpan</button><button class="small-btn" type="button" id="cancelForm">Batal</button></div></form>';
 const studentSelect=$("classStudent"),tutorSelect=$("classTutor");
 const selectedStudentId=row?.student_id||null;
 async function refreshClassStudents(){
  const tid=tutorSelect.value;
  const eligible=(assignmentRows.data||[]).filter(x=>x.tutor_id===tid&&x.students?.id);
  const unique=[...new Map(eligible.map(x=>[x.students.id,x.students])).values()].sort((a,b)=>a.full_name.localeCompare(b.full_name,"id"));
  if(selectedStudentId&&tid===currentTutor&&!unique.some(x=>x.id===selectedStudentId)){
   const old=await db.from("students").select("id,full_name").eq("id",selectedStudentId).maybeSingle();
   if(old.data)unique.push(old.data);
  }
  studentSelect.innerHTML='<option value="">Pilih murid yang ditugaskan kepada Tentor</option>'+unique.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===(studentSelect.dataset.value||selectedStudentId)?"selected":"")+'>'+esc(x.full_name)+'</option>').join("");
  if(!tid){studentSelect.disabled=true;studentSelect.innerHTML='<option value="">Pilih Tentor terlebih dahulu</option>'}
  else studentSelect.disabled=false;
 }
 tutorSelect.onchange=async()=>{studentSelect.dataset.value="";await refreshClassStudents()};
 studentSelect.onchange=()=>{studentSelect.dataset.value=studentSelect.value};
 $("cancelForm").onclick=()=>{$("recordFormWrap").innerHTML=""};
 await refreshClassStudents();
 if(selectedStudentId)studentSelect.value=selectedStudentId;
 
 $("recordForm").onsubmit=async e=>{
  e.preventDefault();
  const fd=new FormData(e.currentTarget);
  const days=[...$("classDays").selectedOptions].map(o=>Number(o.value));
  const hasGroupLearning=fd.get("has_group_learning")==="true";
  const result=await db.rpc("bimbelfun_admin_save_class_schedule",{
   p_class_id:row?.id||null,
   p_student_id:fd.get("student_id"),
   p_tutor_id:fd.get("tutor_id"),
   p_subject:fd.get("subject"),
   p_class_grade:fd.get("class_grade"),
   p_group_size:null,
   p_days:days,
   p_duration_minutes:Number(fd.get("duration_minutes")),
   p_location:null,
   p_package_id:null
  });
  if(result.error){alert("Gagal menyimpan Kelas & Jadwal: "+result.error.message);return}
  const groupUpdate=await db.from("classes").update({has_group_learning:hasGroupLearning,group_size:null,package_meetings:Number(fd.get("package_meetings"))}).eq("id",result.data);
  if(groupUpdate.error){alert("Jadwal tersimpan, tetapi pilihan Kelompok belajar gagal diperbarui: "+groupUpdate.error.message);return}
  editId=null;$("recordFormWrap").innerHTML="";
  alert("Kelas dan jadwal berhasil disimpan.");
  await loadRecords(cfg);
 };
}

async function openRecordForm(cfg,row=null){
 if(cfg.table==="classes")return openClassScheduleForm(cfg,row);
 editId=row?.id||null;if(cfg.table==="payments")rowForPaymentEdit=row||null;const controls=await Promise.all(cfg.fields.map(f=>fieldControl(f,row?.[f[0]],cfg.table)));
 $("recordFormWrap").innerHTML='<form id="recordForm" class="admin-form"><h3>'+(row?"Ubah Data":"Tambah Data")+'</h3>'+controls.join("")+'<div class="portal-actions"><button class="portal-btn" type="submit">Simpan</button><button class="small-btn" type="button" id="cancelForm">Batal</button></div></form>';
 $("cancelForm").onclick=()=>{$("recordFormWrap").innerHTML=""};
 $("recordForm").onsubmit=async e=>{e.preventDefault();const formData=new FormData(e.target);const values=Object.fromEntries(formData.entries());if(cfg.table==="classes")values.class_day=formData.getAll("class_day").join(", ");for(const k in values)if(values[k]==="")values[k]=null;for(const k in values)if(["price","amount","day_of_week","package_meetings","group_size"].includes(k)&&values[k]!==null)values[k]=Number(values[k]);if(cfg.table==="classes"){let selected=null;if(values.student_id){const result=await db.from("students").select("full_name").eq("id",values.student_id).single();selected=result.data;}values.class_name=selected?.full_name||(values.class_grade==="Kelompok Belajar"?"Kelompok Belajar":"Kelas murid");values.program_id=null;values.education_level=values.class_grade;values.learning_mode="offline";if(values.class_grade!=="Kelompok Belajar")values.group_size=null;}if(cfg.table==="student_packages"){values.class_id=null;}if(cfg.table==="student_packages"&&values.created_by===undefined)values.created_by=currentUser.id;if(cfg.table==="invoices"&&values.created_by===undefined)values.created_by=currentUser.id;if(cfg.table==="payments"&&values.recorded_by===undefined)values.recorded_by=currentUser.id;if(cfg.table==="expenses"&&values.created_by===undefined)values.created_by=currentUser.id;if(cfg.table==="payments"&&editId){const paymentId=editId,studentId=values.student_id;delete values.student_id;delete values.recorded_by;const oldInvoice=rowForPaymentEdit?.invoices;const invoiceId=rowForPaymentEdit?.invoice_id;if(!invoiceId){alert("Invoice terkait tidak ditemukan. Pembayaran tidak diubah.");return}const invoiceUpdate=await db.from("invoices").update({student_id:studentId,amount:values.amount,due_date:values.payment_date,status:"paid"}).eq("id",invoiceId);if(invoiceUpdate.error){alert("Gagal memperbarui invoice: "+invoiceUpdate.error.message);return}const paymentUpdate=await db.from("payments").update(values).eq("id",paymentId);if(paymentUpdate.error){if(oldInvoice)await db.from("invoices").update({student_id:oldInvoice.student_id,amount:oldInvoice.amount,due_date:oldInvoice.due_date,status:oldInvoice.status}).eq("id",invoiceId);alert("Gagal memperbarui pembayaran: "+paymentUpdate.error.message);return}editId=null;rowForPaymentEdit=null;$("recordFormWrap").innerHTML="";await loadRecords(cfg);return}if(cfg.table==="payments"&&!editId){const studentId=values.student_id;delete values.student_id;const stamp=new Date();const invoiceNo="BF-"+stamp.getFullYear()+String(stamp.getMonth()+1).padStart(2,"0")+String(stamp.getDate()).padStart(2,"0")+"-"+String(stamp.getHours()).padStart(2,"0")+String(stamp.getMinutes()).padStart(2,"0")+String(stamp.getSeconds()).padStart(2,"0")+"-"+Math.random().toString(36).slice(2,6).toUpperCase();const invoicePayload={student_id:studentId,invoice_number:invoiceNo,amount:values.amount,due_date:values.payment_date,status:"paid",notes:values.notes||"Invoice otomatis dari pembayaran",created_by:currentUser.id};const created=await db.from("invoices").insert(invoicePayload).select("id").single();if(created.error){alert("Gagal membuat invoice: "+created.error.message);return}values.invoice_id=created.data.id;values.recorded_by=currentUser.id;const paid=await db.from("payments").insert(values);if(paid.error){await db.from("invoices").delete().eq("id",created.data.id);alert("Invoice dibuat tetapi pembayaran gagal disimpan: "+paid.error.message);return}alert("Pembayaran tersimpan. Invoice "+invoiceNo+" berhasil dibuat.");editId=null;$("recordFormWrap").innerHTML="";await loadInvoicesAdmin();return}const query=editId?db.from(cfg.table).update(values).eq("id",editId):db.from(cfg.table).insert(values);const {error}=await query;if(error){alert("Gagal menyimpan: "+error.message);return}editId=null;rowForPaymentEdit=null;$("recordFormWrap").innerHTML="";if(cfg.table==="invoices"){await loadInvoicesAdmin()}else{await loadRecords(cfg)}};
}
async function openTutorPasswordForm(tutor){const wrap=$("createTutorAccountWrap");wrap.innerHTML='<form id="changeTutorPasswordForm" class="admin-form"><h3>Ubah Kata Sandi — '+esc(tutor.full_name)+'</h3><label>Kata sandi baru<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>Ulangi kata sandi<input name="confirm_password" type="password" minlength="8" required autocomplete="new-password"></label><div class="portal-actions"><button class="portal-btn" type="submit">Simpan Kata Sandi</button><button class="small-btn" type="button" id="cancelTutorPassword">Batal</button></div><p id="changeTutorPasswordMessage" class="portal-muted" role="status"></p></form>';$("cancelTutorPassword").onclick=()=>wrap.innerHTML="";$("changeTutorPasswordForm").onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),password=String(fd.get("password")||"");if(password!==fd.get("confirm_password")){$("changeTutorPasswordMessage").textContent="Konfirmasi kata sandi tidak sama.";return}const submit=e.currentTarget.querySelector('button[type="submit"]');submit.disabled=true;$("changeTutorPasswordMessage").textContent="Memperbarui kata sandi...";const {data,error}=await db.functions.invoke("admin-update-tutor-password",{body:{tutor_id:tutor.id,password}});submit.disabled=false;if(error||data?.error){$("changeTutorPasswordMessage").textContent="Gagal mengubah kata sandi: "+(data?.error||error?.message||"Terjadi kesalahan.");return}$("changeTutorPasswordMessage").textContent="Kata sandi Tentor berhasil diperbarui.";e.currentTarget.reset()};}
async function loadInvoicesAdmin(){
 $("adminContent").innerHTML='<h2>Tagihan Orang Tua</h2><button id="addInvoice" class="portal-btn">+ Buat Tagihan</button><div id="recordFormWrap"></div><div style="overflow:auto;margin-top:16px"><table class="portal-table"><thead><tr><th>No. Tagihan</th><th>Murid</th><th>Jumlah</th><th>Jatuh Tempo</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="invoiceRows"><tr><td colspan="6">Memuat...</td></tr></tbody></table></div>';
 $("addInvoice").onclick=()=>openRecordForm(configs.invoices);
 const {data,error}=await db.from("invoices").select("id,invoice_number,amount,due_date,status,students(full_name,guardian_phone)").order("created_at",{ascending:false}).limit(250);
 $("invoiceRows").innerHTML=error?'<tr><td colspan="6">'+esc(error.message)+'</td></tr>':(data||[]).map(x=>'<tr><td>'+esc(x.invoice_number)+'</td><td>'+esc(x.students?.full_name||"-")+'</td><td>Rp '+Number(x.amount).toLocaleString("id-ID")+'</td><td>'+esc(x.due_date||"-")+'</td><td>'+esc(x.status)+'</td><td><button class="small-btn" data-print="'+x.id+'">Cetak / PDF</button> <button class="small-btn" data-png="'+x.id+'">Simpan PNG</button> <button class="small-btn" data-wa="'+x.id+'">WhatsApp</button></td></tr>').join("")||'<tr><td colspan="6">Belum ada tagihan.</td></tr>';
 $("invoiceRows").querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printInvoice(data.find(x=>x.id===b.dataset.print)));$("invoiceRows").querySelectorAll("[data-png]").forEach(b=>b.onclick=()=>saveInvoicePNG(data.find(x=>x.id===b.dataset.png)));
 $("invoiceRows").querySelectorAll("[data-wa]").forEach(b=>b.onclick=()=>shareInvoice(data.find(x=>x.id===b.dataset.wa)));
}
function invoiceMessage(x){
 return "Tagihan BIMBEL FUN\nNomor: "+x.invoice_number+"\nNama murid: "+(x.students?.full_name||"-")+"\nJumlah: Rp "+Number(x.amount).toLocaleString("id-ID")+"\nJatuh tempo: "+(x.due_date||"-")+"\nStatus: "+x.status+"\nTerima kasih.";
}
function printInvoice(x){
 const w=window.open("","_blank");if(!w){alert("Izinkan pop-up untuk mencetak tagihan.");return}
 w.document.write('<html><head><title>Tagihan '+esc(x.invoice_number)+'</title><style>body{font:16px Arial;padding:32px}h1{color:#168f8a}hr{margin:24px 0}</style></head><body><h1>BIMBEL FUN</h1><h2>Tagihan Pembayaran</h2><hr><p>Nomor: '+esc(x.invoice_number)+'</p><p>Murid: '+esc(x.students?.full_name||"-")+'</p><p>Jumlah: Rp '+Number(x.amount).toLocaleString("id-ID")+'</p><p>Jatuh tempo: '+esc(x.due_date||"-")+'</p><p>Status: '+esc(x.status)+'</p><p>Terima kasih.</p></body></html>');w.document.close();w.print();
}
function saveInvoicePNG(x){
 const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=1500;const ctx=canvas.getContext("2d");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,1200,1500);ctx.fillStyle="#168f8a";ctx.fillRect(0,0,1200,220);
 ctx.fillStyle="#fff";ctx.font="bold 64px Arial";ctx.fillText("BIMBEL FUN",80,105);ctx.font="30px Arial";ctx.fillText("Make Learning Fun",82,158);
 ctx.fillStyle="#163b3a";ctx.font="bold 48px Arial";ctx.fillText("INVOICE PEMBAYARAN",80,330);
 const rows=[["Nomor Invoice",x.invoice_number],["Nama Murid",x.students?.full_name||"-"],["Jumlah Pembayaran","Rp "+Number(x.amount).toLocaleString("id-ID")],["Tanggal",x.due_date||"-"],["Status",String(x.status||"-").toUpperCase()]];
 let y=470;for(const [label,value] of rows){ctx.fillStyle="#6b7280";ctx.font="26px Arial";ctx.fillText(label,90,y);ctx.fillStyle="#183b39";ctx.font="bold 34px Arial";ctx.fillText(String(value),90,y+55);ctx.strokeStyle="#dce9e7";ctx.beginPath();ctx.moveTo(90,y+82);ctx.lineTo(1110,y+82);ctx.stroke();y+=170}
 ctx.fillStyle="#168f8a";ctx.font="bold 30px Arial";ctx.fillText("Terima kasih telah mempercayai BIMBEL FUN.",90,1320);
 const a=document.createElement("a");a.download="Invoice-"+String(x.invoice_number||"BimbelFun")+".png";a.href=canvas.toDataURL("image/png");a.click();
}
function savePaymentReceiptPNG(p){
  if(!p?.invoices){alert("Data invoice pembayaran tidak ditemukan.");return}
  const inv=p.invoices,canvas=document.createElement("canvas");canvas.width=1200;canvas.height=1500;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,1200,1500);
  ctx.fillStyle="#168f8a";ctx.fillRect(0,0,1200,250);
  ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(155,125,78,0,Math.PI*2);ctx.fill();ctx.fillStyle="#168f8a";ctx.font="bold 68px Arial";ctx.textAlign="center";ctx.fillText("BF",155,149);ctx.textAlign="left";
  ctx.fillStyle="#fff";ctx.font="bold 58px Arial";ctx.fillText("BIMBEL FUN",285,105);ctx.font="28px Arial";ctx.fillText("Make Learning Fun",287,155);
  ctx.fillStyle="#163b3a";ctx.font="bold 48px Arial";ctx.fillText("BUKTI PEMBAYARAN",80,350);
  ctx.fillStyle="#168f8a";ctx.font="bold 28px Arial";ctx.fillText("PEMBAYARAN DITERIMA",80,405);
  const rows=[["Nomor Invoice",inv.invoice_number||"-"],["Nama Murid",inv.students?.full_name||"-"],["Jumlah Diterima","Rp "+Number(p.amount||0).toLocaleString("id-ID")],["Tanggal Pembayaran",p.payment_date||"-"],["Metode Pembayaran",p.payment_method||"-"],["Referensi",p.reference||"-"],["Status","LUNAS"]];
  let y=510;for(const [label,value] of rows){ctx.fillStyle="#6b7280";ctx.font="25px Arial";ctx.fillText(label,90,y);ctx.fillStyle="#183b39";ctx.font="bold 32px Arial";ctx.fillText(String(value).slice(0,48),90,y+48);ctx.strokeStyle="#dce9e7";ctx.beginPath();ctx.moveTo(90,y+72);ctx.lineTo(1110,y+72);ctx.stroke();y+=125}
  ctx.fillStyle="#168f8a";ctx.font="bold 27px Arial";ctx.fillText("Terima kasih telah mempercayai BIMBEL FUN.",90,1430);
  const a=document.createElement("a");a.download="Bukti-Pembayaran-"+String(inv.invoice_number||p.id||"BimbelFun")+".png";a.href=canvas.toDataURL("image/png");a.click();
 }
 function printPaymentReceipt(p){
  if(!p?.invoices){alert("Data invoice pembayaran tidak ditemukan.");return}
  const inv=p.invoices,w=window.open("","_blank");if(!w){alert("Izinkan pop-up untuk mencetak bukti pembayaran.");return}
  w.document.write('<html><head><title>Bukti Pembayaran '+esc(inv.invoice_number)+'</title><style>body{font:16px Arial;padding:36px;color:#183b39;max-width:720px;margin:auto}header{background:#168f8a;color:#fff;padding:24px;border-radius:12px}header img{max-width:110px;max-height:75px;vertical-align:middle;margin-right:18px}h1{display:inline-block;font-size:28px}h2{margin-top:36px;color:#168f8a}.row{padding:14px 0;border-bottom:1px solid #dce9e7}.label{color:#6b7280}.value{font-weight:bold;float:right}</style></head><body><header><img src="assets/bimbelfun-logo.png" alt="Bimbel Fun"><h1>BIMBEL FUN</h1></header><h2>BUKTI PEMBAYARAN</h2>'+[['Nomor Invoice',inv.invoice_number||"-"],['Nama Murid',inv.students?.full_name||"-"],['Jumlah Diterima',"Rp "+Number(p.amount||0).toLocaleString("id-ID")],['Tanggal Pembayaran',p.payment_date||"-"],['Metode Pembayaran',p.payment_method||"-"],['Referensi',p.reference||"-"],['Status',"LUNAS"]].map(([k,v])=>'<div class="row"><span class="label">'+esc(k)+'</span><span class="value">'+esc(v)+'</span></div>').join("")+'<p style="margin-top:40px;color:#168f8a">Terima kasih telah mempercayai Bimbel Fun.</p></body></html>');
  w.document.close();w.onload=()=>w.print();
 }
 function normalizeWhatsAppPhone(value){
 let phone=String(value||"").replace(/\D/g,"");
 if(phone.startsWith("00"))phone=phone.slice(2);
 if(phone.startsWith("0"))phone="62"+phone.slice(1);
 else if(phone.startsWith("8"))phone="62"+phone;
 return phone;
}
function shareInvoice(x){
 const rawPhone=x.students?.guardian_phone||"";
 const phone=normalizeWhatsAppPhone(rawPhone);
 if(!phone){alert("Nomor WhatsApp orang tua belum diisi pada data murid.");return}
 if(phone.length<9||phone.length>15){alert("Format nomor WhatsApp orang tua tidak valid. Periksa kembali nomor pada data murid.");return}
 const url="https://wa.me/"+phone+"?text="+encodeURIComponent(invoiceMessage(x));
 window.open(url,"_blank");
}
async function openAttendanceEditForm(record){
 const wrap=$("attendanceEditFormWrap");
 const asTime=v=>v?new Date(v).toTimeString().slice(0,5):"";
 wrap.innerHTML='<form id="attendanceEditForm" class="admin-form"><h3>Koreksi Presensi — '+esc(record.student_name_snapshot||record.students?.full_name||"Murid")+'</h3><label>Tanggal<input name="attendance_date" type="date" required value="'+esc(record.attendance_date)+'"></label><label>Jam masuk<input name="check_in" type="time" value="'+asTime(record.check_in)+'"></label><label>Jam pulang<input name="check_out" type="time" value="'+asTime(record.check_out)+'"></label><label>Status<input name="status" type="text" required value="'+esc(record.status||"hadir")+'"></label><div class="portal-actions"><button class="portal-btn" type="submit">Simpan Koreksi</button><button class="small-btn" type="button" id="cancelAttendanceEdit">Batal</button></div><p id="attendanceEditMessage" class="portal-muted" role="status"></p></form>';
 $("cancelAttendanceEdit").onclick=()=>wrap.innerHTML="";
 $("attendanceEditForm").onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),date=String(fd.get("attendance_date")),timeIn=String(fd.get("check_in")||""),timeOut=String(fd.get("check_out")||""),payload={attendance_date:date,check_in:timeIn?new Date(date+"T"+timeIn+":00").toISOString():null,check_out:timeOut?new Date(date+"T"+timeOut+":00").toISOString():null,status:String(fd.get("status")||"").trim()};const button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;$("attendanceEditMessage").textContent="Menyimpan koreksi...";const {error}=await db.from("attendance_records").update(payload).eq("id",record.id);button.disabled=false;if(error){$("attendanceEditMessage").textContent="Gagal menyimpan: "+error.message;return}await loadAttendanceAdmin()};
}

async function openRequestAttendanceForm(request){
 const wrap=$("attendanceRequestAdminFormWrap");
 wrap.innerHTML='<form id="requestAttendanceEntryForm" class="admin-form"><h3>Masukkan Presensi — '+esc(request.students?.full_name||"Murid")+'</h3><p class="portal-muted">Tanggal: '+esc(request.missed_date)+' · Tentor: '+esc(request.tutors?.full_name||"-")+'</p><label>Jam masuk<input name="check_in" type="time" required></label><label>Jam pulang<input name="check_out" type="time" required></label><label>Catatan Admin<input name="admin_note" type="text" value="'+esc(request.admin_note||"")+'" placeholder="Opsional"></label><div class="portal-actions"><button class="portal-btn" type="submit">Simpan Presensi &amp; Tandai Selesai</button><button class="small-btn" type="button" id="cancelRequestAttendanceEntry">Batal</button></div><p id="requestAttendanceEntryMessage" class="portal-muted" role="status"></p></form>';
 $("cancelRequestAttendanceEntry").onclick=()=>wrap.innerHTML="";
 $("requestAttendanceEntryForm").onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget),timeIn=String(fd.get("check_in")||""),timeOut=String(fd.get("check_out")||""),address=String(request.students?.address||"").trim();
  if(!address){$("requestAttendanceEntryMessage").textContent="Alamat murid belum diisi. Lengkapi alamat di menu Murid terlebih dahulu.";return}
  const toIso=t=>t?new Date(request.missed_date+"T"+t+":00").toISOString():null;
  const button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;$("requestAttendanceEntryMessage").textContent="Menyimpan presensi...";
  const payload={tutor_id:request.tutor_id,schedule_id:request.schedule_id,attendance_date:request.missed_date,check_in:toIso(timeIn),check_out:toIso(timeOut),status:"hadir",student_id:request.student_id,subject:request.schedules?.subject||null,teaching_address:address,student_name_snapshot:request.students?.full_name||null,class_name_snapshot:request.schedules?.classes?.class_name||null,schedule_day_snapshot:request.schedules?.day_of_week??null,duration_minutes_snapshot:request.schedules?.duration_minutes??null};
  const inserted=await db.from("attendance_records").insert(payload).select("id").single();
  if(inserted.error){button.disabled=false;$("requestAttendanceEntryMessage").textContent="Gagal menyimpan presensi: "+inserted.error.message;return}
  const updated=await db.from("attendance_requests").update({status:"completed",attendance_record_id:inserted.data.id,admin_note:String(fd.get("admin_note")||"").trim()||request.admin_note||null,completed_at:new Date().toISOString(),reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",request.id);
  if(updated.error){button.disabled=false;$("requestAttendanceEntryMessage").textContent="Presensi tersimpan, tetapi status pengajuan belum berubah: "+updated.error.message;return}
  await loadAttendanceRequestsAdmin();
 };
}
async function loadAttendanceRequestsAdmin(){
 const root=$("adminContent");
 root.innerHTML='<div class="portal-head"><div><h2>Pengajuan Presensi Terlewat</h2><p class="portal-muted">Periksa jam yang diajukan Tentor, lalu setujui agar presensi otomatis tercatat atau tolak pengajuan.</p></div><button id="refreshAttendanceRequests" class="portal-btn" type="button">Muat Ulang</button></div><div id="attendanceRequestAdminFormWrap"></div><div style="overflow:auto"><table class="portal-table"><thead><tr><th>Tanggal Terlewat</th><th>Tentor</th><th>Murid</th><th>Mapel</th><th>Jam Mengajar</th><th>Alasan</th><th>Status</th><th>Catatan Admin</th><th>Aksi</th></tr></thead><tbody id="attendanceRequestAdminRows"><tr><td colspan="9">Memuat pengajuan...</td></tr></tbody></table></div>';
 $("refreshAttendanceRequests").onclick=loadAttendanceRequestsAdmin;
 const {data,error}=await db.from("attendance_requests").select("id,tutor_id,student_id,schedule_id,missed_date,reason,status,admin_note,check_in_time,check_out_time,created_at,students(full_name,address),tutors(full_name),schedules(subject,day_of_week,duration_minutes,classes(class_name))").order("created_at",{ascending:false}).limit(250);
 const body=$("attendanceRequestAdminRows");
 if(error){body.innerHTML='<tr><td colspan="9">'+esc(error.message)+'</td></tr>';return}
 const labels={pending:"Menunggu",approved:"Disetujui",rejected:"Ditolak",completed:"Selesai"};
 body.innerHTML=data?.length?data.map(r=>'<tr><td>'+esc(r.missed_date)+'</td><td>'+esc(r.tutors?.full_name||"-")+'</td><td>'+esc(r.students?.full_name||"-")+'</td><td>'+esc(r.schedules?.subject||"-")+'</td><td>'+esc((r.check_in_time||"-")+" – "+(r.check_out_time||"-"))+'</td><td>'+esc(r.reason)+'</td><td>'+esc(labels[r.status]||r.status)+'</td><td>'+esc(r.admin_note||"-")+'</td><td>'+(r.status==="pending"?'<button class="small-btn" data-approve-request="'+r.id+'">Setujui</button> <button class="small-btn" data-reject-request="'+r.id+'">Tolak</button>':r.status==="approved"?(r.check_in_time&&r.check_out_time?'<button class="small-btn" data-complete-approved="'+r.id+'">Catat Presensi</button>':'<span class="portal-muted">Disetujui · Menunggu jam</span>'):r.status==="rejected"?'<span class="portal-muted">Ditolak</span>':'<span class="portal-muted">Selesai</span>')+'</td></tr>').join(""):'<tr><td colspan="9">Belum ada pengajuan.</td></tr>';
 body.querySelectorAll("[data-approve-request],[data-complete-approved]").forEach(button=>button.onclick=async()=>{
  const requestId=button.dataset.approveRequest||button.dataset.completeApproved;
  const request=data.find(r=>r.id===requestId);if(!request)return;
  const actionLabel=request.status==="pending"?"Setujui dan catat":"Catat";
  if(!confirm(actionLabel+" presensi "+(request.students?.full_name||"murid")+" tanggal "+request.missed_date+" pukul "+request.check_in_time+"–"+request.check_out_time+"?"))return;
  const address=String(request.students?.address||"").trim();
  if(!address){alert("Alamat murid belum diisi. Lengkapi alamat di menu Murid terlebih dahulu.");return}
  if(!request.check_in_time||!request.check_out_time){alert("Jam dari Tentor belum tersedia. Minta Tentor mengirim ulang pengajuan.");return}
  button.disabled=true;button.textContent="Memproses...";
  try{
   const toIso=t=>new Date(request.missed_date+"T"+t+":00+07:00").toISOString();
   const payload={tutor_id:request.tutor_id,schedule_id:request.schedule_id,attendance_date:request.missed_date,check_in:toIso(request.check_in_time),check_out:toIso(request.check_out_time),status:"hadir",student_id:request.student_id,subject:request.schedules?.subject||null,teaching_address:address,student_name_snapshot:request.students?.full_name||null,class_name_snapshot:request.schedules?.classes?.class_name||null,schedule_day_snapshot:request.schedules?.day_of_week??null,duration_minutes_snapshot:request.schedules?.duration_minutes??null};
   // Reuse an attendance record if a previous attempt created it before the request status was updated.
   const existing=await db.from("attendance_records").select("id").eq("tutor_id",request.tutor_id).eq("schedule_id",request.schedule_id).eq("student_id",request.student_id).eq("attendance_date",request.missed_date).limit(1).maybeSingle();
   if(existing.error){alert("Tidak dapat memeriksa presensi yang sudah ada: "+existing.error.message);return}
   let attendanceRecordId=existing.data?.id;
   if(!attendanceRecordId){
    const inserted=await db.from("attendance_records").insert(payload).select("id").single();
    if(inserted.error){alert("Presensi belum tercatat: "+inserted.error.message);return}
    attendanceRecordId=inserted.data.id;
   }
   const now=new Date().toISOString();
   const updated=await db.from("attendance_requests").update({status:"completed",attendance_record_id:attendanceRecordId,reviewed_by:currentUser.id,reviewed_at:now,completed_at:now,admin_note:"Disetujui dan presensi otomatis dicatat."}).eq("id",request.id).eq("status",request.status).select("id,status,attendance_record_id").maybeSingle();
   if(updated.error){alert("Presensi sudah tercatat, tetapi status pengajuan gagal diperbarui: "+updated.error.message+". Tekan Muat Ulang; jangan buat pengajuan baru.");return}
   if(!updated.data){
    const latest=await db.from("attendance_requests").select("status,attendance_record_id").eq("id",request.id).maybeSingle();
    if(latest.data?.status==="completed"){alert("Pengajuan ini sudah selesai dan presensi telah tercatat.")}
    else{alert("Presensi sudah tercatat, tetapi status pengajuan tidak berubah. Status saat ini: "+(latest.data?.status||"tidak dapat dibaca")+". Silakan Muat Ulang.");}
    await loadAttendanceRequestsAdmin();return;
   }
   alert("Berhasil! Presensi sudah tercatat dan status pengajuan menjadi Selesai.");
   await loadAttendanceRequestsAdmin();
  }catch(error){alert("Terjadi kendala saat menyetujui pengajuan: "+(error?.message||String(error)));}
  finally{button.disabled=false;button.textContent=request.status==="pending"?"Setujui":"Catat Presensi";}
 });
 body.querySelectorAll("[data-reject-request]").forEach(button=>button.onclick=async()=>{const request=data.find(r=>r.id===button.dataset.rejectRequest);if(!request)return;const note=prompt("Tuliskan alasan penolakan untuk Tentor:");if(note===null)return;if(!note.trim()){alert("Alasan penolakan wajib diisi.");return}const {error}=await db.from("attendance_requests").update({status:"rejected",admin_note:note.trim(),reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",request.id);if(error)alert("Gagal menolak: "+error.message);else await loadAttendanceRequestsAdmin()});
 body.querySelectorAll("[data-enter-request-attendance]").forEach(button=>button.onclick=()=>{const request=data.find(r=>r.id===button.dataset.enterRequestAttendance);if(request)openRequestAttendanceForm(request)});
}

async function loadAttendanceAdmin(){
 $("adminContent").innerHTML='<h2>Rekap Presensi Tentor</h2><p class="portal-muted">Admin dapat memperbaiki data presensi. Setiap koreksi akan masuk ke riwayat audit.</p><button id="refreshAttendance" class="portal-btn">Muat Ulang</button><div id="attendanceEditFormWrap"></div><div style="overflow:auto;margin-top:16px"><table class="portal-table"><thead><tr><th>Tanggal</th><th>Nama Tentor</th><th>Kelas</th><th>Murid</th><th>Mapel</th><th>Masuk</th><th>Pulang</th><th>Durasi</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="attendanceRows"><tr><td colspan="10">Memuat data...</td></tr></tbody></table></div>';
 $("refreshAttendance").onclick=loadAttendanceAdmin;
 const {data,error}=await db.from("attendance_records").select("id,attendance_date,check_in,check_out,status,subject,student_name_snapshot,class_name_snapshot,duration_minutes_snapshot,schedule_day_snapshot,students(full_name),tutors(full_name),schedules(duration_minutes,classes(class_name))").order("attendance_date",{ascending:false}).limit(250);
 $("attendanceRows").innerHTML=error?'<tr><td colspan="10">'+esc(error.message)+'</td></tr>':data.length?data.map(r=>'<tr><td>'+esc(r.attendance_date)+'</td><td>'+esc(r.tutors?.full_name||"-")+'</td><td>'+esc(r.class_name_snapshot||r.schedules?.classes?.class_name||"-")+'</td><td>'+esc(r.student_name_snapshot||r.students?.full_name||"-")+'</td><td>'+esc(r.subject||"-")+'</td><td>'+timeText(r.check_in)+'</td><td>'+timeText(r.check_out)+'</td><td>'+esc(r.duration_minutes_snapshot||r.schedules?.duration_minutes||"-")+' menit</td><td>'+esc(r.status)+'</td><td><button class="small-btn" data-edit-attendance="'+r.id+'">Koreksi</button></td></tr>').join(""):'<tr><td colspan="10">Belum ada data presensi.</td></tr>';
 $("attendanceRows").querySelectorAll("[data-edit-attendance]").forEach(b=>b.onclick=()=>openAttendanceEditForm(data.find(r=>r.id===b.dataset.editAttendance)));
}
if(selectedLoginRole){
 $("loginTitle").textContent=selectedLoginRole==="admin"?"Login Admin":"Login Tentor";
 $("loginDescription").textContent=selectedLoginRole==="admin"?"Masuk menggunakan username/email dan password Admin seperti biasa.":"Masuk menggunakan username dan password Tentor yang telah diberikan Admin.";
 $("email").type="text";
 $("email").placeholder=selectedLoginRole==="admin"?"Username Admin atau email":"Username Tentor";
}else{
 $("loginTitle").textContent="Link login tidak valid";
 $("loginDescription").textContent="Silakan kembali ke website dan pilih Login Admin atau Login Tentor.";
 $("loginForm").classList.add("portal-hidden");
 loginMessage("Jenis login tidak ditemukan. Gunakan tautan login dari halaman utama.");
}
let adminViewHistory=[];
function switchAdminView(view,remember=true){
 if(!currentUser||!view)return;
 if(remember&&currentView!==view)adminViewHistory.push(currentView);
 currentView=view;
 $("adminTabs").querySelectorAll("button[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view===view));
 $("adminQuickMenu")?.classList.add("portal-hidden");
 $("adminQuickNav")?.querySelector('[data-quick-action="menu"]')?.setAttribute("aria-expanded","false");
 renderAdmin();
}
$("adminTabs").addEventListener("click",e=>{
 const b=e.target.closest("button[data-view]");
 if(!b||!currentUser)return;
 switchAdminView(b.dataset.view);
});
$("adminQuickNav")?.addEventListener("click",e=>{
 const viewButton=e.target.closest("[data-quick-view]");
 if(viewButton){switchAdminView(viewButton.dataset.quickView);return;}
 const action=e.target.closest("[data-quick-action]")?.dataset.quickAction;
 if(!action||!currentUser)return;
 if(action==="menu"){
  const menu=$("adminQuickMenu"),open=menu.classList.contains("portal-hidden");
  menu.classList.toggle("portal-hidden",!open);
  $("adminQuickNav").querySelector('[data-quick-action="menu"]').setAttribute("aria-expanded",String(open));
 }else if(action==="home"){switchAdminView("dashboard");}
 else if(action==="back"){
  const previous=adminViewHistory.pop();
  switchAdminView(previous||"dashboard",false);
 }
});
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!selectedLoginRole){loginMessage("Pilih jenis login terlebih dahulu.");return}
 loginMessage("Memproses login...");
 const loginId=$("email").value.trim();
 const password=$("password").value;
 let error=null;
 if(selectedLoginRole==="admin"&&!loginId.includes("@")){
  const {data,error:lookupError}=await db.functions.invoke("admin-login",{body:{username:loginId,password}});
  if(lookupError||!data?.access_token||!data?.refresh_token){
   loginMessage(data?.error||"Login gagal. Periksa username dan password Admin.");
   return;
  }
  const sessionResult=await db.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
  error=sessionResult.error;
 }else{
  const authEmail=selectedLoginRole==="tentor"&&!loginId.includes("@")?loginId.toLowerCase()+"@tutor.bimbelfun.invalid":loginId;
  const result=await db.auth.signInWithPassword({email:authEmail,password});
  error=result.error;
  // Compatibility for Tentor accounts created before username login was introduced.
  if(error&&selectedLoginRole==="tentor"&&loginId.includes("@")){
   const legacy=await db.auth.signInWithPassword({email:loginId,password});
   error=legacy.error;
  }
 }
 if(error){loginMessage("Login gagal. Periksa username dan password Anda.");return}
 loginMessage("");
 await loadSession(selectedLoginRole);
});
$("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});
$("attendanceRequestForm").addEventListener("submit",submitAttendanceRequest);
 $("checkInBtn").addEventListener("click",async()=>{if(!tutorRecord||!selectedScheduleId)return;if(!$("tutorStudent").value){showMessage("Pilih murid yang diajar terlebih dahulu.",true);return}const schedule=tutorSchedules.find(x=>x.id===selectedScheduleId);if(!tutorScheduleMatchesToday(schedule)){const dayNames=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];showMessage("Presensi hanya dapat dilakukan pada hari jadwal ("+(dayNames[schedule?.day_of_week]||"-")+"). Jika hari tersebut terlewat, kirim pengajuan melalui formulir Pengajuan Presensi.",true);await refreshTutorAttendance();return}const teachingAddress=String(schedule?.student_address||"").trim();if(!teachingAddress){showMessage("Alamat rumah murid belum diisi. Minta Admin melengkapinya pada data Murid sebelum presensi.",true);return}const groupCount=$("groupStudentCount").value;if(schedule?.has_group_learning&&(!groupCount||Number(groupCount)<1||!Number.isInteger(Number(groupCount)))){showMessage("Jadwal ini memiliki kelompok belajar. Isi jumlah murid kelompok terlebih dahulu.",true);$("groupStudentCount").focus();return}const {error}=await db.from("attendance_records").insert({tutor_id:tutorRecord.id,schedule_id:selectedScheduleId,attendance_date:today(),check_in:new Date().toISOString(),status:"hadir",student_id:$("tutorStudent").value||null,subject:$("tutorSubject").value||null,teaching_address:teachingAddress,student_name_snapshot:schedule?.student_name||null,class_name_snapshot:schedule?.class_name||null,schedule_day_snapshot:schedule?.day_of_week||null,duration_minutes_snapshot:schedule?.duration_minutes||null,group_student_count:schedule?.has_group_learning?Number(groupCount):null});if(error){showMessage(error.message,true);return}showMessage("Presensi masuk tersimpan.");await refreshTutorAttendance()});
$("checkOutBtn").addEventListener("click",async()=>{if(!tutorRecord||!selectedScheduleId)return;const {error}=await db.from("attendance_records").update({check_out:new Date().toISOString()}).eq("tutor_id",tutorRecord.id).eq("schedule_id",selectedScheduleId).eq("student_id",$("tutorStudent").value).eq("attendance_date",today());if(error){showMessage(error.message,true);return}showMessage("Presensi pulang tersimpan.");await refreshTutorAttendance()});
db.auth.onAuthStateChange((_event,session)=>{if(!session){currentUser=null;if(realtimeChannel){db.removeChannel(realtimeChannel);realtimeChannel=null;}$("appPanel").classList.add("portal-hidden");if(selectedLoginRole)$("loginPanel").classList.remove("portal-hidden")}});
(async()=>{$("appPanel").classList.add("portal-hidden");if(selectedLoginRole){$("loginPanel").classList.remove("portal-hidden");await loadSession(selectedLoginRole);}else{$("loginPanel").classList.add("portal-hidden");loginMessage("Jenis login tidak ditemukan. Gunakan tautan login dari halaman utama.");}})();
