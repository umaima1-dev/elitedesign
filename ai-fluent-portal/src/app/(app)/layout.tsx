import { requireUser } from "@/lib/auth";
import { getNavData } from "@/lib/nav-data";
import Sidebar from "@/components/Sidebar";
import ChatWidget from "@/components/ChatWidget";
import { APP_NAME } from "@/lib/curriculum";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireUser();
  const nav = await getNavData(user.id, profile.role === "admin");
  const name = profile.full_name || profile.username;
  return (
    <div className="app">
      <Sidebar nav={nav} name={name} isAdmin={profile.role === "admin"} appName={APP_NAME} />
      <main className="main">{children}</main>
      <ChatWidget firstName={name.split(" ")[0]} />
    </div>
  );
}
