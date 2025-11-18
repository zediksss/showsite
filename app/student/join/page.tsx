"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
import Image from "next/image"
import { setUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"

export default function StudentJoinPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [nickname, setNickname] = useState("")
  const [error, setError] = useState("")
  const [joining, setJoining] = useState(false)

  const gameCode = searchParams.get("code") || ""

  useEffect(() => {
    if (!gameCode) {
      router.push("/")
    }
  }, [gameCode, router])

  const handleJoin = async () => {
    setError("")

    if (!nickname.trim()) {
      setError("Введите ваш ник")
      return
    }

    if (nickname.trim().length > 25) {
      setError("Ник не должен превышать 25 символов")
      return
    }

    setJoining(true)
    const supabase = createClient()

    let retries = 3
    let session = null
    let sessionError = null

    while (retries > 0 && !session) {
      const result = await supabase
        .from("game_sessions")
        .select("*")
        .eq("game_code", gameCode)
        .eq("status", "lobby")
        .maybeSingle()

      session = result.data
      sessionError = result.error

      if (!session && retries > 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * (4 - retries)))
        retries--
      } else {
        break
      }
    }

    if (sessionError) {
      console.error("Ошибка поиска сессии:", sessionError)
      setError("Ошибка поиска игры: " + sessionError.message)
      setJoining(false)
      return
    }

    if (!session) {
      setError("Неверный код игры или игра уже началась")
      setJoining(false)
      return
    }

    const { data: existingPlayer } = await supabase
      .from("players")
      .select("*")
      .eq("session_id", session.id)
      .eq("nickname", nickname)
      .maybeSingle()

    if (existingPlayer) {
      setUserSession(nickname, "student")
      localStorage.setItem(`nickname_${session.id}`, nickname)
      router.push(`/student/lobby/${session.id}`)
      return
    }

    const { error: insertError } = await supabase.from("players").insert({
      session_id: session.id,
      nickname: nickname,
      score: 0,
    })

    if (insertError) {
      console.error("[v0] Error adding player:", insertError)
      setError("Ошибка присоединения: " + insertError.message)
      setJoining(false)
      return
    }

    console.log("[v0] Player added successfully:", nickname, "to session:", session.id)

    setUserSession(nickname, "student")
    localStorage.setItem(`nickname_${session.id}`, nickname)
    router.push(`/student/lobby/${session.id}`)
  }

  if (!gameCode) return null

  return (
    <main className="min-h-screen flex items-center justify-center p-4 -mt-20">
      <div className="flex flex-col items-center gap-6">
        <div className="w-80 h-80 relative -mb-16">
          <Image src="/quiz-logo.png" alt="Logo" fill className="object-contain" />
        </div>

        <div className="w-full max-w-md">
          <div className="flex flex-col items-center gap-6">
            <div className="w-full bg-white/95 backdrop-blur rounded-lg p-8 space-y-4 shadow-lg shadow-black/20">
              <div className="text-center">
                <p className="text-sm text-gray-500 mb-2">Код игры</p>
                <p className="text-2xl font-mono font-bold tracking-widest">{gameCode}</p>
              </div>

              <Input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Введите ваш ник"
                className="h-12 text-base rounded-lg"
                disabled={joining}
                maxLength={25}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleJoin()
                  }
                }}
              />
              <p className="text-xs text-gray-500 text-right -mt-2">{nickname.length}/25</p>
              <button
                onClick={handleJoin}
                className="btn-3d w-full h-12 bg-gray-400 hover:bg-gray-450 text-white font-semibold rounded-lg"
                style={{
                  boxShadow: "0 5px 0 #999999, 0 5px 15px rgba(0, 0, 0, 0.2)",
                }}
                disabled={joining}
              >
                {joining ? "Присоединение..." : "Присоединиться"}
              </button>
              {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            </div>

            <button
              onClick={() => router.push("/")}
              className="text-gray-300 font-semibold hover:text-white transition-all"
            >
              ← назад
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
