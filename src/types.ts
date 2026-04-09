export const SECTION_KEYS = [
  'listening',
  'shadowing',
  'speaking',
  'vocabulary',
] as const

export type SectionKey = (typeof SECTION_KEYS)[number]

export interface LearningDay {
  day: number
  topic: string
  transcript: string
  speakingPrompt: string
  vocabulary: string[]
  defaultVideoUrl: string
}

export interface DayProgress {
  completedSections: Record<SectionKey, boolean>
  sectionSecondsLeft: Record<SectionKey, number>
  youtubeUrl: string
  speakingNotes: string
  dailyNotes: string
  customWords: string[]
  learnedPhrases: boolean[]
  lastCompletedAt?: string
}

export interface AppState {
  selectedDay: number
  dayProgress: Record<number, DayProgress>
  completedDates: string[]
  activeSectionIndex: number | null
  darkMode: boolean
}
