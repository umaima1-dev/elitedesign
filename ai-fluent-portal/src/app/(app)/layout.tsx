import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import ChatWidget from "@/components/ChatWidget";
import { APP_NAME } from "@/lib/curriculum";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="brand">
            {APP_NAME} <small>AI Savvy Founders</small>
          </Link>
          <nav className="nav">
            {profile.role === "admin" && <Link href="/admin">Admin</Link>}
            <span className="small" style={{ opacity: 0.7 }}>
              {profile.full_name || profile.username}
            </span>
            <form action={signOut}>
              <button>Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <ChatWidget />
    </>
  );
}
