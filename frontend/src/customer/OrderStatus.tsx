import React, { useState } from 'react'

const mockOrders: Record<string, {
  id: string; product: string; image: string; price: string; status: string;
  estimatedDelivery: string; carrier: string; tracking: string;
  steps: { label: string; time: string; done: boolean; active?: boolean }[]
}> = {
  'APP-48291': {
    id: 'APP-48291',
    product: 'iPhone 15 Pro — Natural Titanium, 256GB',
    image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=120&h=120&fit=crop&auto=format',
    price: '$1,199.00',
    status: 'in-transit',
    estimatedDelivery: 'January 16, 2024',
    carrier: 'FedEx',
    tracking: '7489234891234',
    steps: [
      { label: 'Order placed', time: 'Jan 10, 9:12 AM', done: true },
      { label: 'Payment confirmed', time: 'Jan 10, 9:13 AM', done: true },
      { label: 'Preparing shipment', time: 'Jan 11, 2:30 PM', done: true },
      { label: 'Picked up by FedEx', time: 'Jan 12, 8:00 AM', done: true },
      { label: 'In transit — Memphis, TN hub', time: 'Jan 13, 11:45 PM', done: true, active: true },
      { label: 'Out for delivery', time: 'Est. Jan 16', done: false },
      { label: 'Delivered', time: 'Est. Jan 16', done: false },
    ],
  },
  'APP-47844': {
    id: 'APP-47844',
    product: 'AirPods Pro (2nd generation)',
    image: 'https://images.unsplash.com/photo-1606741965509-717271e63a88?w=120&h=120&fit=crop&auto=format',
    price: '$249.00',
    status: 'delivered',
    estimatedDelivery: 'January 5, 2024',
    carrier: 'UPS',
    tracking: '1Z9F4R1E0301420123',
    steps: [
      { label: 'Order placed', time: 'Jan 2', done: true },
      { label: 'Payment confirmed', time: 'Jan 2', done: true },
      { label: 'Shipped', time: 'Jan 3', done: true },
      { label: 'In transit', time: 'Jan 4', done: true },
      { label: 'Out for delivery', time: 'Jan 5, 8:30 AM', done: true },
      { label: 'Delivered', time: 'Jan 5, 2:14 PM', done: true },
    ],
  },
}

const statusConfig: Record<string, { label: string; color: string; bg: string; text: string }> = {
  'in-transit': { label: 'In Transit', color: 'bg-emerald-500', bg: 'bg-figma-mint', text: 'text-black' },
  delivered: { label: 'Delivered', color: 'bg-emerald-500', bg: 'bg-figma-mint', text: 'text-black' },
  processing: { label: 'Processing', color: 'bg-black', bg: 'bg-figma-cream', text: 'text-black' },
  delayed: { label: 'Delayed', color: 'bg-black', bg: 'bg-figma-pink', text: 'text-black' },
}

export default function OrderStatus({ onNavigate }: { onNavigate: (p: string) => void }) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<typeof mockOrders['APP-48291'] | null>(mockOrders['APP-48291'])
  const [notFound, setNotFound] = useState(false)

  function handleSearch() {
    const found = mockOrders[query.trim().toUpperCase()]
    if (found) { setResult(found); setNotFound(false) }
    else { setResult(null); setNotFound(true) }
  }

  const sc = result ? statusConfig[result.status] : null

  return (
    <div className="max-w-3xl mx-auto px-6 lg:px-12 py-16 space-y-12">
      <div className="editorial-section bg-figma-cream">
        <div className="editorial-eyebrow mb-3">Fulfillment</div>
        <h1 className="editorial-page-title text-black">Order Status</h1>
        <p className="text-lg font-light text-black mt-3">Enter your order number to track your shipment</p>
      </div>

      {/* Search */}
      <div className="editorial-section bg-figma-lime">
        <label className="text-sm font-medium text-black mb-2 block">Order Number</label>
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-black pointer-events-none">APP-</span>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="48291"
              className="w-full pl-12 pr-4 py-3 border border-figma-hairline rounded-md text-sm font-mono text-black placeholder-black focus:outline-none focus:ring-2 focus:ring-black/20 focus:border-black"
            />
          </div>
          <button onClick={handleSearch}
            className="bg-black hover:bg-black/80 text-white text-sm font-medium px-6 py-3 rounded-full transition-colors cursor-pointer">
            Track
          </button>
        </div>
        <div className="flex gap-3 mt-3">
          {Object.keys(mockOrders).map(id => (
            <button key={id} onClick={() => { setQuery(id); setResult(mockOrders[id]); setNotFound(false) }}
              className="text-xs text-black hover:underline cursor-pointer font-mono">
              Try {id}
            </button>
          ))}
        </div>
      </div>

      {/* Not found */}
      {notFound && (
        <div className="bg-figma-pink rounded-2xl p-6 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-white text-black">
            <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
            </svg>
          </div>
          <div className="text-sm font-medium text-black mb-1">Order not found</div>
          <div className="text-sm text-black mb-4">We couldn't find order "{query}". Check the number and try again.</div>
          <button onClick={() => onNavigate('chat')}
            className="text-sm bg-black text-white px-4 py-2 rounded-lg hover:bg-black cursor-pointer">
            Contact support
          </button>
        </div>
      )}

      {/* Result */}
      {result && sc && (
        <div className="space-y-4">
          {/* Order card */}
          <div className="bg-white border border-figma-hairline rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-figma-hairline-soft">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-black font-mono">{result.id}</span>
                <div className={`inline-flex items-center gap-1.5 text-sm font-medium px-2.5 py-1 rounded-full ${sc.bg} ${sc.text}`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${sc.color} ${result.status === 'in-transit' ? 'animate-pulse' : ''}`} />
                  {sc.label}
                </div>
              </div>
              <span className="text-sm font-semibold text-black">{result.price}</span>
            </div>

            <div className="flex items-center gap-4 px-6 py-5">
              <div className="w-16 h-16 rounded-md bg-figma-soft overflow-hidden shrink-0">
                <img src={result.image} alt={result.product} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-black leading-snug mb-1">{result.product}</div>
                <div className="text-xs text-black">Carrier: {result.carrier} · Tracking: <span className="font-mono">{result.tracking}</span></div>
              </div>
            </div>

            {result.status !== 'delivered' && (
              <div className="mx-6 mb-5 bg-figma-lilac border border-figma-hairline rounded-lg px-4 py-3 flex items-center gap-3">
                <svg className="w-5 h-5 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <div>
                  <div className="text-sm font-medium text-black">Estimated Delivery</div>
                  <div className="text-sm font-semibold text-black">{result.estimatedDelivery}</div>
                </div>
              </div>
            )}

            {result.status === 'delivered' && (
              <div className="mx-6 mb-5 bg-figma-mint border border-figma-hairline rounded-lg px-4 py-3 flex items-center gap-3">
                <svg className="w-5 h-5 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <div className="text-sm font-medium text-black">Delivered</div>
                  <div className="text-sm font-semibold text-black">{result.steps.find(s => s.label === 'Delivered')?.time}</div>
                </div>
              </div>
            )}
          </div>

          {/* Tracking timeline */}
          <div className="bg-white border border-figma-hairline rounded-lg p-6">
            <div className="text-xl font-bold text-black mb-5">Tracking Timeline</div>
            <div className="relative">
              <div className="absolute left-3 top-3 bottom-3 w-px bg-figma-soft" />
              <div className="space-y-5">
                {result.steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-4 relative">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 border-2 ${
                      step.done
                        ? step.active
                          ? 'bg-black border-black ring-4 ring-black/10'
                          : 'bg-black border-black'
                        : 'bg-white border-figma-hairline'
                    }`}>
                      {step.done && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 pb-1">
                      <div className={`text-sm font-medium ${step.done ? 'text-black' : 'text-black'} ${step.active ? 'text-black' : ''}`}>
                        {step.label}
                      </div>
                      <div className={`text-xs font-mono mt-0.5 ${step.active ? 'text-black font-semibold' : 'text-black'}`}>
                        {step.time}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={() => onNavigate('chat')}
              className="flex-1 bg-white border border-figma-hairline text-black text-sm font-medium py-3 rounded-full hover:border-black cursor-pointer transition-colors">
              Need help with this order?
            </button>
            {result.status === 'delivered' && (
              <button onClick={() => onNavigate('chat')}
                className="flex-1 bg-black hover:bg-black text-white text-sm font-medium py-3 rounded-lg transition-colors cursor-pointer">
                Start a return
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
