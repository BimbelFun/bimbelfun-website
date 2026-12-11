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

function makeTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, value => alphabet[value % alphabet.length]).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return respond({ error: "Method tidak diizinkan." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("BIMBELFUN_PUBLISHABLE_KEY");
  const secretKey = Deno.env.get("BIMBELFUN_SECRET_KEY");
  if (!url || !publishableKey || !secretKey) {
    console.error("Konfigurasi admin-user-management belum lengkap.");
    return respond({ error: "Layanan manajemen akun belum siap." }, 500);
  }

  const authorization = req.headers.get("Authorization") || "";
  const accessToken = authorization.replace(/^Bearer\s+/i, "");
  if (!accessToken) return respond({ error: "Sesi Admin tidak ditemukan." }, 401);

  const userClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !authData.user) return respond({ error: "Sesi login tidak valid." }, 401);

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: adminProfile, error: adminProfileError } = await admin
    .from("profiles")
    .select("role")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (adminProfileError || String(adminProfile?.role || "").toLowerCase() !== "admin") {
    return respond({ error: "Akses khusus Admin." }, 403);
  }

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return respond({ error: "Permintaan tidak valid." }, 400);
  }

  const action = String(input.action || "");
  if (action === "list") {
    const { data: profiles, error } = await admin
      .from("profiles")
      .select("user_id,full_name,username,role")
      .ilike("role", "tentor")
      .order("full_name", { ascending: true });
    if (error) {
      console.error("Gagal membaca profil Tentor:", error.message);
      return respond({ error: "Data akun Tentor gagal dimuat." }, 500);
    }

    const users = await Promise.all((profiles || []).map(async profile => {
      const { data, error: userError } = await admin.auth.admin.getUserById(profile.user_id);
      if (userError || !data.user) {
        return {
          user_id: profile.user_id,
          full_name: profile.full_name,
          username: profile.username,
          email: null,
          email_confirmed_at: null,
          last_sign_in_at: null,
        };
      }
      return {
        user_id: profile.user_id,
        full_name: profile.full_name,
        username: profile.username,
        email: data.user.email || null,
        email_confirmed_at: data.user.email_confirmed_at || null,
        last_sign_in_at: data.user.last_sign_in_at || null,
      };
    }));
    return respond({ users });
  }

  if (action === "reset_password") {
    const userId = String(input.user_id || "");
    if (!userId) return respond({ error: "Akun Tentor belum dipilih." }, 400);

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("user_id,role")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileError || !profile || String(profile.role || "").toLowerCase() !== "tentor") {
      return respond({ error: "Akun Tentor tidak ditemukan." }, 404);
    }

    const temporaryPassword = makeTemporaryPassword();
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
      password: temporaryPassword,
    });
    if (updateError) {
      console.error("Reset password gagal:", updateError.message);
      return respond({ error: "Kata sandi sementara gagal dibuat." }, 500);
    }
    return respond({
      temporary_password: temporaryPassword,
      message: "Kata sandi sementara berhasil dibuat. Bagikan secara pribadi kepada Tentor.",
    });
  }

  return respond({ error: "Aksi tidak dikenali." }, 400);
});
