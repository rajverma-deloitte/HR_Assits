import React from 'react'

// Badge
export function Badge({ children, variant = 'default', size = 'md' }: {
  children: React.ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'outline'
  size?: 'sm' | 'md'
}) {
  const variants = {
    default: 'bg-figma-soft text-black',
    success: 'bg-figma-mint text-black',
    warning: 'bg-figma-cream text-black',
    danger: 'bg-figma-pink text-black',
    info: 'bg-figma-mint text-black',
    purple: 'bg-figma-lilac text-black',
    outline: 'border border-figma-hairline text-black bg-transparent',
  }
  const sizes = { sm: 'text-xs px-1.5 py-0.5', md: 'text-xs px-2 py-0.5' }
  return (
    <span className={`inline-flex items-center font-mono uppercase tracking-wider font-medium rounded-sm ${variants[variant]} ${sizes[size]}`}>
      {children}
    </span>
  )
}

// Button
export function Button({ children, variant = 'primary', size = 'md', onClick, disabled, className = '', icon }: {
  children?: React.ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  onClick?: () => void
  disabled?: boolean
  className?: string
  icon?: React.ReactNode
}) {
  const variants = {
    primary: 'bg-black text-white hover:bg-black/80',
    secondary: 'bg-white text-black hover:bg-figma-soft',
    ghost: 'text-black hover:bg-figma-soft',
    danger: 'bg-figma-pink text-black hover:bg-figma-pink',
    outline: 'bg-white text-black hover:bg-figma-soft',
  }
  const sizes = {
    sm: 'text-sm px-5 py-2 gap-2',
    md: 'text-base px-6 py-2.5 gap-2',
    lg: 'text-lg px-6 py-2.5 gap-2',
    icon: 'size-11 p-2',
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center font-medium rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  )
}

// Card
export function Card({ children, className = '', onClick }: {
  children: React.ReactNode
  className?: string
  onClick?: () => void
}) {
  const hasCustomSurface = /\bbg-/.test(className)
  const removesBorder = className.includes('border-0')
  const hasCustomRadius = /\brounded-/.test(className)
  return (
    <div
      onClick={onClick}
      className={`${hasCustomSurface ? '' : 'bg-white'} ${hasCustomRadius ? '' : 'rounded-lg'} ${removesBorder ? '' : 'border border-figma-hairline'} ${onClick ? 'cursor-pointer hover:border-black transition-colors' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

// Stat card
export function StatCard({ label, value, delta, deltaLabel, icon, color = 'indigo' }: {
  label: string
  value: string
  delta?: string
  deltaLabel?: string
  icon: React.ReactNode
  color?: string
}) {
  const colors: Record<string, string> = {
    indigo: 'text-black',
    emerald: 'text-black',
    amber: 'text-black',
    violet: 'text-black',
    blue: 'text-black',
    rose: 'text-black',
  }
  const surfaces: Record<string, string> = {
    indigo: 'bg-figma-lilac',
    emerald: 'bg-figma-mint',
    amber: 'bg-figma-cream',
    violet: 'bg-figma-pink',
    blue: 'bg-figma-navy text-white',
    rose: 'bg-figma-coral',
  }
  const isPositive = delta?.startsWith('+')
  return (
    <Card className={`p-6 border-0 ${surfaces[color] || surfaces.indigo}`}>
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-full bg-white flex items-center justify-center ${colors[color] || colors.indigo}`}>
          {icon}
        </div>
        {delta && (
          <span className={`text-sm font-medium ${color === 'blue' ? 'text-white' : isPositive ? 'text-black' : 'text-black'}`}>
            {delta}
          </span>
        )}
      </div>
      <div className={`text-3xl font-light mb-1 ${color === 'blue' ? 'text-white' : 'text-black'}`}>{value}</div>
      <div className={`text-sm ${color === 'blue' ? 'text-white' : 'text-black'}`}>{label}</div>
      {deltaLabel && <div className={`font-mono text-xs uppercase tracking-wider mt-1 ${color === 'blue' ? 'text-white' : 'text-black'}`}>{deltaLabel}</div>}
    </Card>
  )
}

// Input
export function Input({ placeholder, value, onChange, icon, type = 'text', className = '' }: {
  placeholder?: string
  value?: string
  onChange?: (v: string) => void
  icon?: React.ReactNode
  type?: string
  className?: string
}) {
  return (
    <div className={`relative ${className}`}>
      {icon && (
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black">
          {icon}
        </span>
      )}
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        className={`w-full min-h-12 bg-white border border-figma-hairline rounded-md text-base text-black placeholder-black focus:outline-none focus:ring-2 focus:ring-black/20 focus:border-black transition ${icon ? 'pl-10 pr-3' : 'px-3.5'} py-3`}
      />
    </div>
  )
}

// Select
export function Select({ value, onChange, options, className = '' }: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  className?: string
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`min-h-12 bg-white border border-figma-hairline rounded-md text-base text-black px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-black/20 cursor-pointer ${className}`}
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

// Progress bar
export function ProgressBar({ value, max = 100, color = 'indigo' }: {
  value: number
  max?: number
  color?: string
}) {
  const pct = Math.min(100, (value / max) * 100)
  const colors: Record<string, string> = {
    indigo: 'bg-black',
    emerald: 'bg-emerald-500',
    amber: 'bg-black',
    rose: 'bg-black',
    violet: 'bg-black',
  }
  return (
    <div className="w-full h-1.5 bg-figma-soft rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all ${colors[color] || colors.indigo}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// Tab group
export function Tabs({ tabs, active, onChange }: {
  tabs: { id: string; label: string }[]
  active: string
  onChange: (id: string) => void
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full bg-figma-soft p-1">
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2 text-sm font-medium rounded-full transition-colors cursor-pointer ${
            active === t.id
              ? 'bg-black text-white'
              : 'text-black hover:bg-white'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

// Table
export function Table({ columns, rows }: {
  columns: { key: string; label: string; width?: string }[]
  rows: Record<string, React.ReactNode>[]
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-figma-hairline">
            {columns.map(c => (
              <th key={c.key} className={`text-left font-mono text-xs font-medium text-black uppercase tracking-wider px-4 py-3 ${c.width || ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-figma-hairline-soft">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-figma-soft transition-colors">
              {columns.map(c => (
                <td key={c.key} className="px-4 py-3 text-black">
                  {row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Empty state
export function EmptyState({ icon, title, description, action }: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-full bg-figma-soft flex items-center justify-center text-black mb-4">
        {icon}
      </div>
      <div className="text-xl font-bold text-black mb-1">{title}</div>
      <div className="text-sm text-black max-w-xs mb-4">{description}</div>
      {action}
    </div>
  )
}

// Risk meter
export function RiskMeter({ level }: { level: 'low' | 'medium' | 'high' | 'critical' }) {
  const map = {
    low: { pct: 15, color: 'bg-emerald-500', label: 'Low Risk', text: 'text-black' },
    medium: { pct: 45, color: 'bg-black', label: 'Medium Risk', text: 'text-black' },
    high: { pct: 75, color: 'bg-black', label: 'High Risk', text: 'text-black' },
    critical: { pct: 95, color: 'bg-black', label: 'Critical Risk', text: 'text-black' },
  }
  const m = map[level]
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-sm font-medium ${m.text}`}>{m.label}</span>
        <span className="text-sm text-black">{m.pct}%</span>
      </div>
      <div className="w-full h-2 bg-figma-soft rounded-full overflow-hidden">
        <div className={`h-full ${m.color} rounded-full`} style={{ width: `${m.pct}%` }} />
      </div>
    </div>
  )
}

// Modal
export function Modal({ open, onClose, title, children, width = 'max-w-lg' }: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  width?: string
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`relative bg-white rounded-lg shadow-xl border border-figma-hairline w-full ${width}`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-figma-hairline-soft">
          <h3 className="text-xl font-bold text-black">{title}</h3>
          <button onClick={onClose} className="size-10 rounded-full bg-figma-soft text-black hover:bg-figma-hairline cursor-pointer flex items-center justify-center">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
