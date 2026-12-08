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
  const publishableKey = Deno.env.get("BIMBELFUN_PUBLISHABLE_KEY");
  const secretKey = Deno.env.get("BIMBELFUN_SECRET_KEY");
  if (!url || !publishableKey || !secretKey) {
    console.error("Konfigurasi admin-login belum lengkap.");
    return respond({ error: "Layanan login belum siap." }, 500);
  }

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return respond({ error: "Permintaan login tidak valid." }, 400);
  }

  const username = String(input.username || "").trim().toLowerCase();
  const password = String(input.password || "");
  if (!/^[a-z0-9._-]{3,30}$/.test(username) || !password) {
    return respond({ error: "Username atau password salah." }, 401);
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("user_id, role")
    .ilike("username", username)
    .maybeSingle();

  if (profileError || !profile || String(profile.role || "").toLowerCase() !== "admin") {
    return respond({ error: "Username atau password salah." }, 401);
  }

  const { data: authUser, error: userError } = await admin.auth.admin.getUserById(profile.user_id);
  const email = authUser?.user?.email;
  if (userError || !email) {
    console.error("Akun Admin tidak memiliki email Auth yang valid.");
    return respond({ error: "Akun Admin belum dikonfigurasi dengan benar." }, 401);
  }

  const auth = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    return respond({ error: "Username atau password salah." }, 401);
  }

  return respond({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
});
