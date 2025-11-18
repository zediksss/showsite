"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter, useParams } from 'next/navigation'
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"

const ANSWER_COLORS = [
  "bg-red-500", // Red
  "bg-blue-500", // Blue
  "bg-yellow-500", // Yellow
  "bg-green-600", // Green
]

const ANSWER_SHAPES = [
  // Triangle
  <svg key="triangle" className="w-16 h-16 text-white" viewBox="0 0 100 100">
    <polygon points="50,10 90,90 10,90" fill="currentColor" />
  </svg>,
  // Diamond
  <svg key="diamond" className="w-16 h-16 text-white" viewBox="0 0 100 100">
    <polygon points="50,10 90,50 50,90 10,50" fill="currentColor" />
  </svg>,
  // Circle
  <svg key="circle" className="w-16 h-16 text-white" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="40" fill="currentColor" />
  </svg>,
  // Square
  <svg key="square" className="w-16 h-16 text-white" viewBox="0 0 100 100">
    <rect x="25" y="25" width="50" height="50" fill="currentColor" />
  </svg>,
]

interface Player {
  id: string
  nickname: string
  score: number
  answers: any[]
}

interface Question {
  id: string
  question: string
  answers: string[]
  correctAnswer: number
}

const calculateStreak = (answers: any[]): number => {
  if (!answers || answers.length === 0) return 0

  let streak = 0
  for (let i = answers.length - 1; i >= 0; i--) {
    if (answers[i].correct) {
      streak++
    } else {
      break
    }
  }
  return streak
}

export default function StudentGamePage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.quizId as string

  const [session, setSession] = useState<any>(null)
  const [quiz, setQuiz] = useState<any>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null)
  const [nickname, setNickname] = useState("")
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [timeLeft, setTimeLeft] = useState(30)
  const [answerSubmittedAt, setAnswerSubmittedAt] = useState<number | null>(null)
  const [showGetReady, setShowGetReady] = useState(false)
  const [prevQuestionIndex, setPrevQuestionIndex] = useState<number>(-1)
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "error">("connecting")
  const pollTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const questionStartTimeRef = useRef<number>(0)
  const shouldEnablePollingRef = useRef<boolean>(true)

  useEffect(() => {
    const storedNickname = localStorage.getItem(`nickname_${sessionId}`)

    if (!storedNickname) {
      router.push("/student/join")
      return
    }

    setNickname(storedNickname)
  }, [router, sessionId])

  useEffect(() => {
    if (!nickname) return

    loadSessionAndQuiz()
    loadPlayers()
  }, [nickname])

  useEffect(() => {
    if (!session) return

    const currentQuestionIndex = session.current_question || 0

    if (prevQuestionIndex !== currentQuestionIndex && session.status === "question") {
      questionStartTimeRef.current = Date.now()
      
      setShowGetReady(true)
      setSelectedAnswer(null)
      setTimeLeft(30)
      setAnswerSubmittedAt(null)
      setTimeout(() => {
        setShowGetReady(false)
      }, 4000)
    }

    setPrevQuestionIndex(currentQuestionIndex)

    if (session.status === "answer-reveal") {
      loadPlayers()
    }
  }, [session])

  useEffect(() => {
    if (!sessionId || !nickname) return

    const supabase = createClient()
    let sessionChannel: any = null
    let playersChannel: any = null
    let retryTimeout: NodeJS.Timeout | null = null
    let pollTimeout: NodeJS.Timeout | null = null

    const setupRealtimeSubscriptions = () => {
      if (sessionChannel) {
        supabase.removeChannel(sessionChannel)
      }
      if (playersChannel) {
        supabase.removeChannel(playersChannel)
      }

      sessionChannel = supabase
        .channel(`student-session-${sessionId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "game_sessions",
            filter: `id=eq.${sessionId}`,
          },
          (payload: any) => {
            console.log("[v0] Session updated:", payload.new.status, "current_question:", payload.new.current_question)
            const newSession = payload.new

            setSession(newSession)

            if (newSession.status === "answer-reveal") {
              loadPlayers()
            } else if (newSession.status === "question") {
              loadPlayers()
            } else if (newSession.status === "finished") {
              router.push(`/student/results/${sessionId}`)
            }

            if (pollTimeout) {
              clearTimeout(pollTimeout)
              pollTimeout = null
            }
          },
        )
        .subscribe((status: string) => {
          console.log("[v0] Session channel status:", status)
          if (status === "SUBSCRIBED") {
            setConnectionStatus("connected")
            if (retryTimeout) {
              clearTimeout(retryTimeout)
              retryTimeout = null
            }
            if (pollTimeout) {
              clearTimeout(pollTimeout)
              pollTimeout = null
            }
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.log("[v0] Subscription error, setting up polling fallback...")
            setConnectionStatus("error")
            if (shouldEnablePollingRef.current && !pollTimeout) {
              pollTimeout = setInterval(() => {
                loadSession()
              }, 2000)
              pollTimeoutRef.current = pollTimeout
            }
            if (retryTimeout) {
              clearTimeout(retryTimeout)
            }
            retryTimeout = setTimeout(() => {
              console.log("[v0] Retrying real-time connection...")
              setupRealtimeSubscriptions()
            }, 5000)
          }
        })

      playersChannel = supabase
        .channel(`student-players-${sessionId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "players",
            filter: `session_id=eq.${sessionId}`,
          },
          (payload: any) => {
            console.log("[v0] Players updated:", payload.eventType)
            loadPlayers()
          },
        )
        .subscribe((status: string) => {
          console.log("[v0] Players channel status:", status)
          if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            if (shouldEnablePollingRef.current && !pollTimeout) {
              pollTimeout = setInterval(() => {
                loadPlayers()
              }, 2000)
              pollTimeoutRef.current = pollTimeout
            }
            if (retryTimeout) {
              clearTimeout(retryTimeout)
            }
            retryTimeout = setTimeout(() => {
              setupRealtimeSubscriptions()
            }, 5000)
          }
        })
    }

    setupRealtimeSubscriptions()

    return () => {
      console.log("[v0] Cleaning up student subscriptions")
      if (sessionChannel) {
        supabase.removeChannel(sessionChannel)
      }
      if (playersChannel) {
        supabase.removeChannel(playersChannel)
      }
      if (retryTimeout) {
        clearTimeout(retryTimeout)
      }
      if (pollTimeout) {
        clearTimeout(pollTimeout)
      }
      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current)
      }
    }
  }, [sessionId, nickname, router])

  const loadSessionAndQuiz = async () => {
    const supabase = createClient()

    const { data: sessionData, error: sessionError } = await supabase
      .from("game_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle()

    if (sessionError || !sessionData) {
      console.error("Error loading session:", sessionError)
      router.push("/student/join")
      return
    }

    setSession(sessionData)

    const { data: quizData, error: quizError } = await supabase
      .from("quizzes")
      .select("*")
      .eq("id", sessionData.quiz_id)
      .maybeSingle()

    if (quizError || !quizData) {
      console.error("Error loading quiz:", quizError)
      return
    }

    setQuiz(quizData)
  }

  const loadSession = async () => {
    const supabase = createClient()
    const { data, error } = await supabase.from("game_sessions").select("*").eq("id", sessionId).maybeSingle()

    if (data) {
      setSession(data)

      if (data.status === "finished") {
        router.push(`/student/results/${sessionId}`)
      }
    }
  }

  const loadPlayers = async () => {
    if (!nickname) return

    const supabase = createClient()
    const { data, error } = await supabase
      .from("players")
      .select("*")
      .eq("session_id", sessionId)
      .order("score", { ascending: false })

    if (error) {
      console.error("Error loading players:", error)
      return
    }

    if (data) {
      setPlayers(data)

      const player = data.find((p: Player) => p.nickname === nickname)
      if (player) {
        setCurrentPlayer(player)
      }
    }
  }

  const handleAnswerClick = async (answerIndex: number) => {
    if (!currentPlayer || !quiz || !session || selectedAnswer !== null) return
    if (session.status !== "question") return

    const questions = quiz.questions as Question[]
    const currentQuestion = questions[session.current_question || 0]

    const answers = currentPlayer.answers || []
    const hasAnswered = answers.some((a: any) => a.questionId === currentQuestion.id)
    if (hasAnswered) return

    setSelectedAnswer(answerIndex)
    setAnswerSubmittedAt(Date.now())

    const isCorrect = answerIndex === currentQuestion.correctAnswer

    const totalTime = 30
    const timeSpent = questionStartTimeRef.current > 0 
      ? Math.max(0, Math.floor((Date.now() - questionStartTimeRef.current) / 1000))
      : 0
    const remainingTime = Math.max(0, totalTime - timeSpent)
    const pointsEarned = isCorrect ? Math.round((remainingTime / totalTime) * 1000 * 0.95) : 0

    console.log("[v0] Question start time:", questionStartTimeRef.current, "Time spent:", timeSpent, "Remaining time:", remainingTime, "Points:", pointsEarned)

    const newAnswer = {
      questionId: currentQuestion.id,
      answerIndex,
      correct: isCorrect,
      timeSpent: timeSpent,
      points: pointsEarned,
    }

    const updatedAnswers = [...answers, newAnswer]

    const supabase = createClient()
    const { error } = await supabase
      .from("players")
      .update({
        answers: updatedAnswers,
      })
      .eq("id", currentPlayer.id)

    if (error) {
      console.error("Error submitting answer:", error)
    } else {
      setCurrentPlayer((prev) => (prev ? { ...prev, answers: updatedAnswers } : null))
      loadPlayers()
    }
  }

  const handleExit = async () => {
    if (confirm("Вы уверены, что хотите выйти из игры?")) {
      const supabase = createClient()
      await supabase.from("players").delete().eq("session_id", sessionId).eq("nickname", nickname)
      localStorage.removeItem(`nickname_${sessionId}`)
      router.push("/student/join")
    }
  }

  if (!quiz || !session || !nickname || !currentPlayer) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-xl">Загрузка...</div>
      </div>
    )
  }

  const questions = quiz.questions as Question[]
  const currentQuestionIndex = session.current_question || 0
  const currentQuestion = questions[currentQuestionIndex]

  const answers = currentPlayer.answers || []
  const hasAnswered = answers.some((a: any) => a.questionId === currentQuestion.id)
  const currentAnswer = answers.find((a: any) => a.questionId === currentQuestion.id)

  const sortedPlayers = [...players].sort((a, b) => b.score - a.score)
  const playerRank = sortedPlayers.findIndex((p) => p.nickname === nickname) + 1

  return (
    <div className="min-h-screen p-4 flex flex-col">
      <div className="absolute top-4 left-4 z-10">
        <Image src="/quiz-logo.png" alt="Лицейский КВИЗ" width={120} height={48} className="object-contain" />
      </div>

      {connectionStatus === "error" && (
        <div className="absolute top-4 right-4 z-10 bg-yellow-500/90 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm">
          Переподключение...
        </div>
      )}

      {showGetReady && (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 sm:p-16 border-2 border-white/20 text-center max-w-lg w-full animate-in zoom-in duration-500">
            <h2 className="text-3xl sm:text-5xl font-bold text-gray-800 text-balance">Приготовьтесь</h2>
          </div>
        </div>
      )}

      {!showGetReady && session.status === "question" && !hasAnswered && (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-2xl">
            <div className="grid grid-cols-2 gap-4">
              {currentQuestion.answers.slice(0, 4).map((answer: string, index: number) => (
                <button
                  key={index}
                  onClick={() => handleAnswerClick(index)}
                  disabled={selectedAnswer !== null}
                  className={`${ANSWER_COLORS[index]} rounded-3xl p-12 flex items-center justify-center min-h-[250px] hover:opacity-90 transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 shadow-2xl hover:shadow-3xl border-4 border-white/10`}
                >
                  {ANSWER_SHAPES[index]}
                </button>
              ))}
            </div>

            <div className="mt-8 bg-[#2a2a4a]/80 backdrop-blur-md rounded-3xl p-6 border border-white/10">
              <div className="flex items-center gap-6">
                <div className="relative w-16 h-16 flex-shrink-0">
                  <Image src="/person-emoji.png" alt="Player" width={64} height={64} />
                </div>
                <div className="flex-1">
                  <p className="text-white text-xl font-bold mb-1">{nickname}</p>
                  <p className="text-white/70 text-sm">У вас {currentPlayer.score || 0} очков</p>
                  <p className="text-white/70 text-sm">Вы на {playerRank} месте</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!showGetReady && session.status === "question" && hasAnswered && (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-12 sm:p-16 border-2 border-white/20 text-center max-w-md w-full">
            <div className="mb-6 flex justify-center">
              <Image src="/hourglass.png" alt="Waiting" width={120} height={120} className="object-contain" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-4">Ожидание...</h2>
            <p className="text-gray-600 text-lg">подождите, пока все ответят</p>
          </div>
        </div>
      )}

      {!showGetReady && session.status === "answer-reveal" && (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 sm:p-12 border-2 border-white/20 text-center max-w-lg w-full">
            {hasAnswered ? (
              currentAnswer?.correct ? (
                <>
                  <div className="mb-6 flex justify-center">
                    <Image src="/thumbs-up.png" alt="Correct" width={160} height={160} className="object-contain" />
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-2">Вы ответили</h2>
                  <h2 className="text-4xl sm:text-5xl font-bold text-green-500 mb-8">верно!</h2>
                </>
              ) : (
                <>
                  <div className="mb-6 flex justify-center">
                    <Image src="/thumbs-down.png" alt="Incorrect" width={160} height={160} className="object-contain" />
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-2">Вы ответили</h2>
                  <h2 className="text-4xl sm:text-5xl font-bold text-red-500 mb-8">неверно!</h2>
                </>
              )
            ) : (
              <>
                <div className="mb-6 flex justify-center">
                  <Image src="/hourglass.png" alt="No answer" width={160} height={160} className="object-contain" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-2">Время вышло</h2>
                <h2 className="text-4xl sm:text-5xl font-bold text-gray-500 mb-8">Вы не ответили</h2>
              </>
            )}

            {calculateStreak(currentPlayer.answers || []) >= 3 && (
              <div className="mb-6 flex items-center justify-center gap-3">
                <Image src="/fire.png" alt="Streak" width={32} height={32} className="animate-bounce" />
                <span className="text-3xl font-bold text-orange-500">
                  {calculateStreak(currentPlayer.answers || [])} подряд!
                </span>
              </div>
            )}

            <div className="mb-6 py-4 border-t border-gray-200">
              <p className="text-gray-600 text-sm mb-1">топ 3 игроков</p>
            </div>

            <div className="space-y-2">
              {sortedPlayers.slice(0, 3).map((player, index) => (
                <div key={player.id} className="flex items-center justify-between py-3 px-4 rounded-lg bg-gray-50">
                  <div className="flex items-center gap-3">
                    <Image src="/person-emoji.png" alt="Player" width={32} height={32} className="object-contain" />
                    <span className="text-gray-800 font-medium text-lg">{player.nickname}</span>
                  </div>
                  <span className="text-gray-800 font-bold text-2xl">{player.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
