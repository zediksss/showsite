"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter, useParams } from 'next/navigation'
import { getUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import { generateGameCode } from "@/lib/game-code"
import Image from "next/image"
import { useSound } from "@/hooks/use-sound"
import { Volume2, X } from 'lucide-react'
import { QRCodeSVG } from "qrcode.react"

interface Player {
  id: string
  nickname: string
  score: number
  joined_at: string
}

export default function TeacherLobbyPage() {
  const router = useRouter()
  const params = useParams()
  const sessionIdOrQuizId = params.quizId as string

  const [quiz, setQuiz] = useState<any>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [gameCode, setGameCode] = useState("")
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [isConnected, setIsConnected] = useState(false)

  const { volume, setVolume, playSound, stopAllSounds } = useSound()
  const [previousPlayerCount, setPreviousPlayerCount] = useState(0)

  const initializingRef = useRef(false)
  const initializedRef = useRef(false)

  const qrCodeUrl = typeof window !== "undefined" ? `${window.location.origin}/student/join?code=${gameCode}` : ""

  const supabase = createClient()

  useEffect(() => {
    const session = getUserSession()
    if (!session.username || session.role !== "teacher") {
      router.push("/")
      return
    }

    if (!initializedRef.current) {
      initializedRef.current = true
      initializeSession()
    }

    playSound("/sounds/lobby.mp3", true)

    return () => {
      stopAllSounds()
    }
  }, [router, sessionIdOrQuizId])

  useEffect(() => {
    if (!sessionId) return

    console.log("[v0] Setting up Realtime for session:", sessionId)

    const channel = supabase
      .channel(`lobby:${sessionId}`, {
        config: {
          broadcast: { self: true },
          presence: { key: sessionId },
        },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload: any) => {
          console.log("[v0] *** POSTGRES CHANGE EVENT RECEIVED ***")
          console.log("[v0] Event type:", payload.eventType)
          console.log("[v0] Payload:", payload)
          console.log("[v0] Reloading players...")
          loadPlayers()
        },
      )
      .subscribe((status: string, err: any) => {
        console.log("[v0] Subscription status:", status)
        if (err) {
          console.error("[v0] Subscription error:", err)
        }
        setIsConnected(status === "SUBSCRIBED")
        if (status === "SUBSCRIBED") {
          console.log("[v0] Subscription ready, loading initial players")
          setTimeout(() => {
            loadPlayers()
          }, 100)
        }
      })

    return () => {
      console.log("[v0] Cleaning up Realtime subscription")
      channel.unsubscribe()
    }
  }, [sessionId])

  useEffect(() => {
    if (players.length > previousPlayerCount && previousPlayerCount > 0) {
      playSound("/sounds/join.mp3", false)
    }
    setPreviousPlayerCount(players.length)
  }, [players.length])

  const initializeSession = async () => {
    if (initializingRef.current) {
      console.log("[v0] Session initialization already in progress, skipping")
      return
    }

    initializingRef.current = true
    console.log("[v0] Starting session initialization...")

    const { data: sessionData, error: sessionError } = await supabase
      .from("game_sessions")
      .select("*, quizzes(*)")
      .eq("id", sessionIdOrQuizId)
      .eq("status", "lobby")
      .maybeSingle()

    if (sessionData && !sessionError) {
      console.log("[v0] Found existing session:", sessionData.id)
      setSessionId(sessionData.id)
      setGameCode(sessionData.game_code)
      setQuiz(sessionData.quizzes)
      setLoading(false)
      initializingRef.current = false
      return
    }

    const { data: quizData, error: quizError } = await supabase
      .from("quizzes")
      .select("*")
      .eq("id", sessionIdOrQuizId)
      .maybeSingle()

    if (quizError || !quizData) {
      console.error("Quiz not found:", quizError)
      initializingRef.current = false
      router.push("/teacher/dashboard")
      return
    }

    setQuiz(quizData)

    const code = generateGameCode()

    const { data: newSessionData, error: createError } = await supabase
      .from("game_sessions")
      .insert({
        quiz_id: sessionIdOrQuizId,
        game_code: code,
        status: "lobby",
      })
      .select()
      .single()

    if (createError || !newSessionData) {
      console.error("Error creating session:", createError)
      initializingRef.current = false
      return
    }

    console.log("[v0] Created session:", newSessionData.id, "with code:", code)

    setSessionId(newSessionData.id)
    setGameCode(code)
    setLoading(false)

    initializingRef.current = false

    router.replace(`/teacher/lobby/${newSessionData.id}`)
  }

  const loadPlayers = async () => {
    if (!sessionId) {
      console.log("[v0] Cannot load players: sessionId is null")
      return
    }

    console.log("[v0] ===== LOADING PLAYERS =====")
    console.log("[v0] Session ID:", sessionId)

    const { data, error } = await supabase
      .from("players")
      .select("*")
      .eq("session_id", sessionId)
      .order("joined_at", { ascending: true })

    if (error) {
      console.error("[v0] Error loading players:", error)
      return
    }

    console.log("[v0] Raw query result:", data)
    console.log("[v0] Players count:", data?.length || 0)
    console.log("[v0] Players data:", JSON.stringify(data, null, 2))

    if (data) {
      setPlayers(data)
      console.log("[v0] Players state updated successfully")
    }
  }

  const handleKickPlayer = async (playerId: string, nickname: string) => {
    if (!confirm(`Удалить игрока "${nickname}" из лобби?`)) {
      return
    }

    const { error } = await supabase.from("players").delete().eq("id", playerId)

    if (error) {
      console.error("Ошибка удаления игрока:", error)
      alert("Ошибка при удалении игрока")
    }
  }

  const handleStart = async () => {
    if (players.length === 0) {
      alert("Дождитесь хотя бы одного игрока")
      return
    }

    const { error } = await supabase
      .from("game_sessions")
      .update({
        status: "question",
        started_at: new Date().toISOString(),
        current_question: 0,
      })
      .eq("id", sessionId)

    if (error) {
      console.error("Error starting game:", error)
      alert("Ошибка при запуске игры. Попробуйте еще раз.")
      return
    }

    router.push(`/teacher/game/${sessionId}`)
  }

  const handleBack = async () => {
    if (confirm("Вы уверены? Все игроки будут отключены.")) {
      if (sessionId) {
        await supabase.from("game_sessions").delete().eq("id", sessionId)
      }
      router.push("/teacher/dashboard")
    }
  }

  if (!quiz) return null

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-no-repeat flex flex-col p-4"
      style={{ backgroundImage: 'url("/background-quiz.png")' }}
    >
      <div className="absolute top-6 left-6">
        <Image src="/quiz-logo.png" alt="Logo" width={120} height={48} className="object-contain" />
      </div>

      <div className="absolute bottom-6 left-6 flex items-center gap-3 bg-white/10 backdrop-blur-lg rounded-full px-4 py-2 border border-white/20">
        <Volume2 className="w-5 h-5 text-white" />
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={(e) => setVolume(Number.parseFloat(e.target.value))}
          className="w-24 accent-white"
        />
      </div>

      {!isConnected && sessionId && (
        <div className="absolute top-6 right-6 bg-yellow-500/90 text-white px-4 py-2 rounded-lg text-sm font-medium">
          Подключение...
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full">
        <div className="w-full max-w-2xl flex flex-col md:flex-row gap-6 items-center justify-center mb-8">
          {/* QR Code Section */}
          <div className="w-full max-w-sm p-6 bg-white/95 backdrop-blur rounded-lg shadow-lg">
            <div className="text-center">
              <p className="text-xs text-gray-600 mb-3 font-medium">ИЛИ ОТСКАНИРУЙТЕ QR-КОД</p>
              <div className="bg-white rounded-lg p-4 inline-block">
                {gameCode && qrCodeUrl && <QRCodeSVG value={qrCodeUrl} size={200} level="M" includeMargin={false} />}
              </div>
            </div>
          </div>

          {/* Game Code Section */}
          <div className="w-full max-w-sm p-6 bg-white/95 backdrop-blur rounded-lg shadow-lg">
            <div className="text-center">
              <p className="text-xs text-gray-600 mb-1 font-medium">КОД ДЛЯ ВХОДА</p>
              <p className="text-[10px] text-gray-500 mb-3">(русскими буквами)</p>
              <div className="bg-gradient-to-br from-gray-200 to-gray-300 rounded-lg py-4 shadow-inner">
                <p className="text-5xl font-bold text-gray-700 tracking-[0.3em] font-mono">{gameCode}</p>
              </div>
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-medium text-white mb-8">Ожидание игроков...</h2>

        {players.length > 0 && (
          <div className="flex flex-wrap gap-3 justify-center mb-12">
            {players.map((player) => (
              <div
                key={player.id}
                className="bg-white/10 backdrop-blur-lg rounded-[1.5rem] px-5 py-3 flex items-center gap-3 border border-white/20 shadow-lg relative group"
              >
                <Image src="/person-emoji.png" alt="Player" width={32} height={32} className="object-contain" />
                <p className="text-white font-medium text-base">{player.nickname}</p>
                <button
                  onClick={() => handleKickPlayer(player.id, player.nickname)}
                  className="ml-2 p-1 rounded-full bg-red-500/80 hover:bg-red-600 text-white transition-colors opacity-80 group-hover:opacity-100"
                  title="Удалить игрока"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={players.length === 0}
          className="btn-3d w-full max-w-md h-12 bg-gray-400 hover:bg-gray-450 text-white font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            boxShadow: "0 5px 0 #999999, 0 5px 15px rgba(0, 0, 0, 0.2)",
          }}
        >
          Запустить квиз
        </button>
      </div>
    </div>
  )
}
