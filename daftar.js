const SUPABASE_URL="https://eoghhxnxugvsxxjotenu.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const form=document.getElementById("registrationForm"),message=document.getElementById("registrationMessage"),submit=document.getElementById("registrationSubmit");
document.getElementById("registrationYear").textContent=new Date().getFullYear();
form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!form.reportValidity())return;
 const values=Object.fromEntries(new FormData(form).entries());
 if(!values.consent){message.textContent="Mohon setujui pernyataan data terlebih dahulu.";return;}
 delete values.consent;
 values.selected_subjects=Array.from(form.querySelectorAll('input[name="selected_subjects"]:checked')).map(input=>input.value);
 if(!values.selected_subjects.length){message.textContent="Pilih minimal satu mata pelajaran.";return;}
 values.package_sessions=Number(values.package_sessions);
 submit.disabled=true;message.textContent="Mengirim pengajuan...";
 const {data,error}=await db.functions.invoke("public-student-registration",{body:values});
 submit.disabled=false;
 if(error||!data?.success){message.textContent=data?.error||error?.message||"Pengajuan belum berhasil dikirim. Silakan coba kembali.";message.classList.add("portal-error");return;}
 form.reset();message.classList.remove("portal-error");message.textContent=data.message||"Pengajuan berhasil dikirim dan menunggu verifikasi Admin.";
});
