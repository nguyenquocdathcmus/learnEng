import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Card } from './components/Card'
import { ProgressBar } from './components/ProgressBar'
import { StreakHeatmap } from './components/StreakHeatmap'
import { ThemeToggle } from './components/ThemeToggle'
import { Timer } from './components/Timer'
import { DAY_TOPICS } from './data/dayTopics'
import type { AppState, DayProgress, LearningDay, SectionKey } from './types'
import { SECTION_KEYS } from './types'
import { calculateCurrentStreak, toDateKey } from './utils/date'
import { getYoutubeEmbedUrl } from './utils/youtube'

const SECTION_SECONDS = 15 * 60
const STORAGE_KEY = 'learneng:daily-routine:v1'

const SECTION_META: Record<
  SectionKey,
  { title: string; reminder: string; order: number }
> = {
  listening: {
    title: 'Listening',
    reminder: 'Listen actively. Focus on stress and intonation.',
    order: 0,
  },
  shadowing: {
    title: 'Shadowing',
    reminder: 'Speak with the same rhythm. Repeat difficult lines twice.',
    order: 1,
  },
  speaking: {
    title: 'Speaking',
    reminder: 'Speak out loud. Keep voice clear and steady.',
    order: 2,
  },
  vocabulary: {
    title: 'Vocabulary & Phrases',
    reminder: 'Use every phrase in one new sentence.',
    order: 3,
  },
}

function createDefaultDayProgress(day: LearningDay): DayProgress {
  return {
    completedSections: {
      listening: false,
      shadowing: false,
      speaking: false,
      vocabulary: false,
    },
    sectionSecondsLeft: {
      listening: SECTION_SECONDS,
      shadowing: SECTION_SECONDS,
      speaking: SECTION_SECONDS,
      vocabulary: SECTION_SECONDS,
    },
    youtubeUrl: day.defaultVideoUrl,
    speakingNotes: '',
    dailyNotes: '',
    customWords: [],
    learnedPhrases: day.vocabulary.map(() => false),
  }
}

function normalizeDayProgress(raw: unknown, day: LearningDay): DayProgress {
  const fallback = createDefaultDayProgress(day)
  if (!raw || typeof raw !== 'object') {
    return fallback
  }

  const value = raw as Partial<DayProgress>
  return {
    completedSections: {
      listening: Boolean(value.completedSections?.listening),
      shadowing: Boolean(value.completedSections?.shadowing),
      speaking: Boolean(value.completedSections?.speaking),
      vocabulary: Boolean(value.completedSections?.vocabulary),
    },
    sectionSecondsLeft: {
      listening:
        typeof value.sectionSecondsLeft?.listening === 'number'
          ? Math.max(0, value.sectionSecondsLeft.listening)
          : SECTION_SECONDS,
      shadowing:
        typeof value.sectionSecondsLeft?.shadowing === 'number'
          ? Math.max(0, value.sectionSecondsLeft.shadowing)
          : SECTION_SECONDS,
      speaking:
        typeof value.sectionSecondsLeft?.speaking === 'number'
          ? Math.max(0, value.sectionSecondsLeft.speaking)
          : SECTION_SECONDS,
      vocabulary:
        typeof value.sectionSecondsLeft?.vocabulary === 'number'
          ? Math.max(0, value.sectionSecondsLeft.vocabulary)
          : SECTION_SECONDS,
    },
    youtubeUrl:
      typeof value.youtubeUrl === 'string' && value.youtubeUrl.trim()
        ? value.youtubeUrl
        : day.defaultVideoUrl,
    speakingNotes: typeof value.speakingNotes === 'string' ? value.speakingNotes : '',
    dailyNotes: typeof value.dailyNotes === 'string' ? value.dailyNotes : '',
    customWords: Array.isArray(value.customWords)
      ? value.customWords.filter((word): word is string => typeof word === 'string')
      : [],
    learnedPhrases: day.vocabulary.map(
      (_, idx) => Boolean(value.learnedPhrases?.[idx]),
    ),
    lastCompletedAt:
      typeof value.lastCompletedAt === 'string' ? value.lastCompletedAt : undefined,
  }
}

function buildInitialState(): AppState {
  const initialProgress: Record<number, DayProgress> = {}
  DAY_TOPICS.forEach((day) => {
    initialProgress[day.day] = createDefaultDayProgress(day)
  })

  const isDark =
    window.matchMedia('(prefers-color-scheme: dark)').matches &&
    !window.matchMedia('(prefers-color-scheme: light)').matches

  const fallback: AppState = {
    selectedDay: 1,
    dayProgress: initialProgress,
    completedDates: [],
    activeSectionIndex: null,
    darkMode: isDark,
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return fallback
    }

    const parsed = JSON.parse(raw) as Partial<AppState>
    const restored: Record<number, DayProgress> = {}

    DAY_TOPICS.forEach((day) => {
      restored[day.day] = normalizeDayProgress(parsed.dayProgress?.[day.day], day)
    })

    return {
      selectedDay:
        typeof parsed.selectedDay === 'number' && parsed.selectedDay >= 1
          ? Math.min(30, parsed.selectedDay)
          : 1,
      dayProgress: restored,
      completedDates: Array.isArray(parsed.completedDates)
        ? parsed.completedDates.filter((d): d is string => typeof d === 'string')
        : [],
      activeSectionIndex:
        typeof parsed.activeSectionIndex === 'number' ? parsed.activeSectionIndex : null,
      darkMode:
        typeof parsed.darkMode === 'boolean' ? parsed.darkMode : fallback.darkMode,
    }
  } catch {
    return fallback
  }
}

function isDayCompleted(dayProgress: DayProgress): boolean {
  return SECTION_KEYS.every((section) => dayProgress.completedSections[section])
}

function App() {
  const [state, setState] = useState<AppState>(() => buildInitialState())
  const [runningSection, setRunningSection] = useState<SectionKey | null>(null)
  const [wordInput, setWordInput] = useState('')
  const [shadowingPlaying, setShadowingPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const dayTitleRef = useRef<HTMLHeadingElement | null>(null)

  const currentDay = DAY_TOPICS[state.selectedDay - 1]
  const currentProgress = state.dayProgress[state.selectedDay]

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode)
  }, [state.darkMode])

  useEffect(() => {
    return () => {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const completedDays = useMemo(
    () => DAY_TOPICS.filter((day) => isDayCompleted(state.dayProgress[day.day])).length,
    [state.dayProgress],
  )

  const totalCompletedSections = useMemo(
    () =>
      DAY_TOPICS.reduce((count, day) => {
        const dayItem = state.dayProgress[day.day]
        return (
          count +
          SECTION_KEYS.filter((section) => dayItem.completedSections[section]).length
        )
      }, 0),
    [state.dayProgress],
  )

  const overallProgressPercent = Math.round(
    (totalCompletedSections / (DAY_TOPICS.length * SECTION_KEYS.length)) * 100,
  )

  const streak = useMemo(
    () => calculateCurrentStreak(state.completedDates),
    [state.completedDates],
  )

  const updateCurrentDay = useCallback(
    (updater: (day: DayProgress) => DayProgress) => {
      setState((prev) => {
        const updatedDay = updater(prev.dayProgress[prev.selectedDay])
        const dayProgress = {
          ...prev.dayProgress,
          [prev.selectedDay]: updatedDay,
        }

        const shouldTagToday = isDayCompleted(updatedDay)
        if (!shouldTagToday) {
          return {
            ...prev,
            dayProgress,
          }
        }

        const today = toDateKey(new Date())
        const completed = prev.completedDates.includes(today)
          ? prev.completedDates
          : [...prev.completedDates, today]

        return {
          ...prev,
          dayProgress,
          completedDates: completed,
        }
      })
    },
    [],
  )

  const setSectionCompletion = useCallback(
    (section: SectionKey, complete: boolean) => {
      updateCurrentDay((day) => ({
        ...day,
        completedSections: {
          ...day.completedSections,
          [section]: complete,
        },
        lastCompletedAt: complete ? new Date().toISOString() : day.lastCompletedAt,
      }))
    },
    [updateCurrentDay],
  )

  const tickSection = useCallback(
    (section: SectionKey) => {
      updateCurrentDay((day) => {
        const remaining = Math.max(0, day.sectionSecondsLeft[section] - 1)
        return {
          ...day,
          sectionSecondsLeft: {
            ...day.sectionSecondsLeft,
            [section]: remaining,
          },
          completedSections:
            remaining === 0
              ? { ...day.completedSections, [section]: true }
              : day.completedSections,
        }
      })
    },
    [updateCurrentDay],
  )

  const resetTimer = useCallback(
    (section: SectionKey) => {
      updateCurrentDay((day) => ({
        ...day,
        sectionSecondsLeft: {
          ...day.sectionSecondsLeft,
          [section]: SECTION_SECONDS,
        },
      }))
    },
    [updateCurrentDay],
  )

  const toggleTimer = useCallback((section: SectionKey) => {
    setRunningSection((prev) => (prev === section ? null : section))
  }, [])

  const goToNextSection = useCallback(() => {
    setState((prev) => {
      const next = prev.activeSectionIndex === null ? 0 : prev.activeSectionIndex + 1
      return {
        ...prev,
        activeSectionIndex: next >= SECTION_KEYS.length ? SECTION_KEYS.length - 1 : next,
      }
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) {
        return
      }

      if (event.key === ' ') {
        event.preventDefault()
        const idx = state.activeSectionIndex ?? 0
        const key = SECTION_KEYS[idx]
        toggleTimer(key)
      }

      if ((event.metaKey || event.ctrlKey) && event.key === 'ArrowRight') {
        event.preventDefault()
        goToNextSection()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToNextSection, state.activeSectionIndex, toggleTimer])

  const embedUrl = useMemo(
    () => getYoutubeEmbedUrl(currentProgress.youtubeUrl),
    [currentProgress.youtubeUrl],
  )

  const isRecordingSupported =
    typeof navigator !== 'undefined' && 'mediaDevices' in navigator

  const toggleShadowingAudio = () => {
    if (shadowingPlaying) {
      window.speechSynthesis.cancel()
      setShadowingPlaying(false)
      return
    }

    const utterance = new SpeechSynthesisUtterance(currentDay.transcript)
    utterance.rate = 0.92
    utterance.pitch = 1
    utterance.onend = () => setShadowingPlaying(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    setShadowingPlaying(true)
  }

  const toggleRecording = async () => {
    if (!isRecordingSupported) {
      return
    }

    if (isRecording && recorderRef.current) {
      recorderRef.current.stop()
      setIsRecording(false)
      return
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const recorder = new MediaRecorder(stream)
    recorderRef.current = recorder
    recorder.start()
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      setIsRecording(false)
    }
    setIsRecording(true)
  }

  const addCustomWord = () => {
    const next = wordInput.trim()
    if (!next) {
      return
    }
    updateCurrentDay((day) => ({
      ...day,
      customWords: [...day.customWords, next],
    }))
    setWordInput('')
  }

  return (
    <main className="min-h-screen bg-grid text-slate-900 transition-colors dark:text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
        <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200/70 bg-white/80 p-5 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/70 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
              Developer Speaking Sprint
            </p>
            <h1
              ref={dayTitleRef}
              className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl"
            >
              Day {currentDay.day}: {currentDay.topic}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Build a 60-minute speaking habit with focused blocks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, activeSectionIndex: 0 }))
              }
              className="rounded-xl bg-emerald-600 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-emerald-500"
            >
              Start Day
            </button>
            <button
              type="button"
              onClick={goToNextSection}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Next Section
            </button>
            <ThemeToggle
              darkMode={state.darkMode}
              onToggle={() =>
                setState((prev) => ({ ...prev, darkMode: !prev.darkMode }))
              }
            />
          </div>
        </header>

        <section className="mb-6 grid gap-4 md:grid-cols-4">
          <Card title="Current Day">
            <p className="text-3xl font-bold">{state.selectedDay}/30</p>
          </Card>
          <Card title="Days Completed">
            <p className="text-3xl font-bold">{completedDays}/30</p>
          </Card>
          <Card title="Daily Streak">
            <p className="text-3xl font-bold">{streak} days</p>
          </Card>
          <Card title="Overall Progress">
            <p className="mb-2 text-3xl font-bold">{overallProgressPercent}%</p>
            <ProgressBar value={overallProgressPercent} />
          </Card>
        </section>

        <section className="mb-6 grid gap-4 lg:grid-cols-[320px_1fr]">
          <Card title="Streak Activity">
            <StreakHeatmap completedDates={state.completedDates} />
          </Card>

          <Card
            title="Day Selector"
            rightSlot={
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Quick jump
              </p>
            }
          >
            <div className="grid grid-cols-6 gap-2 md:grid-cols-10">
              {DAY_TOPICS.map((day) => {
                const complete = isDayCompleted(state.dayProgress[day.day])
                const selected = day.day === state.selectedDay

                return (
                  <button
                    key={day.day}
                    type="button"
                    onClick={() => {
                      setRunningSection(null)
                      setState((prev) => ({
                        ...prev,
                        selectedDay: day.day,
                        activeSectionIndex: 0,
                      }))
                    }}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium transition ${
                      selected
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                        : complete
                          ? 'border-emerald-400 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    D{day.day}
                  </button>
                )
              })}
            </div>
          </Card>
        </section>

        <section className="mb-6 rounded-2xl border border-amber-300/60 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/30 dark:text-amber-200">
          Speak out loud reminder: your goal is clarity, not perfection. Keyboard shortcuts: <strong>Space</strong> to start/pause active timer, <strong>Cmd/Ctrl + Right Arrow</strong> to move to next section.
        </section>

        <section className="space-y-4">
          {SECTION_KEYS.map((section, index) => {
            const active = state.activeSectionIndex === index
            const completed = currentProgress.completedSections[section]

            return (
              <Card
                key={section}
                title={`${index + 1}. ${SECTION_META[section].title}`}
                className={`transition-all duration-300 ${
                  active
                    ? 'ring-2 ring-cyan-500/50'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
                rightSlot={
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {SECTION_META[section].reminder}
                    </span>
                    <input
                      type="checkbox"
                      checked={completed}
                      onChange={(event) =>
                        setSectionCompletion(section, event.target.checked)
                      }
                      className="h-4 w-4"
                      aria-label={`Mark ${SECTION_META[section].title} complete`}
                    />
                  </div>
                }
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <Timer
                    secondsLeft={currentProgress.sectionSecondsLeft[section]}
                    running={runningSection === section}
                    onTick={() => tickSection(section)}
                    onStartPause={() => toggleTimer(section)}
                    onReset={() => resetTimer(section)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, activeSectionIndex: index }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase tracking-wider text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Focus
                  </button>
                </div>

                {section === 'listening' && (
                  <div className="space-y-3">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                      YouTube URL
                    </label>
                    <input
                      value={currentProgress.youtubeUrl}
                      onChange={(event) =>
                        updateCurrentDay((day) => ({
                          ...day,
                          youtubeUrl: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900"
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                    {embedUrl ? (
                      <div className="aspect-video overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                        <iframe
                          title="Listening video"
                          src={embedUrl}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-rose-500">
                        Enter a valid YouTube URL to preview the video.
                      </p>
                    )}
                  </div>
                )}

                {section === 'shadowing' && (
                  <div className="space-y-3">
                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-900">
                      {currentDay.transcript}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleShadowingAudio}
                        className="rounded-lg bg-indigo-600 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-indigo-500"
                      >
                        {shadowingPlaying ? 'Pause' : 'Play'}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Repeat each sentence out loud before moving on.
                      </p>
                    </div>
                  </div>
                )}

                {section === 'speaking' && (
                  <div className="space-y-3">
                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-900">
                      {currentDay.speakingPrompt}
                    </p>
                    <textarea
                      value={currentProgress.speakingNotes}
                      onChange={(event) =>
                        updateCurrentDay((day) => ({
                          ...day,
                          speakingNotes: event.target.value,
                        }))
                      }
                      placeholder="Notes while speaking..."
                      className="min-h-28 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void toggleRecording()
                      }}
                      disabled={!isRecordingSupported}
                      className="rounded-lg bg-rose-600 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isRecording ? 'Stop Recording' : 'Start Recording'}
                    </button>
                  </div>
                )}

                {section === 'vocabulary' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      {currentDay.vocabulary.map((phrase, phraseIndex) => (
                        <label
                          key={phrase}
                          className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"
                        >
                          <input
                            type="checkbox"
                            checked={currentProgress.learnedPhrases[phraseIndex]}
                            onChange={(event) =>
                              updateCurrentDay((day) => {
                                const learned = [...day.learnedPhrases]
                                learned[phraseIndex] = event.target.checked
                                return { ...day, learnedPhrases: learned }
                              })
                            }
                          />
                          {phrase}
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={wordInput}
                        onChange={(event) => setWordInput(event.target.value)}
                        placeholder="Add custom phrase"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={addCustomWord}
                        className="rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
                      >
                        Add
                      </button>
                    </div>
                    {currentProgress.customWords.length > 0 && (
                      <ul className="grid gap-1 text-sm text-slate-600 dark:text-slate-300">
                        {currentProgress.customWords.map((word, idx) => (
                          <li
                            key={`${word}-${idx}`}
                            className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800"
                          >
                            {word}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </section>

        <section className="mt-6">
          <Card title="Daily Notes">
            <textarea
              value={currentProgress.dailyNotes}
              onChange={(event) =>
                updateCurrentDay((day) => ({
                  ...day,
                  dailyNotes: event.target.value,
                }))
              }
              placeholder="Reflect on what worked today, what to improve tomorrow..."
              className="min-h-32 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </Card>
        </section>
      </div>
    </main>
  )
}

export default App
