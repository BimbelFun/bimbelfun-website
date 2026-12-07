import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://bimbelfun-website.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:5500",
]);
const responseHeaders = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const respond = (body: unknown, status = 200, origin = "https://bimbelfun-website.vercel.app") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...responseHeaders(origin), "Content-Type": "application/json" },
  });

const clean = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const allowedLevels = new Set([
  "PAUD", "TK A", "TK B",
  "SD KELAS 1", "SD KELAS 2", "SD KELAS 3", "SD KELAS 4", "SD KELAS 5", "SD KELAS 6",
  "SMP KELAS 7", "SMP KELAS 8", "SMP KELAS 9",
  "SMA KELAS 10", "SMA KELAS 11", "SMA KELAS 12",
]);

async function hashIp(ip: string) {
  const bytes = new TextEncoder().encode(ip + ":" + (Deno.env.get("REGISTRATION_RATE_SALT") || "bimbelfun-public-registration"));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (!allowedOrigins.has(origin)) return new Response("Origin tidak diizinkan.", { status: 403 });
  const cors = responseHeaders(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return respond({ error: "Metode tidak diizinkan." }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("BIMBELFUN_SECRET_KEY");
  if (!url || !serviceKey) return respond({ error: "Konfigurasi pendaftaran belum lengkap. Silakan hubungi Admin." }, 500, origin);

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return respond({ error: "Data formulir tidak valid." }, 400, origin); }
  if (clean(input.website, 200)) return respond({ success: true }, 200, origin);

  const fullName = clean(input.full_name, 150);
  const gender = clean(input.gender, 20);
  const educationLevel = clean(input.education_level, 30);
  const schoolName = clean(input.school_name, 150);
  const guardianName = clean(input.guardian_name, 150);
  const guardianPhone = clean(input.guardian_phone, 24);
  const address = clean(input.address, 1000);
  const phoneDigits = guardianPhone.replace(/[^0-9]/g, "");

  if (fullName.length < 2 || guardianName.length < 2 || address.length < 8) {
    return respond({ error: "Nama murid, nama orang tua, dan alamat lengkap wajib diisi." }, 400, origin);
  }
  if (!["Perempuan", "Laki-laki"].includes(gender)) return respond({ error: "Jenis kelamin belum dipilih." }, 400, origin);
  if (!allowedLevels.has(educationLevel)) return respond({ error: "Jenjang atau kelas tidak valid." }, 400, origin);
  if (phoneDigits.length < 9 || phoneDigits.length > 15) return respond({ error: "Nomor WhatsApp orang tua tidak valid." }, 400, origin);

  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = await hashIp(forwarded);
  const { count, error: countError } = await service
    .from("public_registration_rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (countError) return respond({ error: "Layanan pendaftaran sedang disiapkan. Silakan coba kembali nanti." }, 503, origin);
  if ((count || 0) >= 10) return respond({ error: "Batas pengiriman formulir dari jaringan ini tercapai. Silakan coba lagi satu jam kemudian." }, 429, origin);

  const { error: rateError } = await service.from("public_registration_rate_limits").insert({ ip_hash: ipHash });
  if (rateError) return respond({ error: "Pendaftaran belum dapat diproses. Silakan coba kembali." }, 503, origin);

  const normalizedPhone = phoneDigits.replace(/^0/, "62");
  const { data: possibleDuplicates, error: duplicateError } = await service
    .from("students")
    .select("id")
    .ilike("full_name", fullName)
    .eq("guardian_phone", guardianPhone)
    .eq("status", "aktif")
    .limit(1);
  if (duplicateError) return respond({ error: "Tidak dapat memeriksa data murid. Silakan coba kembali." }, 500, origin);
  if (possibleDuplicates?.length) {
    return respond({ error: "Data murid dengan nama dan nomor WhatsApp orang tua tersebut sudah terdaftar. Silakan hubungi Admin jika ingin memperbarui data." }, 409, origin);
  }

  const { data: student, error: insertError } = await service.from("students").insert({
    full_name: fullName,
    gender,
    education_level: educationLevel,
    school_name: schoolName || null,
    guardian_name: guardianName,
    guardian_phone: guardianPhone,
    address,
    status: "aktif",
  }).select("id").single();
  if (insertError || !student) return respond({ error: "Data belum berhasil disimpan. Silakan coba kembali atau hubungi Admin." }, 500, origin);

  return respond({ success: true, student_id: student.id, message: "Pendaftaran berhasil." }, 200, origin);
});