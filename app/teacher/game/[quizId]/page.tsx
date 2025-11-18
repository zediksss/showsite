"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { getUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"
import { useSound } from "@/hooks/use-sound"
import { Volume2 } from 'lucide-react'

const ANSWER_COLORS = [
  "bg-red-500", // Red
  "bg-blue-500", // Blue
  "bg-yellow-500", // Yellow
  "bg-green-600", // Green
]

const ANSWER_SHAPES = [
  <svg key="triangle" className="w-8 h-8 text-white" viewBox="0 0 100 100">
    <polygon points="50,10 90,90 10,90" fill="currentColor" />
  </svg>,
  <svg key="diamond" className="w-8 h-8 text-white" viewBox="0 0 100 100">
    <polygon points="50,10 90,50 50,90 10,50" fill="currentColor" />
  </svg>,
  <svg key="circle" className="w-8 h-8 text-white" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="40" fill="currentColor" />
  </svg>,
  <svg key="square" className="w-8 h-8 text-white" viewBox="0 0 100 100">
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
  imageUrl?: string // Changed from image to imageUrl to match the database schema
}

interface PlayerPosition {
  id: string
  position: number
  score: number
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

function AnimatedScore({ from, to, duration = 1000 }: { from: number; to: number; duration?: number }) {
  const [displayValue, setDisplayValue] = useState(from)

  useEffect(() => {
    if (from === to) {
      setDisplayValue(to)
      return
    }

    const startTime = Date.now()
    const difference = to - from

    const animate = () => {
      const now = Date.now()
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)

      // Easing function for smooth animation
      const easeOutQuad = 1 - (1 - progress) * (1 - progress)
      const currentValue = Math.round(from + difference * easeOutQuad)

      setDisplayValue(currentValue)

      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }

    requestAnimationFrame(animate)
  }, [from, to, duration])

  return <span>{displayValue}</span>
}

export default function TeacherGamePage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.quizId as string
  const { volume, setVolume, playSound, stopSound, stopAllSounds } = useSound()

  const [session, setSession] = useState<any>(null)
  const [quiz, setQuiz] = useState<any>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [timeLeft, setTimeLeft] = useState(30)
  const [showQuestionIntro, setShowQuestionIntro] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [leaderboardCountdown, setLeaderboardCountdown] = useState(5)
  const [previousPositions, setPreviousPositions] = useState<PlayerPosition[]>([])
  const [previousScores, setPreviousScores] = useState<Map<string, number>>(new Map())
  const [animatedPercentages, setAnimatedPercentages] = useState([0, 0, 0, 0])
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [questionImage, setQuestionImage] = useState<string | null>(null)
  const [answeredCount, setAnsweredCount] = useState<number>(0)

  useEffect(() => {
    const userSession = getUserSession()
    if (!userSession.username || userSession.role !== "teacher") {
      router.push("/")
      return
    }

    loadSessionAndQuiz()

    return () => {
      stopAllSounds()
    }
  }, [router, sessionId])

  useEffect(() => {
    if (!sessionId) return

    const supabase = createClient()

    loadPlayers()

    const channel = supabase
      .channel(`game-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload: any) => {
          loadPlayers()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [sessionId])

  useEffect(() => {
    if (session?.status !== "question" || !quiz) return

    const questions = quiz.questions as Question[]
    const currentQuestionIndex = session.current_question || 0
    const currentQuestion = questions[currentQuestionIndex]

    setCurrentQuestion(currentQuestion)
    setQuestionImage(currentQuestion.imageUrl || null)

    const answeredPlayersCount = players.filter((player: Player) => {
      const answers = player.answers || []
      return answers.some((a: any) => a.questionId === currentQuestion.id)
    }).length

    console.log("[v0] Players who answered:", answeredPlayersCount, "out of", players.length)
    setAnsweredCount(answeredPlayersCount)

    if (players.length > 0 && answeredPlayersCount === players.length) {
      console.log("[v0] All players answered, revealing answer")
      handleRevealAnswer()
    }
  }, [players, session?.status, session?.current_question, quiz])

  useEffect(() => {
    if (session?.status !== "question") return

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          handleRevealAnswer()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [session?.current_question, session?.status])

  useEffect(() => {
    if (session?.status === "question") {
      setTimeLeft(30)
      setShowQuestionIntro(true)
      setAnsweredCount(0)
      const introTimer = setTimeout(() => {
        setShowQuestionIntro(false)
      }, 4000)

      return () => clearTimeout(introTimer)
    }
  }, [session?.current_question, session?.status])

  useEffect(() => {
    if (!showLeaderboard) return

    if (leaderboardCountdown <= 0) {
      // First hide leaderboard and show intro simultaneously
      setShowLeaderboard(false)
      setShowQuestionIntro(true)

      // Then proceed to next question
      proceedToNextQuestion()
      return
    }

    const timer = setTimeout(() => {
      setLeaderboardCountdown((prev) => prev - 1)
    }, 1000)

    return () => clearTimeout(timer)
  }, [showLeaderboard, leaderboardCountdown])

  useEffect(() => {
    if (!currentQuestion || !answeredCount) {
      setAnimatedPercentages([0, 0, 0, 0])
      return
    }

    const targetPercentages = getAnswerPercentages()
    const duration = 500
    const steps = 30
    const stepDuration = duration / steps
    let currentStep = 0

    const timer = setInterval(() => {
      currentStep++
      const progress = currentStep / steps

      setAnimatedPercentages(targetPercentages.map((target: number) => Math.round(target * progress)))

      if (currentStep >= steps) {
        setAnimatedPercentages(targetPercentages)
        clearInterval(timer)
      }
    }, stepDuration)

    return () => clearInterval(timer)
  }, [currentQuestion, answeredCount])

  useEffect(() => {
    if (session?.status === "question" && !showQuestionIntro) {
      playSound("/sounds/question.mp3")
    }
  }, [session?.status, showQuestionIntro])

  useEffect(() => {
    if (session?.status === "answer-reveal") {
      stopSound("/sounds/question.mp3")
      playSound("/sounds/endquestion.mp3")
    }
  }, [session?.status])

  useEffect(() => {
    if (showLeaderboard) {
      playSound("/sounds/points.mp3")
    }
  }, [showLeaderboard])

  const loadSessionAndQuiz = async () => {
    const supabase = createClient()

    const { data: sessionData, error: sessionError } = await supabase
      .from("game_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle()

    if (sessionError || !sessionData) {
      console.error("[v0] Ошибка загрузки сессии:", sessionError)
      router.push("/teacher/dashboard")
      return
    }

    setSession(sessionData)

    const { data: quizData, error: quizError } = await supabase
      .from("quizzes")
      .select("*")
      .eq("id", sessionData.quiz_id)
      .maybeSingle()

    if (quizError || !quizData) {
      console.error("[v0] Ошибка загрузки квиза:", quizError)
      router.push("/teacher/dashboard")
      return
    }

    setQuiz(quizData)
  }

  const loadPlayers = async () => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("players")
      .select("*")
      .eq("session_id", sessionId)
      .order("score", { ascending: false })

    if (error) {
      console.error("[v0] Ошибка загрузки игроков:", error)
      return
    }

    if (data) {
      setPlayers(data)
    }
  }

  const handleRevealAnswer = async () => {
    const supabase = createClient()
    await supabase.from("game_sessions").update({ status: "answer-reveal" }).eq("id", sessionId)

    setSession((prev: any) => ({ ...prev, status: "answer-reveal" }))
  }

  const handleNext = async () => {
    if (!quiz || !session) return

    const questions = quiz.questions as Question[]
    const nextQuestionIndex = (session.current_question || 0) + 1

    const isLastQuestion = nextQuestionIndex >= questions.length

    await updateAllPlayerScores()

    if (isLastQuestion) {
      const supabase = createClient()
      await supabase
        .from("game_sessions")
        .update({ status: "finished", ended_at: new Date().toISOString() })
        .eq("id", sessionId)

      await loadPlayers()
      
      router.push(`/teacher/results/${sessionId}`)
    } else {
      const scoresMap = new Map<string, number>()
      players.forEach((p) => scoresMap.set(p.id, p.score))
      setPreviousScores(scoresMap)

      setPreviousPositions(
        players.map((p, idx) => ({
          id: p.id,
          position: idx,
          score: p.score,
        })),
      )

      setTimeout(() => {
        setShowLeaderboard(true)
        setLeaderboardCountdown(5)
      }, 200)
    }
  }

  const proceedToNextQuestion = async () => {
    if (!quiz || !session) return

    const nextQuestionIndex = (session.current_question || 0) + 1

    const supabase = createClient()
    await supabase
      .from("game_sessions")
      .update({ status: "question", current_question: nextQuestionIndex })
      .eq("id", sessionId)

    setSession((prev: any) => ({ ...prev, status: "question", current_question: nextQuestionIndex }))
    setTimeLeft(30)
  }

  const handleEndGame = async () => {
    if (confirm("Вы уверены, что хотите завершить игру?")) {
      const supabase = createClient()
      await supabase
        .from("game_sessions")
        .update({ status: "finished", ended_at: new Date().toISOString() })
        .eq("id", sessionId)

      router.push("/teacher/dashboard")
    }
  }

  const updateAllPlayerScores = async () => {
    if (!quiz || !session) return

    const supabase = createClient()
    const questions = quiz.questions as Question[]
    const currentQuestion = questions[session.current_question || 0]

    for (const player of players) {
      const answers = player.answers || []
      const currentAnswer = answers.find((a: any) => a.questionId === currentQuestion.id)

      if (currentAnswer && currentAnswer.correct) {
        const newScore = (player.score || 0) + (currentAnswer.points || 0)
        await supabase.from("players").update({ score: newScore }).eq("id", player.id)
      }
    }

    await loadPlayers()
  }

  const getAnswerPercentages = () => {
    if (!currentQuestion) return [0, 0, 0, 0]

    const answersCount = [0, 0, 0, 0]
    let totalAnswers = 0

    players.forEach((player) => {
      const answers = player.answers || []
      const currentAnswer = answers.find((a: any) => a.questionId === currentQuestion.id)
      if (currentAnswer && currentAnswer.answerIndex !== undefined) {
        answersCount[currentAnswer.answerIndex]++
        totalAnswers++
      }
    })

    if (totalAnswers === 0) return [0, 0, 0, 0]

    return answersCount.map((count) => Math.round((count / totalAnswers) * 100))
  }

  const timerProgress = (timeLeft / 30) * 100
  const answerPercentages = getAnswerPercentages()

  if (!quiz || !session) return null

  return (
    <div
      className="min-h-screen relative flex flex-col"
      style={{
        backgroundImage: "url(/background-quiz.png)",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <header className="absolute top-6 left-6 z-10">
        <Image src="/quiz-logo.png" alt="Logo" width={120} height={48} className="object-contain" />
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="w-full max-w-4xl mx-auto">
          {showLeaderboard ? (
            <div className="flex items-center justify-center min-h-[60vh]">
              <Card className="p-12 bg-white/95 backdrop-blur-md border-2 border-white/20 rounded-3xl max-w-3xl w-full animate-in fade-in zoom-in duration-500">
                <h2 className="text-4xl font-bold text-gray-800 text-center mb-8">ТОП ИГРОКОВ</h2>
                <div className="space-y-4 mb-8">
                  {players.slice(0, 5).map((player: Player, index: number) => {
                    const previousPos = previousPositions.find((p: PlayerPosition) => p.id === player.id)
                    const positionChanged = previousPos && previousPos.position !== index
                    const movedUp = previousPos && previousPos.position > index
                    const movedDown = previousPos && previousPos.position < index
                    const streak = calculateStreak(player.answers || [])
                    const previousScore = previousScores.get(player.id) || player.score

                    return (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between gap-4 p-4 bg-white/50 rounded-2xl transition-all duration-700 transform ${
                          movedUp ? "animate-in slide-in-from-bottom-4" : ""
                        } ${movedDown ? "animate-in slide-in-from-top-4" : ""}`}
                        style={{
                          animationDelay: `${index * 100}ms`,
                        }}
                      >
                        <div className="flex items-center gap-4 flex-1">
                          <span className="text-3xl font-bold text-gray-500 w-8">{index + 1}.</span>
                          <Image
                            src="/person-emoji.png"
                            alt="Player"
                            width={48}
                            height={48}
                            className="flex-shrink-0"
                          />
                          <p className="text-2xl font-bold text-gray-800">{player.nickname}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          {streak >= 3 && (
                            <div className="flex items-center gap-2">
                              <Image
                                src="/fire.png"
                                alt="Streak"
                                width={32}
                                height={32}
                                className="animate-[wiggle_0.5s_ease-in-out_infinite]"
                              />
                              <span className="text-xl font-bold text-orange-500">{streak}</span>
                            </div>
                          )}
                          {positionChanged && <div className="text-2xl animate-bounce">{movedUp ? "⬆️" : "⬇️"}</div>}
                          <span className="text-4xl font-bold text-gray-800 min-w-[120px] text-right">
                            <AnimatedScore from={previousScore} to={player.score} duration={800} />
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <p className="text-center text-gray-600 text-lg">
                  следующий вопрос начнется через {leaderboardCountdown} секунд
                </p>
              </Card>
            </div>
          ) : showQuestionIntro ? (
            <div className="flex items-center justify-center min-h-[60vh]">
              <Card className="p-12 bg-white/95 backdrop-blur-md border-2 border-white/20 rounded-3xl max-w-3xl">
                <h2 className="text-5xl font-bold text-balance text-gray-800 text-center animate-in fade-in zoom-in duration-500">
                  {currentQuestion?.question}
                </h2>
              </Card>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6 px-4">
                <div className="relative w-20 h-20">
                  <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r="36" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="8" fill="none" />
                    <circle
                      cx="40"
                      cy="40"
                      r="36"
                      stroke="white"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 36}`}
                      strokeDashoffset={`${2 * Math.PI * 36 * (1 - timerProgress / 100)}`}
                      className="transition-all duration-1000 ease-linear"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Image src="/alarm-clock.png" alt="Timer" width={40} height={40} />
                  </div>
                </div>
                <div className="bg-white/90 rounded-full px-6 py-3 flex items-center gap-2">
                  <span className="text-2xl font-bold text-gray-800">{answeredCount}</span>
                  <span className="text-sm text-gray-600">/ {players.length} ответили</span>
                </div>
              </div>
              <Card className="p-8 bg-white/95 backdrop-blur-md mb-6 border-2 border-white/20 rounded-3xl animate-in slide-in-from-top duration-500">
                {questionImage && (
                  <div className="relative w-full h-64 mb-6 rounded-2xl overflow-hidden">
                    <Image src={questionImage || "/placeholder.svg"} alt="Question" fill className="object-contain" />
                  </div>
                )}
                <h2 className="text-4xl font-bold mb-8 text-balance text-gray-800 text-center">
                  {currentQuestion?.question}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  {currentQuestion?.answers.map((answer: string, index: number) => (
                    <div
                      key={index}
                      className={`${ANSWER_COLORS[index]} rounded-2xl p-6 flex items-center gap-4 min-h-[80px] transition-all relative ${
                        session.status === "answer-reveal" && index === currentQuestion.correctAnswer
                          ? "ring-8 ring-white shadow-2xl scale-105"
                          : session.status === "answer-reveal"
                            ? "opacity-50"
                            : ""
                      }`}
                    >
                      <div className="flex-shrink-0">{ANSWER_SHAPES[index]}</div>
                      <p className="text-white text-xl font-bold flex-1">{answer}</p>
                      {session.status === "answer-reveal" && (
                        <div className="text-white text-2xl font-bold">{animatedPercentages[index]}%</div>
                      )}
                    </div>
                  ))}
                </div>
                {session.status === "answer-reveal" && (
                  <Button
                    onClick={handleNext}
                    size="lg"
                    className="w-full h-16 text-xl bg-gradient-to-r from-[#5C2E2E] to-[#8B4545] hover:from-[#4A2424] hover:to-[#6B3535] rounded-2xl shadow-[0_8px_0_rgb(74,36,36)] active:shadow-[0_4px_0_rgb(74,36,36)] active:translate-y-1 transition-all"
                  >
                    {session.current_question >= quiz.questions.length - 1 ? "Показать результаты" : "Следующий вопрос"}
                  </Button>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
      <div className="absolute bottom-6 left-6 flex items-center gap-3 bg-white/20 backdrop-blur-md rounded-full px-4 py-3">
        <Volume2 className="w-5 h-5 text-white" />
        <input
          type="range"
          min="0"
          max="100"
          value={volume * 100}
          onChange={(e) => setVolume(Number(e.target.value) / 100)}
          className="w-24 h-2 bg-white/30 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
        />
      </div>
      <div className="absolute bottom-6 right-6">
        <Button
          onClick={handleEndGame}
          variant="outline"
          className="bg-red-600/20 border-red-500/30 text-white hover:bg-red-600/30 backdrop-blur-md"
        >
          Завершить игру
        </Button>
      </div>
    </div>
  )
}
