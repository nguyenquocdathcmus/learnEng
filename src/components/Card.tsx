import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  rightSlot?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, rightSlot, children, className = '' }: CardProps) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/70 bg-white/80 p-5 shadow-sm backdrop-blur-sm transition dark:border-slate-800 dark:bg-slate-900/70 ${className}`}
    >
      {(title || rightSlot) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title ? (
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
              {title}
            </h3>
          ) : (
            <div />
          )}
          {rightSlot}
        </header>
      )}
      {children}
    </section>
  )
}
