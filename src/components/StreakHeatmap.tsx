import { getRecentDays } from '../utils/date'

interface StreakHeatmapProps {
  completedDates: string[]
}

export function StreakHeatmap({ completedDates }: StreakHeatmapProps) {
  const days = getRecentDays(35)
  const done = new Set(completedDates)

  return (
    <div className="grid grid-cols-7 gap-1">
      {days.map((day) => (
        <div
          key={day}
          title={day}
          className={`h-4 w-4 rounded-[4px] border transition ${
            done.has(day)
              ? 'border-emerald-500/60 bg-emerald-500/80'
              : 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800'
          }`}
        />
      ))}
    </div>
  )
}
