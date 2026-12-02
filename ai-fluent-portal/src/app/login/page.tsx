"use client";

import { useFormState, useFormStatus } from "react-dom";
import { signIn, type LoginState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-block" disabled={pending}>
      {pending ? "Signing in…" : "Sign in"}
    </button>
  );
}

export default function LoginPage() {
  const [state, action] = useFormState<LoginState, FormData>(signIn, {});
  return (
    <main className="login">
      <div className="login-art">
        <span className="chip">AI Savvy Founders</span>
        <h1>
          Become <em>AI Fluent</em>
          <br />
          in 14 days.
        </h1>
        <p>Your lessons, files and tasks, all in one place. Sign in with the details the team sent you.</p>
      </div>
      <form className="login-card" action={action}>
        <h2>Welcome back</h2>
        <label className="field">
          <span>Username</span>
          <input name="username" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {state.error && <p className="error">{state.error}</p>}
        <Submit />
        <p className="muted small">Trouble signing in? Message the team and we will reset it.</p>
      </form>
    </main>
  );
}
