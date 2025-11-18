"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter, useParams } from 'next/navigation'
import { getUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"

interface Player {
  id: string
  nickname: string
  score: number
}

export default function StudentLobbyPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.quizId as string

  const [username, setUsername] = useState("")
  const [quiz, setQuiz] = useState<any>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "error">("connecting")
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const session = getUserSession()
    if (!session.username || session.role !== "student") {
      router.push("/")
      return
    }
    setUsername(session.username)

    localStorage.setItem(`nickname_${sessionId}`, session.username)

    loadSessionData()
  }, [router, sessionId])

  useEffect(() => {
    if (!sessionId) return

    const supabase = createClient()
    let playersChannel: any = null
    let sessionChannel: any = null

    const setupRealtimeSubscriptions = () => {
      if (playersChannel) {
        supabase.removeChannel(playersChannel)
      }
      if (sessionChannel) {
        supabase.removeChannel(sessionChannel)
      }

      // Subscribe to players changes
      playersChannel = supabase
        .channel(`players-${sessionId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "players",
            filter: `session_id=eq.${sessionId}`,
          },
          (payload: any) => {
            if (payload.eventType === "DELETE" && payload.old.nickname === username) {
              alert("Вас исключили из игры")
              localStorage.removeItem(`nickname_${sessionId}`)
              router.push("/student/join")
              return
            }
            loadPlayers()
          },
        )
        .subscribe((status: string) => {
          if (status === "SUBSCRIBED") {
            setConnectionStatus("connected")
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
            setConnectionStatus("error")
            if (retryTimeoutRef.current) {
              clearTimeout(retryTimeoutRef.current)
            }
            retryTimeoutRef.current = setTimeout(() => {
              setupRealtimeSubscriptions()
            }, 3000)
          }
        })

      // Subscribe to session status changes (game start)
      sessionChannel = supabase
        .channel(`session-status-${sessionId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "game_sessions",
            filter: `id=eq.${sessionId}`,
          },
          (payload: any) => {
            if (payload.new && payload.new.status === "question") {
              router.push(`/student/game/${sessionId}`)
            }
          },
        )
        .subscribe()

      return () => {
        if (playersChannel) supabase.removeChannel(playersChannel)
        if (sessionChannel) supabase.removeChannel(sessionChannel)
      }
    }

    const cleanup = setupRealtimeSubscriptions()

    return () => {
      cleanup()
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current)
      }
    }
  }, [sessionId, router, username])

  const loadSessionData = async () => {
    const supabase = createClient()

    const { data: sessionData, error: sessionError } = await supabase
      .from("game_sessions")
      .select("*, quizzes(*)")
      .eq("id", sessionId)
      .maybeSingle()

    if (sessionError) {
      console.error("Ошибка загрузки сессии:", sessionError)
      router.push("/")
      return
    }

    if (!sessionData) {
      console.error("Сессия не найдена")
      router.push("/")
      return
    }

    if (sessionData.status === "question") {
      router.push(`/student/game/${sessionId}`)
      return
    }

    setQuiz(sessionData.quizzes)
    loadPlayers()
  }

  const loadPlayers = async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from("players")
      .select("*")
      .eq("session_id", sessionId)
      .order("joined_at", { ascending: true })

    if (data) {
      setPlayers(data)
    }
  }

  const handleExit = async () => {
    if (confirm("Вы уверены, что хотите выйти из игры?")) {
      const supabase = createClient()
      await supabase.from("players").delete().eq("session_id", sessionId).eq("nickname", username)
      localStorage.removeItem(`nickname_${sessionId}`)
      router.push("/student/join")
    }
  }

  if (!quiz || !username) return null

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-no-repeat flex flex-col p-4"
      style={{ backgroundImage: 'url("/background-quiz.png")' }}
    >
      <div className="absolute top-6 left-6">
        <Image src="/quiz-logo.png" alt="Logo" width={120} height={48} className="object-contain" />
      </div>

      {connectionStatus === "error" && (
        <div className="absolute top-6 right-6 bg-yellow-500/90 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm">
          Переподключение...
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto">
        <div className="relative mb-8 w-64 h-64 bg-white/10 backdrop-blur-xl rounded-[2.5rem] flex items-center justify-center shadow-2xl border border-white/20">
          <div className="flex flex-col items-center gap-4">
            <Image src="/person-emoji.png" alt="Player" width={96} height={96} className="object-contain" />
            <h2 className="text-3xl font-bold text-white">{username}</h2>
          </div>
        </div>

        <p className="text-xl text-white font-medium text-center mb-2">Вы в игре! Видите себя на экране?</p>

        <p className="text-base text-white/60 text-center">Квиз скоро начнется</p>
      </div>

      <div className="flex justify-center pb-6">
        <button
          onClick={handleExit}
          className="px-8 py-4 bg-red-500/90 hover:bg-red-600/90 text-white rounded-2xl font-semibold transition-colors backdrop-blur-sm border border-white/20 text-lg shadow-lg"
        >
          Выйти из игры
        </button>
      </div>
    </div>
  )
}
