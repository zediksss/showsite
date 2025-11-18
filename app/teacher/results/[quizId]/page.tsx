"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { createBrowserClient } from "@supabase/ssr"
import Image from "next/image"
import { useSound } from "@/hooks/use-sound"
import { Slider } from "@/components/ui/slider"

type Player = {
  id: string
  nickname: string
  score: number
}

type Session = {
  id: string
  quiz_id: string
  status: string
}

type Quiz = {
  id: string
  name: string
}

export default function TeacherResultsPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.quizId as string

  const [players, setPlayers] = useState<Player[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [loading, setLoading] = useState(true)

  const [showThird, setShowThird] = useState(false)
  const [showSecond, setShowSecond] = useState(false)
  const [isShaking, setIsShaking] = useState(false)
  const [showFirst, setShowFirst] = useState(false)
  const [showRest, setShowRest] = useState(false)

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  const { playSound, stopSound, volume, setVolume } = useSound()

  useEffect(() => {
    loadData()

    return () => {
      stopSound("/sounds/thirdandsecond.mp3")
      stopSound("/sounds/shake.mp3")
      stopSound("/sounds/first.mp3")
    }
  }, [sessionId])

  useEffect(() => {
    if (!showThird) {
      setTimeout(() => {
        setShowThird(true)
        playSound("/sounds/thirdandsecond.mp3")
      }, 2000)

      setTimeout(() => setShowSecond(true), 5000)

      setTimeout(() => {
        setIsShaking(true)
        stopSound("/sounds/thirdandsecond.mp3")
        playSound("/sounds/shake.mp3")
      }, 8000)

      setTimeout(() => {
        setIsShaking(false)
        setShowFirst(true)
        stopSound("/sounds/shake.mp3")
        playSound("/sounds/first.mp3")
      }, 11000)

      setTimeout(() => setShowRest(true), 12500)
    }
  }, [showThird])

  const loadData = async () => {
    try {
      const { data: sessionData, error: sessionError } = await supabase
        .from("game_sessions")
        .select("*")
        .eq("id", sessionId)
        .single()

      if (sessionError) throw sessionError
      setSession(sessionData)

      const { data: quizData, error: quizError } = await supabase
        .from("quizzes")
        .select("*")
        .eq("id", sessionData.quiz_id)
        .single()

      if (quizError) throw quizError
      setQuiz(quizData)

      const { data: playersData, error: playersError } = await supabase
        .from("players")
        .select("*")
        .eq("session_id", sessionId)
        .order("score", { ascending: false })

      if (playersError) throw playersError
      setPlayers(playersData || [])
    } catch (error) {
      console.error("Error loading results:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleFinish = () => {
    router.push("/teacher/dashboard")
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-2xl">Загрузка результатов...</div>
      </div>
    )
  }

  if (!session || !quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-2xl">Результаты не найдены</div>
      </div>
    )
  }

  const sortedPlayers = [...players].sort((a, b) => b.score - a.score)

  return (
    <div className={`min-h-screen py-12 relative overflow-hidden ${isShaking ? "animate-shake" : ""}`}>
      <div className="fixed bottom-6 left-6 z-50">
        <div className="bg-white/90 backdrop-blur-sm rounded-lg p-4 shadow-lg">
          <div className="flex items-center gap-3 min-w-[200px]">
            <span className="text-sm font-medium">🔊</span>
            <Slider
              value={[volume * 100]}
              onValueChange={(value) => setVolume(value[0] / 100)}
              max={100}
              step={1}
              className="flex-1"
            />
            <span className="text-sm font-medium w-10 text-right">{Math.round(volume * 100)}%</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl relative z-10">
        <div className="text-center mb-8">
          <div className="w-20 h-20 relative mx-auto mb-4">
            <Image src="/quiz-logo.png" alt="Logo" width={80} height={80} className="object-contain" />
          </div>
          <h1 className="text-5xl font-bold text-white mb-2">Игра окончена!</h1>
          <p className="text-white/80 text-xl">{quiz.name}</p>
        </div>

        <div className="flex items-end justify-center gap-8 mb-12 min-h-[400px]">
          {/* 3rd place - Left */}
          <div
            className={`flex flex-col items-center transition-all duration-1000 ease-out ${
              showThird ? "translate-y-0 opacity-100" : "translate-y-[500px] opacity-0"
            }`}
          >
            {sortedPlayers[2] && (
              <>
                <div className="text-white text-2xl font-bold mb-1">{sortedPlayers[2].nickname}</div>
                <div className="text-white text-lg mb-4">{sortedPlayers[2].score} очков</div>
              </>
            )}
            <Image src="/podium-third.png" alt="Third place" width={200} height={200} className="w-[200px]" />
          </div>

          {/* 1st place - Center */}
          <div
            className={`flex flex-col items-center transition-all duration-1000 ease-out ${
              showFirst ? "translate-y-0 opacity-100" : "translate-y-[500px] opacity-0"
            }`}
          >
            {sortedPlayers[0] && (
              <>
                <div className="text-white text-3xl font-bold mb-1">{sortedPlayers[0].nickname}</div>
                <div className="text-white text-xl mb-4">{sortedPlayers[0].score} очков</div>
              </>
            )}
            <Image src="/podium-first.png" alt="First place" width={250} height={250} className="w-[250px]" />
          </div>

          {/* 2nd place - Right */}
          <div
            className={`flex flex-col items-center transition-all duration-1000 ease-out ${
              showSecond ? "translate-y-0 opacity-100" : "translate-y-[500px] opacity-0"
            }`}
          >
            {sortedPlayers[1] && (
              <>
                <div className="text-white text-2xl font-bold mb-1">{sortedPlayers[1].nickname}</div>
                <div className="text-white text-lg mb-4">{sortedPlayers[1].score} очков</div>
              </>
            )}
            <Image src="/podium-second.png" alt="Second place" width={200} height={200} className="w-[200px]" />
          </div>
        </div>

        {/* Rest of players */}
        {sortedPlayers.length > 3 && (
          <Card
            className={`p-6 bg-white/95 backdrop-blur-sm mb-6 transition-all duration-500 ${
              showRest ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
            }`}
          >
            <h3 className="text-xl font-bold mb-4">Остальные участники</h3>
            <div className="space-y-2">
              {sortedPlayers.slice(3).map((player, index) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-100 to-gray-200 rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-xl w-8">{index + 4}.</span>
                    <span className="text-lg font-semibold">{player.nickname}</span>
                  </div>
                  <span className="text-xl font-bold">{player.score}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="flex gap-4">
          <Button
            onClick={handleFinish}
            size="lg"
            className="flex-1 h-14 text-lg bg-white text-gray-900 hover:bg-white/90"
          >
            Завершить и вернуться
          </Button>
        </div>
      </div>
    </div>
  )
}
