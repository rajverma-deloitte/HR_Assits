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
    <main className="min-h-screen bg-figma-soft px-4 py-10 sm:px-8">
      <div className="mx-auto grid min-h-[min(760px,calc(100vh-5rem))] max-w-6xl overflow-hidden rounded-xl border border-figma-hairline bg-white shadow-sm lg:grid-cols-[1.05fr_.95fr]">
        <section className="flex flex-col justify-between bg-black p-8 text-white sm:p-12">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-figma-lilac text-black" aria-hidden="true">S</div>
            <span className="font-semibold tracking-tight">SupportMind</span>
          </div>
          <div className="max-w-lg py-16">
            <p className="mb-4 font-mono text-xs uppercase tracking-[.2em] text-white/60">Support, made human</p>
            <h1 className="text-4xl font-light leading-tight tracking-tight sm:text-5xl">Every question deserves a thoughtful answer.</h1>
            <p className="mt-6 max-w-md text-base leading-7 text-white/70">Sign in to get support, follow your requests, or manage customer conversations.</p>
          </div>
          <p className="text-xs text-white/50">Secure access · Customer and operations portals</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md">
            <p className="text-sm font-medium text-black/50">{creatingAccount ? "Create your account" : "Welcome back"}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{creatingAccount ? "Get started" : "Sign in"}</h2>
            <p className="mt-3 text-sm leading-6 text-black/60">
              {creatingAccount ? "Create a customer account to start and track support requests." : "Use your customer account or administrator credentials."}
            </p>

            <form className="mt-8 space-y-5" onSubmit={(event) => void submit(event)}>
              {creatingAccount && (
                <label className="block text-sm font-medium">
                  Full name
                  <input autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-md border border-figma-hairline px-3 py-3 outline-none focus:border-black" />
                </label>
              )}
              <label className="block text-sm font-medium">
                Email address
                <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-md border border-figma-hairline px-3 py-3 outline-none focus:border-black" />
              </label>
              <label className="block text-sm font-medium">
                Password
                <input type="password" autoComplete={creatingAccount ? "new-password" : "current-password"} required minLength={creatingAccount ? 12 : 1} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-md border border-figma-hairline px-3 py-3 outline-none focus:border-black" />
                {creatingAccount && <span className="mt-1 block text-xs font-normal text-black/50">Use at least 12 characters.</span>}
              </label>
              {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
              <button type="submit" disabled={busy} className="w-full rounded-md bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-black/80 disabled:cursor-wait disabled:opacity-60">
                {busy ? "Please wait..." : creatingAccount ? "Create customer account" : "Sign in"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-black/60">
              {creatingAccount ? "Already have an account?" : "New to SupportMind?"}{" "}
              <button type="button" onClick={() => { setError(""); setCreatingAccount(!creatingAccount); }} className="font-semibold text-black underline underline-offset-4">
                {creatingAccount ? "Sign in" : "Create a customer account"}
              </button>
            </p>
            <p className="mt-8 border-t border-figma-hairline pt-5 text-xs leading-5 text-black/50">
              Administrator accounts are provisioned by your deployment administrator; public registration creates customer accounts only.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
