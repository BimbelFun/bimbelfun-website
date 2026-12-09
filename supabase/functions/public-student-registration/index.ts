import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://bimbelfun-website.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:5500",
]);
const isAllowedOrigin = (origin: string) =>
  allowedOrigins.has(origin) ||
  /^https:\/\/bimbelfun-website-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);
const headers = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const respond = (body: unknown, status = 200, origin = "https://bimbelfun-website.vercel.app") =>
  new Response(JSON.stringify(body), { status, headers: { ...headers(origin), "Content-Type": "application/json" } });
const clean = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const levels = new Set([
  "PAUD","TK A","TK B",
  "SD KELAS 1","SD KELAS 2","SD KELAS 3","SD KELAS 4","SD KELAS 5","SD KELAS 6",
  "SMP KELAS 7","SMP KELAS 8","SMP KELAS 9",
  "SMA KELAS 10","SMA KELAS 11","SMA KELAS 12",
]);
async function hashIp(ip: string) {
  const salt = Deno.env.get("REGISTRATION_RATE_SALT") || "bimbelfun-public-registration";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":" + salt));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async req => {
  const origin=req.headers.get("Origin")||"";
  if(!isAllowedOrigin(origin)) return new Response("Origin tidak diizinkan.",{status:403});
  if(req.method==="OPTIONS") return new Response("ok",{headers:headers(origin)});
  if(req.method!=="POST") return respond({error:"Metode tidak diizinkan."},405,origin);
  const url=Deno.env.get("SUPABASE_URL"),secret=Deno.env.get("BIMBELFUN_SECRET_KEY");
  if(!url||!secret) return respond({error:"Konfigurasi pendaftaran belum lengkap. Hubungi Admin."},500,origin);
  let input:Record<string,unknown>;
  try{input=await req.json()}catch{return respond({error:"Data formulir tidak valid."},400,origin)}
  if(clean(input.website,200)) return respond({success:true},200,origin);
  const full_name=clean(input.full_name,150),gender=clean(input.gender,20),education_level=clean(input.education_level,30),
    school_name=clean(input.school_name,150),guardian_name=clean(input.guardian_name,150),
    guardian_phone=clean(input.guardian_phone,24),address=clean(input.address,1000);
  const digits=guardian_phone.replace(/[^0-9]/g,"");
  if(full_name.length<2||guardian_name.length<2||address.length<8) return respond({error:"Nama murid, nama orang tua, dan alamat lengkap wajib diisi."},400,origin);
  if(!["Perempuan","Laki-laki"].includes(gender)) return respond({error:"Jenis kelamin belum dipilih."},400,origin);
  if(!levels.has(education_level)) return respond({error:"Jenjang atau kelas tidak valid."},400,origin);
  if(digits.length<9||digits.length>15) return respond({error:"Nomor WhatsApp orang tua tidak valid."},400,origin);
  const service=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const ip=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown",ipHash=await hashIp(ip);
  const {count,error:countError}=await service.from("public_registration_rate_limits").select("id",{count:"exact",head:true})
    .eq("ip_hash",ipHash).gte("created_at",new Date(Date.now()-3600000).toISOString());
  if(countError) return respond({error:"Layanan pendaftaran sedang disiapkan. Coba kembali nanti."},503,origin);
  if((count||0)>=10) return respond({error:"Batas pengiriman formulir tercapai. Coba lagi satu jam kemudian."},429,origin);
  const {error:rateError}=await service.from("public_registration_rate_limits").insert({ip_hash:ipHash});
  if(rateError) return respond({error:"Pendaftaran belum dapat diproses. Coba kembali."},503,origin);
  const [active,pending]=await Promise.all([
    service.from("students").select("id,guardian_phone,status").ilike("full_name",full_name).limit(50),
    service.from("student_registration_requests").select("id,guardian_phone").ilike("full_name",full_name).eq("status","pending").limit(50),
  ]);
  if(active.error||pending.error) return respond({error:"Tidak dapat memeriksa data ganda. Silakan coba kembali."},500,origin);
  const samePhone=(value: unknown)=>String(value??"").replace(/[^0-9]/g,"")===digits;
  const duplicateActive=(active.data||[]).some(row=>samePhone(row.guardian_phone)&&!["off","nonaktif","inactive"].includes(String(row.status||"aktif").toLowerCase()));
  const duplicatePending=(pending.data||[]).some(row=>samePhone(row.guardian_phone));
  if(duplicateActive||duplicatePending) return respond({error:"Pengajuan dengan nama murid dan nomor WhatsApp orang tua tersebut sudah ada. Hubungi Admin jika perlu memperbarui data."},409,origin);
  const {error}=await service.from("student_registration_requests").insert({
    full_name,gender,education_level,school_name:school_name||null,guardian_name,guardian_phone,address,source:"public",status:"pending"
  });
  if(error) return respond({error:error.code==="23505"?"Pengajuan yang sama sudah pernah dikirim.":"Data belum berhasil dikirim. Silakan coba kembali."},error.code==="23505"?409:500,origin);
  return respond({success:true,message:"Pengajuan berhasil dikirim dan menunggu verifikasi Admin BIMBEL FUN."},200,origin);
});
