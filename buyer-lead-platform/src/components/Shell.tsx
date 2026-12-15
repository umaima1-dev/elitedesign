"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/client";

const LINKS = [["/", "Leads"], ["/sources", "Sources"], ["/signals", "Demand"], ["/listings", "Listings"], ["/targets", "Targets"], ["/import", "Import"], ["/export", "Export"], ["/removal", "Removal"]];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
      else setReady(true);
    });
  }, [router]);
  if (!ready) return <p className="muted pad">Loading…</p>;
  return (
    <div>
      <header className="bar">
        <strong>Buyer Leads</strong>
        <nav>
          {LINKS.map(([h, t]) => (
            <Link key={h} href={h} className={path === h ? "on" : ""}>{t}</Link>
          ))}
        </nav>
        <button className="ghost" onClick={async () => { await supabase().auth.signOut(); router.replace("/login"); }}>Sign out</button>
      </header>
      <main className="pad">{children}</main>
    </div>
  );
}
