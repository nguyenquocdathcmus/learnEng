interface ProgressBarProps {
  value: number
}

export function ProgressBar({ value }: ProgressBarProps) {
  const safe = Math.max(0, Math.min(100, value))

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div
        className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-emerald-500 to-lime-500 transition-all duration-500 ease-out"
        style={{ width: `${safe}%` }}
      />
    </div>
  )
}
