(function(){
"use strict";
const SUPABASE_URL="https://eoghhxnxugvsxxjotenu.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe";
const escapeHtml=v=>String(v??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Fixed national observances recur annually. Variable religious dates below are
// maintained per year from the Indonesian government's annual SKB.
const FIXED_EVENTS={
 "01-01":["Tahun Baru Masehi","Selamat Tahun Baru! Mari memulai tahun dengan semangat belajar yang baru.","celebration"],
 "04-21":["Hari Kartini","Selamat Hari Kartini! Teruslah belajar, berkarya, dan menginspirasi.","celebration"],
 "05-01":["Hari Buruh Internasional","Terima kasih kepada seluruh pekerja dan pendidik atas dedikasi dan kerja kerasnya.","info"],
 "05-02":["Hari Pendidikan Nasional","Selamat Hari Pendidikan Nasional! Terus bergerak bersama memajukan pendidikan Indonesia.","celebration"],
 "05-20":["Hari Kebangkitan Nasional","Mari bangkit, bersatu, dan terus berkontribusi untuk Indonesia.","celebration"],
 "06-01":["Hari Lahir Pancasila","Mari amalkan nilai Pancasila dalam kehidupan sehari-hari.","important"],
 "08-17":["Hari Kemerdekaan Republik Indonesia","Dirgahayu Republik Indonesia! Terus belajar dan berkarya untuk negeri.","celebration"],
 "10-01":["Hari Kesaktian Pancasila","Mari menjaga persatuan dan mengamalkan nilai-nilai Pancasila.","important"],
 "10-28":["Hari Sumpah Pemuda","Bersatu, bangkit, dan tumbuh sebagai generasi penerus bangsa.","celebration"],
 "11-10":["Hari Pahlawan","Mari teladani semangat juang para pahlawan dengan terus belajar dan berbuat baik.","important"],
 "11-25":["Hari Guru Nasional","Terima kasih kepada para guru dan tentor yang terus mendampingi generasi masa depan.","celebration"],
 "12-25":["Hari Natal","Selamat merayakan Natal bagi yang merayakan. Semoga damai dan sukacita menyertai.","celebration"]
};
const YEAR_EVENTS={
 2027:{
 "01-05":["Isra Mikraj Nabi Muhammad SAW","Selamat memperingati Isra Mikraj Nabi Muhammad SAW. Semoga menjadi inspirasi untuk memperkuat iman dan akhlak.","important"],
 "02-08":["Awal Ramadan 1448 H","Selamat menjalankan ibadah puasa Ramadan bagi yang menunaikan. Semoga bulan suci membawa kebaikan dan keberkahan.","celebration"],
 "02-24":["Nuzulul Quran","Selamat memperingati Nuzulul Quran. Semoga Al-Qur’an menjadi pedoman dalam kehidupan.","important"],
 "02-06":["Tahun Baru Imlek 2578 Kongzili","Selamat Tahun Baru Imlek bagi yang merayakan. Semoga membawa kesehatan dan kebahagiaan.","celebration"],
 "03-08":["Hari Suci Nyepi Tahun Saka 1949","Selamat Hari Suci Nyepi bagi yang merayakan. Semoga membawa kedamaian dan keharmonisan.","important"],
 "03-10":["Hari Raya Idulfitri 1448 H","Selamat Hari Raya Idulfitri 1448 H. Mohon maaf lahir dan batin.","celebration"],
 "03-11":["Hari Raya Idulfitri 1448 H","Selamat Hari Raya Idulfitri 1448 H. Mohon maaf lahir dan batin.","celebration"],
 "03-26":["Wafat Yesus Kristus","Semoga peringatan Wafat Yesus Kristus membawa ketenangan dan pengharapan bagi yang merayakan.","important"],
 "03-28":["Hari Paskah","Selamat merayakan Paskah bagi yang merayakan. Semoga damai dan harapan selalu menyertai.","celebration"],
 "05-06":["Kenaikan Yesus Kristus","Selamat memperingati Kenaikan Yesus Kristus bagi yang merayakan.","important"],
 "05-17":["Hari Raya Iduladha 1448 H","Selamat Hari Raya Iduladha 1448 H. Semoga nilai keikhlasan dan kepedulian selalu menyertai.","celebration"],
 "05-20":["Hari Raya Waisak & Hari Kebangkitan Nasional","Selamat Hari Raya Waisak bagi yang merayakan. Mari juga memperingati Kebangkitan Nasional dengan semangat persatuan dan kemajuan.","celebration"],
 "06-06":["Tahun Baru Islam 1 Muharam 1449 H","Selamat Tahun Baru Islam 1449 H. Semoga menjadi awal yang penuh kebaikan.","celebration"],
 "08-15":["Maulid Nabi Muhammad SAW","Selamat memperingati Maulid Nabi Muhammad SAW. Semoga kita meneladani akhlak mulia beliau.","important"],
 "12-26":["Isra Mikraj Nabi Muhammad SAW 1449 H","Selamat memperingati Isra Mikraj Nabi Muhammad SAW.","important"]
 }};
function jakartaDate(){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const get=t=>parts.find(x=>x.type===t)?.value||"";
 return {year:Number(get("year")),key:get("month")+"-"+get("day"),date:get("year")+"-"+get("month")+"-"+get("day")};
}
function render(host,banner){
 const icon=banner.type==="celebration"?"✦":banner.type==="important"?"!":"✧";
 host.innerHTML="<aside class='bf-site-banner bf-banner-"+escapeHtml(banner.type)+"' role='status'><span class='bf-site-banner-mark' aria-hidden='true'>"+icon+"</span><div><strong>"+escapeHtml(banner.title)+"</strong><p>"+escapeHtml(banner.message).replace(/\\n/g,"<br>")+"</p><small class='bf-site-banner-brand'>MAKE LEARNING FUN · BIMBEL FUN</small></div></aside>";
}
async function loadBanner(){
 const host=document.getElementById("siteBannerHost");if(!host||!window.supabase)return;
 const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY),today=jakartaDate();
 let calendarEnabled=true;
 const settings=await client.from("site_banner_settings").select("national_calendar_enabled").eq("id",true).maybeSingle();
 if(!settings.error&&settings.data)calendarEnabled=settings.data.national_calendar_enabled!==false;
 const holiday=calendarEnabled?((YEAR_EVENTS[today.year]||{})[today.key]||FIXED_EVENTS[today.key]):null;
 if(holiday){render(host,{title:holiday[0],message:holiday[1],type:holiday[2]});return;}
 const {data:{session}}=await client.auth.getSession();
 let audienceTargets=["public","all"];
 if(session?.user){
  const {data:profile}=await client.from("profiles").select("role").eq("user_id",session.user.id).maybeSingle();
  const role=String(profile?.role||"").toLowerCase();
  audienceTargets=role==="admin"?["all"]:role==="tentor"?["tutor","all"]:["public","all"];
 }
 const {data,error}=await client.from("site_banners").select("title,message,banner_type,audience,start_at,end_at").eq("is_active",true).in("audience",audienceTargets).lte("start_at",new Date().toISOString()).gte("end_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(1);
 if(error||!data?.length){host.innerHTML="";return;}
 render(host,{title:data[0].title,message:data[0].message,type:data[0].banner_type});
}
function start(){window.BimbelFunRefreshBanner=loadBanner;loadBanner();window.addEventListener("bimbelfun-banner-updated",loadBanner);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();