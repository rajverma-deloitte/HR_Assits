import { FormEvent, useState } from "react";
import { API_URL, responseError, saveAccessToken } from "../lib/api";

type User = { id: string; name: string; email: string; role: "customer" | "admin" };

export default function AuthPage({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/auth/${creatingAccount ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(creatingAccount ? { name, email, password } : { email, password }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const session = await response.json();
      saveAccessToken(session.access_token);
      onAuthenticated(session.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#f6f8f5] text-[#191d19]">
      <header className="border-b border-[#e4e9e1] bg-white"><div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-8"><span className="text-[23px] font-bold leading-none">Deloitte<span className="text-[#86bc25]">.</span></span><span className="h-6 w-px bg-[#dde3da]" /><span className="text-sm font-semibold">HR Assist</span></div></header>
      <div className="flex flex-1 items-center justify-center px-5 py-12">
        <section className="w-full max-w-[410px]">
          <div className="mb-8"><span className="mb-4 block h-1 w-12 bg-[#86bc25]" /><p className="text-xs font-semibold uppercase text-[#60705b]">Employee services</p><h1 className="mt-2 text-3xl font-semibold">{creatingAccount ? "Create account" : "Sign in"}</h1><p className="mt-2 text-sm text-[#687069]">{creatingAccount ? "Create your employee account." : "Welcome to your HR workspace."}</p></div>
          <form className="space-y-5" onSubmit={(event) => void submit(event)}>
            {creatingAccount && <label className="block text-sm font-medium">Full name<input autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-12 w-full rounded-md border border-[#d6ddd2] bg-white px-3 outline-none focus:border-[#86bc25] focus:ring-2 focus:ring-[#86bc25]/20" /></label>}
            <label className="block text-sm font-medium">Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full rounded-md border border-[#d6ddd2] bg-white px-3 outline-none focus:border-[#86bc25] focus:ring-2 focus:ring-[#86bc25]/20" /></label>
            <label className="block text-sm font-medium">Password<input type="password" autoComplete={creatingAccount ? "new-password" : "current-password"} required minLength={creatingAccount ? 12 : 1} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full rounded-md border border-[#d6ddd2] bg-white px-3 outline-none focus:border-[#86bc25] focus:ring-2 focus:ring-[#86bc25]/20" />{creatingAccount && <span className="mt-1.5 block text-xs font-normal text-[#687069]">At least 12 characters.</span>}</label>
            {error && <p role="alert" className="rounded-md border border-[#e6baba] bg-[#fff4f4] px-3 py-2 text-sm text-[#9b2424]">{error}</p>}
            <button type="submit" disabled={busy} className="h-12 w-full rounded-md bg-[#191d19] px-4 text-sm font-semibold text-white hover:bg-[#303a2d] disabled:opacity-60">{busy ? "Please wait..." : creatingAccount ? "Create account" : "Sign in"}</button>
          </form>
          <p className="mt-7 border-t border-[#e1e6de] pt-6 text-sm text-[#687069]">{creatingAccount ? "Already have an account?" : "Don't have an account?"}{" "}<button type="button" onClick={() => { setError(""); setCreatingAccount(!creatingAccount); }} className="font-semibold text-[#334c18] underline underline-offset-4">{creatingAccount ? "Sign in" : "Create account"}</button></p>
        </section>
      </div>
      <footer className="px-5 py-5 text-center text-xs text-[#818a80]">HR Assist · Employee services</footer>
    </main>
  );
}
