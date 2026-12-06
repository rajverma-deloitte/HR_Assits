import { useEffect, useState } from "react";
import { EscalationProvider } from "./lib/escalation";
import { apiFetch, clearAccessToken, getAccessToken } from "./lib/api";

import WorkspaceLayout from "./components/WorkspaceLayout";
import AuthPage from "./components/AuthPage";
import Dashboard from "./pages/Dashboard";
import AdminChat from "./pages/AdminChat";
import EscalatedCases from "./pages/EscalatedCases";

import ChatPage from "./customer/ChatPage";
import EmployeeProfile from "./customer/EmployeeProfile";
import MyRequests from "./customer/MyTickets";

type User = { id: string; name: string; email: string; role: "customer" | "admin" };

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [adminPage, setAdminPage] = useState("dashboard");
  const [customerPage, setCustomerPage] = useState("chat");

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    void apiFetch("/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Session is invalid.");
        const signedInUser = await response.json() as User;
        if (active) {
          setUser(signedInUser);
        }
      })
      .catch(() => clearAccessToken())
      .finally(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
    };
    window.addEventListener("supportmind:session-expired", expireSession);
    return () => window.removeEventListener("supportmind:session-expired", expireSession);
  }, []);

  function signOut() {
    void apiFetch("/auth/logout", { method: "POST" }).catch(() => undefined);
    clearAccessToken();
    setUser(null);
  }

  function renderCustomerPage() {
    switch (customerPage) {
      case "chat": return <ChatPage />;
      case "requests": return <MyRequests onNavigate={setCustomerPage} />;
      case "profile": return <EmployeeProfile />;
      default: return <ChatPage />;
    }
  }

  if (checkingSession) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-black/60">Checking your session...</main>;
  }
  if (!user) return <AuthPage onAuthenticated={(signedInUser) => {
    setUser(signedInUser);
  }} />;

  return (
    <EscalationProvider key={user.id} customer={user}>
      <div className="relative">
        {user.role === "admin" ? (
          <WorkspaceLayout user={user} activePage={adminPage} onNavigate={setAdminPage} onLogout={signOut}>
            <div hidden={adminPage !== "dashboard"}><Dashboard onNavigate={setAdminPage} /></div>
            {adminPage === "cases" && <EscalatedCases currentAdminId={user.id} />}
            <div hidden={adminPage !== "employees"}><AdminChat /></div>
          </WorkspaceLayout>
        ) : (
          <WorkspaceLayout activePage={customerPage} onNavigate={setCustomerPage} user={user} onLogout={signOut}>
            {renderCustomerPage()}
          </WorkspaceLayout>
        )}
      </div>
    </EscalationProvider>
  );
}
