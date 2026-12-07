# Public student registration deployment

1. Apply migration `20261207180000_public_student_registration_rate_limit.sql` in Supabase SQL Editor.
2. Deploy Edge Function `public-student-registration`.
3. In Edge Function settings, turn **Verify JWT with legacy secret** OFF. The function validates its own allowed website origin and writes with the server-side secret key.
4. Confirm the existing Supabase secret `BIMBELFUN_SECRET_KEY` is configured. Do not add the secret to website files.
5. The public page is `https://bimbelfun-website.vercel.app/daftar.html`.

The form creates a row in `public.students` with status `aktif`. It does not create a package, class, schedule, payment, invoice, or tutor assignment. The form checks for an existing active row with the same student name and guardian phone, and rate-limits submissions by hashed source IP.
