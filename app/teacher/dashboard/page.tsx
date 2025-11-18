"use client"

import { useEffect, useState } from "react"
import { useRouter } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { getUserSession, clearUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"
import { Plus, Play, Edit, Trash2 } from 'lucide-react'

interface Quiz {
  id: string
  title: string
  questions: any
  created_at: string
  created_by: string
}

export default function TeacherDashboard() {
  const router = useRouter()
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [username, setUsername] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const session = getUserSession()
    if (!session.username || session.role !== "teacher") {
      router.push("/")
      return
    }
    setUsername(session.username)
    loadQuizzes(session.username)
  }, [router])

  const loadQuizzes = async (currentUsername?: string) => {
    const user = currentUsername || username
    console.log("[v0] Loading quizzes for user:", user)
    
    const supabase = createClient()
    const { data, error } = await supabase
      .from("quizzes")
      .select("*")
      .eq("created_by", user)
      .order("created_at", { ascending: false })

    console.log("[v0] Quizzes loaded:", { count: data?.length, error, data })

    if (!error && data) {
      setQuizzes(data)
    }
    setLoading(false)
  }

  const handleLogout = () => {
    clearUserSession()
    router.push("/")
  }

  const handleCreateQuiz = () => {
    router.push("/teacher/quiz/new")
  }

  const handleEditQuiz = (quizId: string) => {
    router.push(`/teacher/quiz/${quizId}`)
  }

  const handleStartQuiz = (quizId: string) => {
    router.push(`/teacher/lobby/${quizId}`)
  }

  const handleDeleteQuiz = async (quizId: string) => {
    if (confirm("Вы уверены, что хотите удалить этот квиз? Это также удалит все сессии и результаты игроков.")) {
      const supabase = createClient()

      // Delete all players from sessions related to this quiz
      const { data: sessions } = await supabase.from("game_sessions").select("id").eq("quiz_id", quizId)

      if (sessions && sessions.length > 0) {
        const sessionIds = sessions.map((s: any) => s.id)
        await supabase.from("players").delete().in("session_id", sessionIds)
      }

      // Delete all sessions for this quiz
      await supabase.from("game_sessions").delete().eq("quiz_id", quizId)

      // Finally delete the quiz itself
      await supabase.from("quizzes").delete().eq("id", quizId)

      loadQuizzes()
    }
  }

  if (!username || loading) return null

  const canCreateMore = quizzes.length < 5

  return (
    <div className="min-h-screen bg-[#0a0e27] relative">
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/background-quiz.png')",
        }}
      />
      <div className="relative z-10">
        <header className="bg-white/5 backdrop-blur-md border-b border-white/10">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 relative">
                <Image src="/quiz-logo.png" alt="Quiz Logo" fill className="object-contain" />
              </div>
              <h1 className="text-2xl font-bold text-white">Панель учителя</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-white/90">Привет, {username}!</span>
              <Button
                onClick={handleLogout}
                variant="outline"
                className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              >
                Выйти
              </Button>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-white">Мои квизы</h2>
              <p className="text-white/70 mt-2">
                {quizzes.length}/5 доступных квизов создано
                {!canCreateMore && " (удалите старые, чтобы создать больше квизов)"}
              </p>
            </div>
            <Button
              onClick={handleCreateQuiz}
              size="lg"
              className="bg-white text-[#5C2E2E] hover:bg-white/90 font-semibold"
              disabled={!canCreateMore}
            >
              <Plus className="mr-2 h-5 w-5" />
              Создать квиз
            </Button>
          </div>

          {quizzes.length === 0 ? (
            <Card className="p-12 text-center bg-white/10 backdrop-blur-md border-white/20">
              <p className="text-white/70 text-lg mb-4">У вас пока нет квизов</p>
              <Button onClick={handleCreateQuiz} size="lg" className="bg-white text-[#5C2E2E] hover:bg-white/90">
                Создать первый квиз
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <Card
                  key={quiz.id}
                  className="p-6 bg-white/10 backdrop-blur-md border-white/20 hover:bg-white/15 transition-colors"
                >
                  <div className="flex flex-col h-full">
                    <h3 className="text-xl font-bold text-white mb-2 line-clamp-2">{quiz.title}</h3>
                    <p className="text-white/70 text-sm mb-4">Вопросов: {quiz.questions?.length || 0}</p>
                    <div className="flex flex-col gap-2 mt-auto">
                      <Button
                        onClick={() => handleStartQuiz(quiz.id)}
                        className="w-full bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Начать
                      </Button>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleEditQuiz(quiz.id)}
                          variant="outline"
                          className="flex-1 bg-white/20 border-white/30 text-white hover:bg-white/30"
                        >
                          <Edit className="mr-2 h-4 w-4" />
                          Изменить
                        </Button>
                        <Button
                          onClick={() => handleDeleteQuiz(quiz.id)}
                          variant="outline"
                          className="flex-1 bg-red-600/20 border-red-500/30 text-white hover:bg-red-600/30"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Удалить
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
