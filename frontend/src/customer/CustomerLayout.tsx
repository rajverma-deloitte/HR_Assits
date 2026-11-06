import React, { useState } from 'react'

const navLinks = [
  { id: 'home', label: 'Support Home' },
  { id: 'chat', label: 'Chat with AI' },
  { id: 'tickets', label: 'My Tickets' },
  { id: 'orders', label: 'Order Status' },
]

export default function CustomerLayout({
  activePage,
  onNavigate,
  user,
  onLogout,
  children,
}: {
  activePage: string
  onNavigate: (p: string) => void
  user?: { name: string; email: string }
  onLogout?: () => void
  children: React.ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-40 bg-white border-b border-figma-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 grid grid-cols-[1fr_auto] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
          {/* Logo */}
          <button onClick={() => onNavigate('home')} className="flex items-center gap-2 justify-self-start cursor-pointer">
            <div className="w-7 h-7 rounded-full bg-black flex items-center justify-center">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <span className="text-[14px] leading-5 font-semibold text-black">SupportMind</span>
          </button>

          {/* Desktop nav */}
          <nav aria-label="Support navigation" className="hidden lg:flex items-center justify-center gap-3 xl:gap-6 h-full">
            {navLinks.map(link => (
              <button
                key={link.id}
                onClick={() => onNavigate(link.id)}
                aria-current={activePage === link.id ? 'page' : undefined}
                className={`h-full px-1 border-b-2 whitespace-nowrap text-[13px] font-medium transition-colors cursor-pointer ${
                  activePage === link.id
                    ? 'border-black text-black'
                    : 'border-transparent text-black/60 hover:text-black'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="justify-self-end flex items-center gap-2">
            {/* User avatar */}
            <div role="group" aria-label={`Signed in as ${user?.name ?? 'John Doe'}`} className="flex items-center gap-2 shrink-0 rounded-md border border-emerald-200 bg-figma-mint px-2.5 py-1.5">
              <div aria-label={user?.name ?? 'John Doe'} className="w-7 h-7 rounded-full bg-black flex items-center justify-center text-white text-[11px] font-semibold">
                {(user?.name ?? 'John Doe').split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
              </div>
              <span className="text-[12px] font-semibold whitespace-nowrap text-black">{user?.name ?? 'John Doe'}</span>
              {onLogout && <button onClick={onLogout} className="ml-1 text-[11px] font-semibold text-black/60 underline underline-offset-2">Sign out</button>}
            </div>

            {/* Mobile menu */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-support-navigation"
              className="lg:hidden size-10 rounded-md p-2 text-black hover:bg-figma-soft cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={menuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <nav id="mobile-support-navigation" aria-label="Mobile support navigation" className="lg:hidden border-t border-figma-hairline-soft px-4 py-3 space-y-1">
            {navLinks.map(link => (
              <button
                key={link.id}
                onClick={() => { onNavigate(link.id); setMenuOpen(false) }}
                aria-current={activePage === link.id ? 'page' : undefined}
                className={`w-full text-left px-3 py-2 rounded-md text-[13px] font-medium cursor-pointer ${
                  activePage === link.id ? 'bg-figma-soft text-black' : 'text-black/60'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Page */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="mt-24 bg-black text-white">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-20 sm:px-8 sm:pt-32">
          <div className="mb-14 text-6xl font-light tracking-[-0.04em] sm:text-7xl">
            SupportMind
          </div>

          <div className="grid grid-cols-1 gap-12 pb-16 sm:grid-cols-3 sm:gap-16">
            <div>
              <div className="mb-7 font-mono text-sm uppercase tracking-widest">Support</div>
              <div className="flex flex-col items-start gap-4 text-xl font-light sm:text-2xl">
                <a href="#" className="hover:underline">Help Center</a>
                <a href="#" className="hover:underline">Safety</a>
                <a href="#" className="hover:underline">Contact us</a>
              </div>
            </div>

            <div>
              <div className="mb-7 font-mono text-sm uppercase tracking-widest">AI Support</div>
              <div className="flex flex-col items-start gap-4 text-xl font-light sm:text-2xl">
                <a href="#" className="hover:underline">How it works</a>
                <a href="#" className="hover:underline">Responsible AI</a>
                <a href="#" className="hover:underline">System status</a>
              </div>
            </div>

            <div>
              <div className="mb-7 font-mono text-sm uppercase tracking-widest">SupportMind</div>
              <div className="flex flex-col items-start gap-4 text-xl font-light sm:text-2xl">
                <a href="#" className="hover:underline">About</a>
                <a href="#" className="hover:underline">Accessibility</a>
                <a href="#" className="hover:underline">Careers</a>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-5 border-t border-white/20 pt-8 font-mono text-xs uppercase tracking-widest sm:flex-row sm:items-center sm:justify-between sm:text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span>© 2026 SupportMind AI</span>
              <span aria-hidden="true">·</span>
              <a href="#" className="hover:underline">Privacy</a>
              <span aria-hidden="true">·</span>
              <a href="#" className="hover:underline">Terms</a>
            </div>
            <div className="flex items-center gap-3">
              <span>English (US)</span>
              <span aria-hidden="true">·</span>
              <span>USD</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
