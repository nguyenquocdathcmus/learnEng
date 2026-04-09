import type { LearningDay } from '../types'

const TOPICS = [
  'Introduce yourself',
  'Your job',
  'Experience',
  'Daily routine',
  'Weekend plans',
  'Hobbies and interests',
  'Travel story',
  'Favorite food',
  'Health and fitness',
  'Technology you use',
  'Team collaboration',
  'Handling deadlines',
  'Problem solving',
  'Learning strategy',
  'Giving feedback',
  'Project update',
  'Customer conversation',
  'Phone call practice',
  'Interview answers',
  'Presentation opener',
  'Explaining a process',
  'Negotiation basics',
  'Conflict resolution',
  'Storytelling with impact',
  'Future goals',
  'Work-life balance',
  'Meeting facilitation',
  'Decision making',
  'Mock conversation',
  'Speaking test',
]

function createDay(day: number, topic: string): LearningDay {
  return {
    day,
    topic,
    defaultVideoUrl: 'https://www.youtube.com/watch?v=6A7lQx4QmZ4',
    transcript: `Today we focus on ${topic.toLowerCase()}. Listen once for meaning, then repeat sentence by sentence. Pause after each sentence and mirror the speaker's rhythm, stress, and intonation.`,
    speakingPrompt: `Speak for two to three minutes about ${topic.toLowerCase()}. Start with a clear opening, give two concrete examples, and end with one reflection about what you learned.`,
    vocabulary: [
      `${topic} in practice`,
      'I would like to clarify',
      'From my perspective',
      'Let me give an example',
      'To summarize briefly',
    ],
  }
}

export const DAY_TOPICS: LearningDay[] = TOPICS.map((topic, index) =>
  createDay(index + 1, topic),
)
