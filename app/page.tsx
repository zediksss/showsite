"use client"

import { useState } from "react"
import { useRouter } from 'next/navigation'
import { Input } from "@/components/ui/input"
import { User } from 'lucide-react'
import Image from 'next/image'

export default function HomePage() {
  const router = useRouter()
  const [quizCode, setQuizCode] = useState("")
  const [error, setError] = useState("")
  const [showTeacherModal, setShowTeacherModal] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")

  const handleJoinQuiz = () => {
    setError("")

    if (!quizCode.trim()) {
      setError("Введите код квиза")
      return
    }

    router.push(`/student/join?code=${quizCode.toUpperCase()}`)
  }

  const validateTeacher = (user: string, pass: string) => {
    return user === "teacher" && pass === "password"
  }

  const handleTeacherLogin = () => {
    setError("")

    if (!username.trim() || !password.trim()) {
      setError("Введите логин или пароль")
      return
    }

    if (!validateTeacher(username, password)) {
      setError("Неверный логин или пароль")
      return
    }

    router.push("/teacher/dashboard")
  }

  return (
    <main className="min-h-screen w-full flex items-center justify-center p-4" style={{ 
      backgroundColor: "#0a1a3a",
      backgroundImage: "linear-gradient(135deg, #0a1a3a 0%, #1a2f5a 25%, #2d1b5e 50%, #1a3a5a 75%, #0a1a3a 100%)",
      backgroundAttachment: "fixed"
    }}>

      {/* Teacher login button */}
      <button
        onClick={() => setShowTeacherModal(true)}
        className="absolute top-6 right-6 w-12 h-12 rounded-full flex items-center justify-center transition-all z-40"
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.1)",
        }}
      >
        <User className="w-6 h-6 text-white" />
      </button>

      {/* Main content */}
      <div className="flex flex-col items-center gap-8 relative z-10 max-w-md w-full">
        <div className="text-center mb-4">
          <Image
            src="/quiz-logo.png"
            alt="Лицейский КВИЗ"
            width={200}
            height={80}
            priority
            style={{ maxWidth: "100%", height: "auto" }}
          />
        </div>

        {/* Quiz code input form */}
        <div className="w-full">
          <div
            className="rounded-2xl p-8 space-y-4 shadow-2xl"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
            }}
          >
            <input
              value={quizCode}
              onChange={(e) => setQuizCode(e.target.value.toUpperCase())}
              placeholder="ВВЕДИТЕ КОД"
              maxLength={5}
              className="w-full h-12 px-4 text-base rounded-lg uppercase font-mono text-center text-lg tracking-widest border-2 focus:outline-none transition-colors"
              style={{
                borderColor: "#d0d0d0",
                backgroundColor: "#ffffff",
                color: "#1a1a1a",
                fontFamily: "monospace"
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleJoinQuiz()
                }
              }}
            />
            <button
              onClick={handleJoinQuiz}
              className="w-full h-12 font-semibold rounded-lg transition-all text-white"
              style={{
                backgroundColor: "#888888",
                boxShadow: "0 5px 0 #666666, 0 5px 15px rgba(0, 0, 0, 0.3)",
                cursor: "pointer"
              }}
              onMouseEnter={(e) => {
                (e.target as HTMLButtonElement).style.boxShadow = "0 3px 0 #666666, 0 3px 10px rgba(0, 0, 0, 0.3)";
                (e.target as HTMLButtonElement).style.transform = "translateY(2px)";
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLButtonElement).style.boxShadow = "0 5px 0 #666666, 0 5px 15px rgba(0, 0, 0, 0.3)";
                (e.target as HTMLButtonElement).style.transform = "translateY(0)";
              }}
            >
              Присоединиться
            </button>
            {error && !showTeacherModal && (
              <p className="text-red-600 text-sm text-center font-medium">{error}</p>
            )}
          </div>
        </div>
      </div>

      {/* Teacher modal */}
      {showTeacherModal && (
        <div
          className="fixed inset-0 flex items-center justify-center p-4 z-50"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.5)",
          }}
          onClick={() => setShowTeacherModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl p-8 space-y-4 shadow-2xl"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold" style={{ color: "#1a1a1a" }}>
                Вход для учителя
              </h2>
              <button
                onClick={() => setShowTeacherModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
                style={{ color: "#999999", background: "none", border: "none", cursor: "pointer" }}
              >
                ×
              </button>
            </div>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Логин"
              className="w-full h-12 px-4 text-base rounded-lg border-2 focus:outline-none transition-colors"
              style={{
                borderColor: "#d0d0d0",
                backgroundColor: "#ffffff",
                color: "#1a1a1a",
              }}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Пароль"
              className="w-full h-12 px-4 text-base rounded-lg border-2 focus:outline-none transition-colors"
              style={{
                borderColor: "#d0d0d0",
                backgroundColor: "#ffffff",
                color: "#1a1a1a",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleTeacherLogin()
                }
              }}
            />
            <button
              onClick={handleTeacherLogin}
              className="w-full h-12 font-semibold rounded-lg transition-all text-white"
              style={{
                backgroundColor: "#888888",
                boxShadow: "0 5px 0 #666666, 0 5px 15px rgba(0, 0, 0, 0.3)",
                cursor: "pointer"
              }}
              onMouseEnter={(e) => {
                (e.target as HTMLButtonElement).style.boxShadow = "0 3px 0 #666666, 0 3px 10px rgba(0, 0, 0, 0.3)";
                (e.target as HTMLButtonElement).style.transform = "translateY(2px)";
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLButtonElement).style.boxShadow = "0 5px 0 #666666, 0 5px 15px rgba(0, 0, 0, 0.3)";
                (e.target as HTMLButtonElement).style.transform = "translateY(0)";
              }}
            >
              Вход
            </button>
            {error && showTeacherModal && (
              <p className="text-red-600 text-sm text-center font-medium">{error}</p>
            )}
            <div className="text-center pt-2">
              <a
                href="https://clck.ru/3QF2Wo"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm hover:underline transition-colors"
                style={{ color: "#0066cc" }}
              >
                Регистрация
              </a>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
