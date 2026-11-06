import { useEffect, useState } from "react";
import { EscalationProvider } from "./lib/escalation";
import { apiFetch, clearAccessToken, getAccessToken } from "./lib/api";

import Layout from "./components/Layout";
import AuthPage from "./components/AuthPage";
import Dashboard from "./pages/Dashboard";
import ConversationReview from "./pages/ConversationReview";
import IntentClassification from "./pages/IntentClassification";
import ReplyStudio from "./pages/ReplyStudio";
import EscalationCenter from "./pages/EscalationCenter";
import Evaluation from "./pages/Evaluation";
import GoldenDataset from "./pages/GoldenDataset";
import FailureAnalysis from "./pages/FailureAnalysis";
import HumanReview from "./pages/HumanReview";
import Settings from "./pages/Settings";
import SystemDiagram from "./pages/SystemDiagram";
import PersonaFlow from "./pages/PersonaFlow";
import AgentWorkspace from "./pages/AgentWorkspace";

import CustomerLayout from "./customer/CustomerLayout";
import SupportHome from "./customer/SupportHome";
import ChatPage from "./customer/ChatPage";
import MyTickets from "./customer/MyTickets";
import OrderStatus from "./customer/OrderStatus";

type User = { id: string; name: string; email: string; role: "customer" | "admin" };
type Mode = "admin" | "customer";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [mode, setMode] = useState<Mode>("customer");
  const [adminPage, setAdminPage] = useState("dashboard");
  const [customerPage, setCustomerPage] = useState("home");
  const isConversationReview = mode === "admin" && adminPage === "conversations";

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
          setMode(signedInUser.role === "admin" ? "admin" : "customer");
        }
      })
      .catch(() => clearAccessToken())
      .finally(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      setMode("customer");
    };
    window.addEventListener("supportmind:session-expired", expireSession);
    return () => window.removeEventListener("supportmind:session-expired", expireSession);
  }, []);

  function signOut() {
    void apiFetch("/auth/logout", { method: "POST" }).catch(() => undefined);
    clearAccessToken();
    setUser(null);
    setMode("customer");
  }

  function renderAdminPage() {
    switch (adminPage) {
      case "dashboard": return <Dashboard onNavigate={setAdminPage} />;
      case "conversations": return <ConversationReview />;
      case "intents": return <IntentClassification />;
      case "reply-studio": return <ReplyStudio />;
      case "escalations": return <EscalationCenter />;
      case "evaluation": return <Evaluation />;
      case "golden-dataset": return <GoldenDataset />;
      case "failure-analysis": return <FailureAnalysis />;
      case "human-review": return <HumanReview />;
      case "settings": return <Settings />;
      case "system-diagram": return <SystemDiagram />;
      case "persona-flow": return <PersonaFlow />;
      case "agent-workspace": return <AgentWorkspace />;
      default: return <Dashboard onNavigate={setAdminPage} />;
    }
  }

  function renderCustomerPage() {
    switch (customerPage) {
      case "home": return <SupportHome onNavigate={setCustomerPage} />;
      case "chat": return <ChatPage />;
      case "tickets": return <MyTickets onNavigate={setCustomerPage} />;
      case "orders": return <OrderStatus onNavigate={setCustomerPage} />;
      default: return <SupportHome onNavigate={setCustomerPage} />;
    }
  }

  if (checkingSession) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-black/60">Checking your session...</main>;
  }
  if (!user) return <AuthPage onAuthenticated={(signedInUser) => {
    setUser(signedInUser);
    setMode(signedInUser.role === "admin" ? "admin" : "customer");
  }} />;

  return (
    <EscalationProvider>
      <div className={isConversationReview ? "cr-portal-shell" : "relative"}>
        {user.role === "admin" && (
          <div className={isConversationReview ? "cr-portal-switcher" : "fixed bottom-5 right-5 z-50 flex items-center gap-1 rounded-full border border-black bg-black p-1"} role="group" aria-label="Portal selection">
            <button onClick={() => setMode("customer")} className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${mode === "customer" ? "bg-white text-black" : "text-white hover:bg-white/20"}`}>Customer Portal</button>
            <button onClick={() => setMode("admin")} className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${mode === "admin" ? "bg-white text-black" : "text-white hover:bg-white/20"}`}>Admin Portal</button>
            <button onClick={signOut} className="rounded-lg px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/20">Sign out</button>
          </div>
        )}

        {mode === "admin" && user.role === "admin" ? (
          <Layout activePage={adminPage} onNavigate={setAdminPage}>
            {renderAdminPage()}
          </Layout>
        ) : (
          <CustomerLayout activePage={customerPage} onNavigate={setCustomerPage} user={user} onLogout={signOut}>
            {renderCustomerPage()}
          </CustomerLayout>
        )}
      </div>
    </EscalationProvider>
  );
}
