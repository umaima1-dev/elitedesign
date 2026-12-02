// Creates (or promotes) the first admin account.
// Usage: npm run create-admin -- <username> <password> "Full Name"
import { createClient } from "@supabase/supabase-js";

const [username, password, fullName = ""] = process.argv.slice(2);
if (!username || !password) {
  console.error('Usage: npm run create-admin -- <username> <password> "Full Name"');
  process.exit(1);
}
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}
const domain = process.env.STUDENT_EMAIL_DOMAIN || "students.aisavvyfounders.com";
const uname = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
const email = `${uname}@${domain}`;

const sb = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username: uname } });
if (error) {
  console.error("Could not create user:", error.message);
  process.exit(1);
}
const { error: pErr } = await sb.from("profiles").insert({ id: data.user.id, username: uname, full_name: fullName || null, role: "admin" });
if (pErr) {
  await sb.auth.admin.deleteUser(data.user.id);
  console.error("Could not create profile:", pErr.message);
  process.exit(1);
}
console.log(`Admin created. Sign in at /login with username "${uname}".`);
