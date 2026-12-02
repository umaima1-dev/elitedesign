"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/login/actions";
import { CalendarIcon, CheckIcon, CloseIcon, ExternalIcon, HomeIcon, LibraryIcon, LockIcon, MenuIcon } from "@/components/icons";
import { fmtShort } from "@/lib/calendar";
import type { NavData } from "@/lib/nav-data";

type Props = {
  nav: NavData;
  name: string;
  isAdmin: boolean;
  appName: string;
};

export default function Sidebar({ nav, name, isAdmin, appName }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile drawer after navigating.
  useEffect(() => setOpen(false), [pathname]);

  const is = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const next = nav.lessons.find((l) => !l.locked && l.status !== "complete");

  return (
    <>
      <div className="mobilebar">
        <button className="iconbtn" onClick={() => setOpen(true)} aria-label="Open menu">
          <MenuIcon />
        </button>
        <b className="serif">{appName}</b>
        <span className="mobilebar-pct">{nav.pct}%</span>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="side-top">
          <Link href="/" className="side-brand">
            <span className="serif">
              AI Savvy <i>Founders</i>
            </span>
            <small>{appName} · 14 days</small>
          </Link>
          <button className="iconbtn side-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <CloseIcon />
          </button>
        </div>

        <Link href="/" className="side-progress">
          <div className="side-progress-row">
            <span>Your progress</span>
            <b>{nav.pct}%</b>
          </div>
          <div className="meter">
            <i style={{ width: `${nav.pct}%` }} />
          </div>
          <small>
            {nav.done} of {nav.total} days complete
          </small>
        </Link>

        <nav className="side-nav">
          <Link href="/" className={is("/") ? "on" : ""}>
            <HomeIcon /> Home
          </Link>
          <Link href="/calendar" className={is("/calendar") ? "on" : ""}>
            <CalendarIcon /> Calendar
          </Link>
          <Link href="/resources" className={is("/resources") ? "on" : ""}>
            <LibraryIcon /> Resource library
          </Link>
        </nav>

        <p className="side-label">Your 14 days</p>
        <nav className="side-days">
          {nav.lessons.map((l) =>
            l.locked ? (
              <span key={l.id} className="locked-day" title={`Opens ${l.unlockIso ?? ""}`}>
                <span className="dot locked">
                  <LockIcon width={11} height={11} />
                </span>
                <span className="side-day-title">{l.title}</span>
                {l.unlockIso && <small>{fmtShort(l.unlockIso)}</small>}
              </span>
            ) : (
              <Link
                key={l.id}
                href={`/lesson/${l.day}`}
                className={`${is(`/lesson/${l.day}`) ? "on" : ""} ${next?.day === l.day ? "next" : ""}`}
                title={l.title}
              >
                <span className={`dot ${l.status}`}>{l.status === "complete" ? <CheckIcon width={11} height={11} /> : l.day}</span>
                <span className="side-day-title">{l.title}</span>
              </Link>
            ),
          )}
        </nav>

        <p className="side-label">Your dashboards</p>
        <nav className="side-tools">
          {nav.links.map((l) => {
            const live = !!l.url && l.url !== "#";
            return live ? (
              <a key={l.id} href={l.url!} target="_blank" rel="noopener noreferrer">
                {l.title} <ExternalIcon width={14} height={14} />
              </a>
            ) : (
              <span key={l.id} className="off">
                {l.title} <small>soon</small>
              </span>
            );
          })}
        </nav>

        <div className="side-foot">
          <div>
            <b>{name}</b>
            {isAdmin && (
              <Link href="/admin" className="side-admin">
                Admin area
              </Link>
            )}
          </div>
          <form action={signOut}>
            <button className="linkbtn">Sign out</button>
          </form>
        </div>
      </aside>
    </>
  );
}
