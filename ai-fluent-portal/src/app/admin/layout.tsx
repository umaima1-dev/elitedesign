import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { APP_NAME } from "@/lib/curriculum";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/admin" className="brand">
            {APP_NAME} <small>Admin</small>
          </Link>
          <nav className="nav">
            <Link href="/">Student view</Link>
            <span className="small" style={{ opacity: 0.7 }}>
              {profile.full_name || profile.username}
            </span>
            <form action={signOut}>
              <button>Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <div className="wrap admin-shell">
        <nav className="side">
          <Link href="/admin">Progress</Link>
          <Link href="/admin/students">Students</Link>
          <Link href="/admin/lessons">Lessons and files</Link>
          <Link href="/admin/links">Dashboards (tiles)</Link>
          <Link href="/admin/calendar">Calendar</Link>
          <Link href="/admin/knowledge">Chatbot knowledge</Link>
        </nav>
        <div className="admin-main">{children}</div>
      </div>
    </>
  );
}
