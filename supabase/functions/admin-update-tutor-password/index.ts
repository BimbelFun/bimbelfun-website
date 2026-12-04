import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return respond({ error: "Method tidak diizinkan." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("BIMBELFUN_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("BIMBELFUN_SECRET_KEY");
  if (!url || !anonKey || !serviceKey) return respond({ error: "Konfigurasi fungsi belum lengkap." }, 500);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return respond({ error: "Silakan login sebagai Admin." }, 401);

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser();
  if (authError || !authData.user) return respond({ error: "Sesi login tidak valid." }, 401);

  const service = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: adminProfile, error: profileError } = await service
    .from("profiles").select("role").eq("user_id", authData.user.id).maybeSingle();
  if (profileError || String(adminProfile?.role || "").trim().toLowerCase() !== "admin") {
    return respond({ error: "Hanya Admin yang dapat mengubah kata sandi Tentor." }, 403);
  }

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return respond({ error: "Data formulir tidak valid." }, 400); }
  const tutorId = String(input.tutor_id || "").trim();
  const password = String(input.password || "");
  if (!tutorId || password.length < 8) {
    return respond({ error: "Pilih akun Tentor dan gunakan kata sandi minimal 8 karakter." }, 400);
  }

  const { data: tutor, error: tutorError } = await service
    .from("tutors").select("id,profile_user_id").eq("id", tutorId).maybeSingle();
  if (tutorError || !tutor?.profile_user_id) return respond({ error: "Akun login Tentor tidak ditemukan atau belum terhubung." }, 404);

  const { error: updateError } = await service.auth.admin.updateUserById(tutor.profile_user_id, { password });
  if (updateError) return respond({ error: "Gagal memperbarui kata sandi: " + updateError.message }, 400);

  return respond({ success: true, message: "Kata sandi Tentor berhasil diperbarui." });
});
