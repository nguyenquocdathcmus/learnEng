import { useEffect, useMemo, useState } from 'react'

interface TimerProps {
  secondsLeft: number
  running: boolean
  onTick: () => void
  onStartPause: () => void
  onReset: () => void
}

function formatTime(total: number): string {
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function Timer({
  secondsLeft,
  running,
  onTick,
  onStartPause,
  onReset,
}: TimerProps) {
  const [pulse, setPulse] = useState(false)

  useEffect(() => {
    if (!running || secondsLeft <= 0) {
      return
    }

    const id = window.setInterval(onTick, 1000)
    return () => window.clearInterval(id)
  }, [running, secondsLeft, onTick])

  useEffect(() => {
    if (!running || secondsLeft > 10) {
      setPulse(false)
      return
    }
    setPulse(true)
  }, [running, secondsLeft])

  const label = useMemo(() => formatTime(secondsLeft), [secondsLeft])

  return (
    <div className="flex items-center gap-2">
      <div
        className={`rounded-lg border px-3 py-2 font-mono text-sm font-semibold tracking-wider ${
          pulse
            ? 'animate-pulse border-amber-300 text-amber-700 dark:border-amber-600 dark:text-amber-300'
            : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200'
        }`}
      >
        {label}
      </div>
      <button
        type="button"
        onClick={onStartPause}
        className="rounded-lg bg-cyan-600 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-cyan-500"
      >
        {running ? 'Pause' : 'Start'}
      </button>
      <button
        type="button"
        onClick={onReset}
        className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Reset
      </button>
    </div>
  )
}
