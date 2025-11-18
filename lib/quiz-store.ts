import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"

export interface Question {
  id: string
  question: string
  answers: string[]
  correctAnswer: number
  time: number
}

export interface Quiz {
  id: string
  name: string
  questions: Question[]
  createdAt: number
}

export interface Player {
  username: string
  score: number
  answers: { questionId: string; answeredAt: number; correct: boolean }[]
}

export interface GameSession {
  quizId: string
  code: string
  players: Player[]
  currentQuestionIndex: number
  status: "waiting" | "question" | "answer-reveal" | "finished"
  questionStartTime?: number
}

interface QuizStore {
  quizzes: Quiz[]
  currentSession: GameSession | null
  addQuiz: (quiz: Quiz) => void
  updateQuiz: (id: string, quiz: Partial<Quiz>) => void
  deleteQuiz: (id: string) => void
  startSession: (quizId: string, code: string) => void
  addPlayer: (username: string) => void
  submitAnswer: (username: string, answerIndex: number) => void
  nextQuestion: () => void
  revealAnswer: () => void
  startQuiz: () => void
  endSession: () => void
}

export const useQuizStore = create<QuizStore>()(
  persist(
    (set, get) => ({
      quizzes: [],
      currentSession: null,

      addQuiz: (quiz) => set((state) => ({ quizzes: [...state.quizzes, quiz] })),

      updateQuiz: (id, updates) =>
        set((state) => ({
          quizzes: state.quizzes.map((q) => (q.id === id ? { ...q, ...updates } : q)),
        })),

      deleteQuiz: (id) => set((state) => ({ quizzes: state.quizzes.filter((q) => q.id !== id) })),

      startSession: (quizId, code) => {
        console.log("[v0] startSession called:", { quizId, code })
        set({
          currentSession: {
            quizId,
            code,
            players: [],
            currentQuestionIndex: 0,
            status: "waiting",
          },
        })
        console.log("[v0] Session created:", get().currentSession)
      },

      addPlayer: (username) => {
        console.log("[v0] addPlayer called:", username)
        console.log("[v0] Current session before add:", get().currentSession)
        set((state) => {
          if (!state.currentSession) {
            console.log("[v0] No current session!")
            return state
          }
          const newSession = {
            currentSession: {
              ...state.currentSession,
              players: [...state.currentSession.players, { username, score: 0, answers: [] }],
            },
          }
          console.log("[v0] New session after add:", newSession.currentSession)
          return newSession
        })
      },

      startQuiz: () =>
        set((state) => {
          if (!state.currentSession) return state
          return {
            currentSession: {
              ...state.currentSession,
              status: "question",
              questionStartTime: Date.now(),
            },
          }
        }),

      submitAnswer: (username, answerIndex) =>
        set((state) => {
          if (!state.currentSession || state.currentSession.status !== "question") return state

          const quiz = state.quizzes.find((q) => q.id === state.currentSession?.quizId)
          if (!quiz) return state

          const currentQuestion = quiz.questions[state.currentSession.currentQuestionIndex]
          const isCorrect = currentQuestion.correctAnswer === answerIndex
          const answeredAt = Date.now()

          const playerIndex = state.currentSession.players.findIndex((p) => p.username === username)
          if (playerIndex === -1) return state

          const alreadyAnswered = state.currentSession.players[playerIndex].answers.some(
            (a) => a.questionId === currentQuestion.id,
          )
          if (alreadyAnswered) return state

          // Count how many correct answers were submitted before this one
          const correctAnswersCount = state.currentSession.players.filter((p) =>
            p.answers.some((a) => a.questionId === currentQuestion.id && a.correct),
          ).length

          const score = isCorrect ? Math.max(1000 - correctAnswersCount * 80, 100) : 0

          const updatedPlayers = [...state.currentSession.players]
          updatedPlayers[playerIndex] = {
            ...updatedPlayers[playerIndex],
            score: updatedPlayers[playerIndex].score + score,
            answers: [
              ...updatedPlayers[playerIndex].answers,
              { questionId: currentQuestion.id, answeredAt, correct: isCorrect },
            ],
          }

          return {
            currentSession: {
              ...state.currentSession,
              players: updatedPlayers,
            },
          }
        }),

      revealAnswer: () =>
        set((state) => {
          if (!state.currentSession) return state
          return {
            currentSession: {
              ...state.currentSession,
              status: "answer-reveal",
            },
          }
        }),

      nextQuestion: () =>
        set((state) => {
          if (!state.currentSession) return state

          const quiz = state.quizzes.find((q) => q.id === state.currentSession?.quizId)
          if (!quiz) return state

          const nextIndex = state.currentSession.currentQuestionIndex + 1

          if (nextIndex >= quiz.questions.length) {
            return {
              currentSession: {
                ...state.currentSession,
                status: "finished",
              },
            }
          }

          return {
            currentSession: {
              ...state.currentSession,
              currentQuestionIndex: nextIndex,
              status: "question",
              questionStartTime: Date.now(),
            },
          }
        }),

      endSession: () => set({ currentSession: null }),
    }),
    {
      name: "quiz-storage",
      storage: createJSONStorage(() => localStorage),
    },
  ),
)
