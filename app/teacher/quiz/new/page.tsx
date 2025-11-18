"use client"

import { useEffect, useState } from "react"
import { useRouter } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { getUserSession } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import { Trash2, Plus, ArrowLeft, ImagePlus, X } from 'lucide-react'
import Image from "next/image"

interface Question {
  id: string
  question: string
  answers: string[]
  correctAnswer: number
  time: number
  imageUrl?: string
}

export default function NewQuizPage() {
  const router = useRouter()

  const [quizName, setQuizName] = useState("")
  const [questions, setQuestions] = useState<Question[]>([
    {
      id: "q1",
      question: "",
      answers: ["", "", "", ""],
      correctAnswer: 0,
      time: 30,
    },
  ])
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [checkingLimit, setCheckingLimit] = useState(true)
  const [uploadingImage, setUploadingImage] = useState<string | null>(null)

  useEffect(() => {
    const session = getUserSession()
    if (!session.username || session.role !== "teacher") {
      router.push("/")
      return
    }

    checkQuizLimit()
  }, [router])

  const checkQuizLimit = async () => {
    const supabase = createClient()
    const session = getUserSession()
    const username = session.username

    const { data, error } = await supabase.from("quizzes").select("id").eq("created_by", username)

    if (!error && data && data.length >= 5) {
      alert("Вы достигли лимита в 5 квизов. Удалите старые квизы, чтобы создать новые.")
      router.push("/teacher/dashboard")
      return
    }

    setCheckingLimit(false)
  }

  const handleSave = async () => {
    setError("")

    if (!quizName.trim()) {
      setError("Введите название квиза")
      return
    }

    if (questions.length === 0) {
      setError("Добавьте хотя бы один вопрос")
      return
    }

    for (const q of questions) {
      if (!q.question.trim()) {
        setError("Все вопросы должны быть заполнены")
        return
      }
      if (q.answers.some((a) => !a.trim())) {
        setError("Все варианты ответов должны быть заполнены")
        return
      }
    }

    setSaving(true)
    const supabase = createClient()
    const session = getUserSession()
    const username = session.username

    console.log("[v0] Saving quiz with data:", {
      title: quizName,
      questions: questions,
      created_by: username,
    })

    const { data, error: saveError } = await supabase.from("quizzes").insert({
      title: quizName,
      questions: questions,
      created_by: username,
    }).select()

    console.log("[v0] Save result:", { data, error: saveError })

    if (saveError) {
      setError("Ошибка сохранения: " + saveError.message)
      console.error("[v0] Save error details:", saveError)
      setSaving(false)
      return
    }

    router.push("/teacher/dashboard")
  }

  const addQuestion = () => {
    if (questions.length >= 50) {
      setError("Максимум 50 вопросов")
      return
    }

    setQuestions([
      ...questions,
      {
        id: `q${Date.now()}`,
        question: "",
        answers: ["", "", "", ""],
        correctAnswer: 0,
        time: 30,
      },
    ])
  }

  const removeQuestion = (index: number) => {
    if (questions.length === 1) {
      setError("Должен быть хотя бы один вопрос")
      return
    }
    setQuestions(questions.filter((_, i) => i !== index))
  }

  const updateQuestion = (index: number, updates: Partial<Question>) => {
    const updated = [...questions]
    updated[index] = { ...updated[index], ...updates }
    setQuestions(updated)
  }

  const updateAnswer = (questionIndex: number, answerIndex: number, value: string) => {
    const updated = [...questions]
    updated[questionIndex].answers[answerIndex] = value
    setQuestions(updated)
  }

  const handleImageUpload = async (questionIndex: number, file: File) => {
    const questionId = questions[questionIndex].id
    setUploadingImage(questionId)
    setError("")

    if (file.size > 5 * 1024 * 1024) {
      setError("Размер файла не должен превышать 5МБ")
      setUploadingImage(null)
      return
    }

    if (!file.type.startsWith("image/")) {
      setError("Можно загружать только изображения")
      setUploadingImage(null)
      return
    }

    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/upload-question-image", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Ошибка загрузки")
      }

      updateQuestion(questionIndex, { imageUrl: data.url })
    } catch (err: any) {
      setError(err.message || "Ошибка загрузки изображения")
    } finally {
      setUploadingImage(null)
    }
  }

  const handleRemoveImage = async (questionIndex: number) => {
    const imageUrl = questions[questionIndex].imageUrl
    if (!imageUrl) return

    try {
      await fetch("/api/delete-question-image", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: imageUrl }),
      })

      updateQuestion(questionIndex, { imageUrl: undefined })
    } catch (err) {
      console.error("Error deleting image:", err)
    }
  }

  if (checkingLimit) {
    return (
      <div className="min-h-screen bg-[#0a0e27] relative flex items-center justify-center">
        <div
          className="fixed inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/background-quiz.png')",
          }}
        />
        <p className="text-white text-xl relative z-10">Загрузка...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0e27] relative py-8">
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/background-quiz.png')",
        }}
      />
      <div className="relative z-10">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 relative">
              <Image src="/quiz-logo.png" alt="Quiz Logo" fill className="object-contain" />
            </div>
            <h1 className="text-2xl font-bold text-white">Создание квиза</h1>
          </div>

          <Button
            onClick={() => router.push("/teacher/dashboard")}
            variant="outline"
            className="mb-6 bg-white/20 border-white/30 text-white hover:bg-white/30"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Назад
          </Button>

          <Card className="p-6 bg-white/95 backdrop-blur-md mb-6 border-white/20">
            <div className="space-y-4">
              <div>
                <Label htmlFor="quizName" className="text-lg">
                  Название квиза *
                </Label>
                <Input
                  id="quizName"
                  value={quizName}
                  onChange={(e) => setQuizName(e.target.value)}
                  placeholder="Введите название квиза"
                  className="mt-2 h-12 text-base"
                />
              </div>

              {error && <p className="text-destructive text-sm font-medium">{error}</p>}

              <div className="flex gap-3">
                <Button
                  onClick={handleSave}
                  size="lg"
                  className="flex-1 bg-gray-400 hover:bg-gray-500 h-12"
                  style={{
                    boxShadow: "0 5px 0 #999999, 0 5px 15px rgba(0, 0, 0, 0.2)",
                  }}
                  disabled={saving}
                >
                  {saving ? "Сохранение..." : "Сохранить квиз"}
                </Button>
              </div>
            </div>
          </Card>

          <div className="space-y-6">
            {questions.map((question, qIndex) => (
              <Card key={question.id} className="p-6 bg-white/95 backdrop-blur-md border-white/20">
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-lg font-bold">Вопрос {qIndex + 1}</h3>
                  {questions.length > 1 && (
                    <Button
                      onClick={() => removeQuestion(qIndex)}
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Текст вопроса</Label>
                    <Input
                      value={question.question}
                      onChange={(e) => updateQuestion(qIndex, { question: e.target.value })}
                      placeholder="Введите вопрос"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label>Изображение (необязательно, макс. 5МБ)</Label>
                    {question.imageUrl ? (
                      <div className="mt-2 relative">
                        <div className="relative w-full h-48 rounded-lg overflow-hidden">
                          <Image
                            src={question.imageUrl || "/placeholder.svg"}
                            alt="Question image"
                            fill
                            className="object-cover"
                          />
                        </div>
                        <Button
                          onClick={() => handleRemoveImage(qIndex)}
                          variant="destructive"
                          size="sm"
                          className="mt-2"
                        >
                          <X className="h-4 w-4 mr-2" />
                          Удалить изображение
                        </Button>
                      </div>
                    ) : (
                      <div className="mt-2">
                        <input
                          type="file"
                          accept="image/*"
                          id={`image-upload-${qIndex}`}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleImageUpload(qIndex, file)
                          }}
                          disabled={uploadingImage === question.id}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full bg-transparent"
                          onClick={() => {
                            document.getElementById(`image-upload-${qIndex}`)?.click()
                          }}
                          disabled={uploadingImage === question.id}
                        >
                          <ImagePlus className="h-4 w-4 mr-2" />
                          {uploadingImage === question.id ? "Загрузка..." : "Загрузить изображение"}
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {question.answers.map((answer, aIndex) => (
                      <div key={aIndex}>
                        <Label className="text-sm">
                          Ответ {aIndex + 1}
                          {question.correctAnswer === aIndex && (
                            <span className="text-green-600 ml-2">(Правильный)</span>
                          )}
                        </Label>
                        <Input
                          value={answer}
                          onChange={(e) => updateAnswer(qIndex, aIndex, e.target.value)}
                          placeholder={`Вариант ${aIndex + 1}`}
                          className="mt-1"
                        />
                        <Button
                          onClick={() => updateQuestion(qIndex, { correctAnswer: aIndex })}
                          variant={question.correctAnswer === aIndex ? "default" : "outline"}
                          size="sm"
                          className="mt-2 w-full"
                        >
                          {question.correctAnswer === aIndex ? "Правильный ответ" : "Отметить как правильный"}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-6 bg-white/95 backdrop-blur-md mt-6 border-white/20">
            <Button
              onClick={addQuestion}
              className="w-full bg-gray-400 hover:bg-gray-500"
              style={{
                boxShadow: "0 5px 0 #999999, 0 5px 15px rgba(0, 0, 0, 0.2)",
              }}
              size="lg"
              disabled={questions.length >= 50}
            >
              <Plus className="mr-2 h-5 w-5" />
              Добавить вопрос ({questions.length}/50)
            </Button>
          </Card>
        </div>
      </div>
    </div>
  )
}
