"use server";

import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cleanUsername, studentEmail } from "@/lib/util";

export type LoginState = { error?: string };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = cleanUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password." };

  const sb = supabaseServer();
  const { data, error } = await sb.auth.signInWithPassword({ email: studentEmail(username), password });
  if (error || !data.user) return { error: "That username or password is not right. Check with the team if you are stuck." };

  await supabaseAdmin().from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", data.user.id);
  redirect("/");
}

export async function signOut() {
  await supabaseServer().auth.signOut();
  redirect("/login");
}
