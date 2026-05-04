import { useState } from 'react'
import { ChevronRight } from 'lucide-react'

export default function Accordion({ title, icon: Icon, defaultOpen = false, badge, children, sticky }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-ink-700 last:border-b-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-left hover:bg-ink-800/40 transition-colors ${
          sticky ? 'sticky top-0 bg-ink-900 z-10' : ''
        }`}
      >
        {Icon && <Icon className="w-3.5 h-3.5 text-ink-300" strokeWidth={1.8} />}
        <span className="flex-1 text-[11px] uppercase tracking-institutional text-ink-200 font-medium">
          {title}
        </span>
        {badge != null && (
          <span className="text-[10px] tabular text-ink-300 bg-ink-700/60 px-1.5 py-0.5 rounded-sm">
            {badge}
          </span>
        )}
        <ChevronRight
          className={`w-3.5 h-3.5 text-ink-400 transition-transform ${open ? 'rotate-90' : ''}`}
          strokeWidth={2}
        />
      </button>
      {open && <div className="pb-3">{children}</div>}
    </section>
  )
}
