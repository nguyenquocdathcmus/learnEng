export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function calculateCurrentStreak(completedDates: string[]): number {
  const done = new Set(completedDates)
  let streak = 0
  const cursor = new Date()

  while (true) {
    const key = toDateKey(cursor)
    if (!done.has(key)) {
      break
    }
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  return streak
}

export function getRecentDays(count: number): string[] {
  const days: string[] = []
  const cursor = new Date()

  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(cursor)
    d.setDate(cursor.getDate() - i)
    days.push(toDateKey(d))
  }

  return days
}
