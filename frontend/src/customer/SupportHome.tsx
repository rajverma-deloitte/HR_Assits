import React, { useState } from 'react'

const TopicIcon = ({ id }: { id: string }) => {
  const icons: Record<string, React.ReactNode> = {
    orders: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7H4a1 1 0 00-1 1v10a1 1 0 001 1h16a1 1 0 001-1V8a1 1 0 00-1-1z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 12v4m-2-2h4" />
      </svg>
    ),
    returns: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a4 4 0 010 8H7" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 7l-3 3 3 3" />
      </svg>
    ),
    account: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
    payments: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h2m4 0h2M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
    devices: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    subscriptions: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    ),
  }
  return <>{icons[id]}</>
}

const topics = [
  { id: 'orders', label: 'Orders & Delivery', desc: 'Track, modify, or cancel orders', cardColor: 'bg-figma-lime' },
  { id: 'returns', label: 'Returns & Refunds', desc: 'Start a return or check refund status', cardColor: 'bg-figma-lilac' },
  { id: 'account', label: 'Account & Security', desc: 'Password, two-factor auth, access', cardColor: 'bg-figma-cream' },
  { id: 'payments', label: 'Payments & Billing', desc: 'Payment methods, invoices, charges', cardColor: 'bg-figma-pink' },
  { id: 'devices', label: 'Devices & Products', desc: 'Setup, repairs, warranties', cardColor: 'bg-figma-mint' },
  { id: 'subscriptions', label: 'Subscriptions', desc: 'Manage or cancel subscriptions', cardColor: 'bg-figma-coral' },
]

const popular = [
  { q: 'How do I track my order?', views: '48k', tag: 'Orders' },
  { q: 'How long does a refund take?', views: '32k', tag: 'Refunds' },
  { q: 'I forgot my account password', views: '29k', tag: 'Account' },
  { q: 'How do I cancel my subscription?', views: '24k', tag: 'Subscriptions' },
  { q: 'My payment was declined — what now?', views: '19k', tag: 'Payments' },
  { q: 'How do I return a damaged item?', views: '17k', tag: 'Returns' },
]

const recentTickets = [
  { id: 'TKT-8821', subject: 'Order not arrived after 3 weeks', status: 'open', updated: '2h ago' },
  { id: 'TKT-8734', subject: 'Refund processed for AirPods', status: 'resolved', updated: '3 days ago' },
]

export default function SupportHome({ onNavigate }: { onNavigate: (p: string) => void }) {
  const [search, setSearch] = useState('')

  return (
    <div>
      {/* Hero */}
      <div className="color-block bg-figma-lilac text-black mx-auto max-w-7xl rounded-lg px-4 py-20 sm:px-12 sm:py-24">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white rounded-full font-mono text-xs uppercase tracking-wider mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            AI Support · Average response under 30 seconds
          </div>
          <h1 className="editorial-display mb-6">
            How can we help<br />
            <span>you today?</span>
          </h1>
          <p className="text-black text-lg font-light mb-10">
            Search our knowledge base or chat with our AI support agent — available 24/7.
          </p>

          {/* Search bar */}
          <div className="relative max-w-3xl mx-auto">
            <svg className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Describe your issue..."
              className="w-full min-h-20 pl-16 pr-24 py-5 rounded-full bg-white border-0 text-black placeholder-black text-lg focus:outline-none focus:ring-2 focus:ring-black/20"
              onKeyDown={e => e.key === 'Enter' && onNavigate('chat')}
            />
            <button
              onClick={() => onNavigate('chat')}
              aria-label="Search support"
              className="absolute right-2 top-1/2 flex size-16 -translate-y-1/2 items-center justify-center rounded-full bg-black text-white transition-colors hover:bg-black/80 cursor-pointer"
            >
              <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          </div>

          <div className="flex items-center justify-center gap-6 mt-6 text-sm text-black">
            {['Orders', 'Refunds', 'Account', 'Payments'].map(tag => (
              <button key={tag} onClick={() => onNavigate('chat')}
                className="hover:underline transition-colors cursor-pointer">
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-12 space-y-24 pb-16">
        {/* Topics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {topics.map(t => (
            <button
              key={t.label}
              onClick={() => onNavigate('chat')}
              className={`flex min-h-64 flex-col items-center justify-center rounded-lg p-8 text-center transition-transform hover:-translate-y-1 cursor-pointer ${t.cardColor}`}
            >
              <div className="mb-6 flex size-14 shrink-0 items-center justify-center rounded-full bg-white text-black">
                <TopicIcon id={t.id} />
              </div>
              <span className="mb-2 text-xl font-bold leading-tight text-black">{t.label}</span>
              <span className="text-base font-light leading-relaxed text-black">{t.desc}</span>
            </button>
          ))}
        </div>

        {/* Recent ticket alert */}
        {recentTickets.filter(t => t.status === 'open').length > 0 && (
          <div className="color-block bg-figma-lime rounded-lg p-6 sm:p-8">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-black" />
                <span className="text-sm font-semibold text-black">You have an open ticket</span>
              </div>
              <button onClick={() => onNavigate('tickets')} className="text-sm text-black hover:underline cursor-pointer">View all tickets</button>
            </div>
            {recentTickets.filter(t => t.status === 'open').map(t => (
              <div key={t.id} className="flex items-center justify-between py-2.5 border-t border-figma-hairline first:border-0">
                <div>
                  <div className="text-sm text-black font-medium">{t.subject}</div>
                  <div className="text-xs text-black mt-0.5 font-mono">{t.id} · Updated {t.updated}</div>
                </div>
                <button onClick={() => onNavigate('chat')} className="text-sm bg-black text-white px-3 py-1.5 rounded-lg hover:bg-black cursor-pointer">Continue</button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Popular articles */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-3xl font-light text-black">Popular articles</h2>
              <span className="editorial-eyebrow">Based on recent searches</span>
            </div>
            <div className="space-y-2">
              {popular.map((a, i) => (
                <button key={i} onClick={() => onNavigate('chat')}
                  className="w-full flex items-center justify-between p-4 rounded-lg border border-figma-hairline-soft bg-white hover:border-black hover:bg-figma-lilac transition-all cursor-pointer group text-left">
                  <div className="flex items-center gap-3">
                    <span className="text-black text-sm font-mono w-5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                    <span className="text-sm text-black group-hover:text-black font-medium">{a.q}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm text-black hidden sm:block">{a.views} views</span>
                    <span className="text-sm bg-figma-soft text-black px-2 py-0.5 rounded-md">{a.tag}</span>
                    <svg className="w-4 h-4 text-black group-hover:text-black transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Contact options */}
          <div className="space-y-3">
            <h2 className="text-3xl font-light text-black mb-5">Contact us</h2>

            <button onClick={() => onNavigate('chat')}
              className="w-full flex items-start gap-4 p-6 rounded-lg bg-figma-coral transition-transform hover:-translate-y-1 cursor-pointer text-left group">
              <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center shrink-0 group-hover:bg-black transition-colors">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <div className="text-sm font-semibold text-black mb-0.5">Chat with AI</div>
                <div className="text-sm text-black">Instant responses, 24/7 availability</div>
                <div className="inline-flex items-center gap-1 mt-2 text-sm text-black font-medium">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Online now
                </div>
              </div>
            </button>

            <button className="w-full flex items-start gap-4 p-6 rounded-lg bg-figma-cream transition-transform hover:-translate-y-1 cursor-pointer text-left">
              <div className="w-10 h-10 rounded-full bg-figma-soft flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <div className="text-sm font-semibold text-black mb-0.5">Email Support</div>
                <div className="text-sm text-black">Response within 24 hours</div>
                <div className="text-sm text-black mt-2">support@supportmind.ai</div>
              </div>
            </button>

            <button className="w-full flex items-start gap-4 p-6 rounded-lg bg-figma-mint transition-transform hover:-translate-y-1 cursor-pointer text-left">
              <div className="w-10 h-10 rounded-full bg-figma-soft flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
              <div>
                <div className="text-sm font-semibold text-black mb-0.5">Phone Support</div>
                <div className="text-sm text-black">Mon–Fri, 9am–6pm EST</div>
                <div className="text-sm text-black mt-2">1-800-555-0192</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
