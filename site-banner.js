(function(){
"use strict";
const SUPABASE_URL="https://eoghhxnxugvsxxjotenu.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_XNEladKm2lliq4h40XMcTQ_qsarZcTe";
const escapeHtml=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function loadBanner(){
 const host=document.getElementById("siteBannerHost");if(!host||!window.supabase)return;
 const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 const today=new Date(),date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const {data,error}=await client.from("site_banners").select("title,message,banner_type").eq("is_active",true).lte("start_date",date).gte("end_date",date).order("created_at",{ascending:false}).limit(1);
 if(error||!data?.length){host.innerHTML="";return;}
 const banner=data[0];
 host.innerHTML="<aside class='bf-site-banner bf-banner-"+escapeHtml(banner.banner_type)+"' role='status'><span class='bf-site-banner-mark' aria-hidden='true'>✦</span><div><strong>"+escapeHtml(banner.title)+"</strong><p>"+escapeHtml(banner.message)+"</p></div></aside>";
}
function start(){loadBanner();window.addEventListener("bimbelfun-banner-updated",loadBanner);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
window.BimbelFunRefreshBanner=loadBanner;
})();