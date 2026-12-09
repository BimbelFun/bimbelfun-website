// Standalone Tentor student entry page. Uses the same Supabase project and auth as the main portal.
const SUPABASE_URL="https://eoghhxnxugvsxxjotenu.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=id=>document.getElementById(id);
let tutorRecordId=null;
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function loginMessage(value){$("loginMessage").textContent=value}
function formMessage(value,isError=false){$("formMessage").textContent=value;$("formMessage").classList.toggle("portal-error",isError)}
async function showTutorApp(session){
  const {data:profile,error}=await db.from("profiles").select("full_name,role").eq("user_id",session.user.id).single();
  if(error||!profile){await db.auth.signOut();$("appPanel").classList.add("portal-hidden");$("loginPanel").classList.remove("portal-hidden");loginMessage("Profil akun tidak ditemukan. Hubungi Admin Bimbel Fun.");return}
  if(String(profile.role||"").toLowerCase()!=="tentor"){
    await db.auth.signOut();$("appPanel").classList.add("portal-hidden");$("loginPanel").classList.remove("portal-hidden");loginMessage("Halaman ini khusus akun Tentor. Silakan login dengan akun Tentor.");return;
  }
  const {data:tutor,error:tutorError}=await db.from("tutors").select("id").eq("profile_user_id",session.user.id).single();
  if(tutorError||!tutor){await db.auth.signOut();$("appPanel").classList.add("portal-hidden");$("loginPanel").classList.remove("portal-hidden");loginMessage("Akun login belum terhubung dengan data Tentor. Hubungi Admin.");return}
  tutorRecordId=tutor.id;
  $("loginPanel").classList.add("portal-hidden");
  $("appPanel").classList.remove("portal-hidden");
  $("welcome").textContent="Login sebagai "+(profile.full_name||"Tentor");
  await loadMyStudents();
}
async function loadMyStudents(){
  const body=$("myStudents");
  if(!tutorRecordId){body.innerHTML='<tr><td colspan="5">Akun Tentor belum siap.</td></tr>';return}
  const {data,error}=await db.from("student_registration_requests").select("id,full_name,education_level,school_name,guardian_name,status,created_at").eq("submitted_by_tutor_id",tutorRecordId).order("created_at",{ascending:false});
  if(error){body.innerHTML='<tr><td colspan="5">'+esc(error.message)+'</td></tr>';return}
  body.innerHTML=data?.length?data.map(student=>'<tr><td>'+esc(student.full_name)+'</td><td>'+esc(student.education_level||"-")+'</td><td>'+esc(student.school_name||"-")+'</td><td>'+esc(student.guardian_name||"-")+'</td><td>'+esc(student.status==="approved"?"Disetujui":student.status==="rejected"?"Ditolak":"Menunggu verifikasi")+'</td></tr>').join(""):'<tr><td colspan="5">Belum ada pengajuan murid dari akun Anda.</td></tr>';
}
$("loginForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const username=$("username").value.trim().toLowerCase();
  const password=$("password").value;
  if(!username){loginMessage("Masukkan username Tentor.");return}
  const submit=event.currentTarget.querySelector('button[type="submit"]');
  submit.disabled=true;loginMessage("Memeriksa akun...");
  const email=username.includes("@")?username:username+"@tutor.bimbelfun.invalid";
  const {data,error}=await db.auth.signInWithPassword({email,password});
  submit.disabled=false;
  if(error){loginMessage("Login gagal. Periksa username dan password Anda.");return}
  loginMessage("");
  await showTutorApp(data.session);
});
$("studentForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const values=Object.fromEntries(new FormData(form).entries());
  if(!values.full_name?.trim()){formMessage("Nama lengkap murid wajib diisi.",true);return}
  const button=$("saveBtn");button.disabled=true;formMessage("Menyimpan data murid...");
  const {data,error}=await db.rpc("bimbelfun_tutor_create_student",{
    p_full_name:values.full_name.trim(),
    p_gender:values.gender||null,
    p_education_level:values.education_level||null,
    p_school_name:values.school_name||null,
    p_guardian_name:values.guardian_name||null,
    p_guardian_phone:values.guardian_phone||null,
    p_address:values.address||null
  });
  button.disabled=false;
  if(error){formMessage("Data belum tersimpan: "+error.message,true);return}
  form.reset();
  formMessage("Pengajuan murid berhasil dikirim. Data akan aktif setelah diverifikasi Admin.");
  await loadMyStudents();
});
$("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});
(async()=>{
  $("appPanel").classList.add("portal-hidden");
  const {data:{session}}=await db.auth.getSession();
  if(session)await showTutorApp(session);
  else $("loginPanel").classList.remove("portal-hidden");
})();
