import type { ReactNode } from "react";
import { Inbox, LayoutDashboard, LogOut, MessageSquareText, UserRound } from "lucide-react";

type User = { name: string; email: string; role: "customer" | "admin" };

export default function WorkspaceLayout({ user, activePage, onNavigate, onLogout, children }: {
  user: User;
  activePage: string;
  onNavigate: (page: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const items = user.role === "admin"
    ? [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { id: "cases", label: "Escalated cases", icon: Inbox }, { id: "employees", label: "Agent chat", icon: MessageSquareText }]
    : [{ id: "chat", label: "Agent chat", icon: MessageSquareText }, { id: "requests", label: "My requests", icon: Inbox }, { id: "profile", label: "My details", icon: UserRound }];

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#171a18]">
      <header className="border-b border-[#e4e8e2] bg-white">
        <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-2 px-4 sm:px-7">
          <button type="button" onClick={() => onNavigate(items[0].id)} className="flex shrink-0 items-center gap-3 py-3 text-left" aria-label="HR Assist home">
            <span className="text-[22px] font-bold leading-none">Deloitte<span className="text-[#86bc25]">.</span></span>
            <span className="h-6 w-px bg-[#dfe3dd]" />
            <span className="text-sm font-semibold">HR Assist</span>
          </button>
          <nav aria-label={user.role === "admin" ? "Admin navigation" : "Employee navigation"} className="order-3 flex w-full gap-6 sm:order-none sm:w-auto sm:self-stretch">
            {items.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => onNavigate(id)} aria-current={activePage === id ? "page" : undefined} className={`flex min-h-11 items-center gap-2 border-b-2 text-sm font-medium ${activePage === id ? "border-[#86bc25] text-black" : "border-transparent text-[#626a62] hover:text-black"}`}>
                <Icon size={16} aria-hidden="true" />{label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <div className="max-w-40 truncate text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-[#687069]">{user.role === "admin" ? "HR administrator" : "Employee"}</div>
            </div>
            <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out" className="flex size-10 items-center justify-center rounded-md border border-[#dfe4dd] text-[#464e47] hover:bg-[#f1f5ee]"><LogOut size={17} /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px]">{children}</main>
    </div>
  );
}