"use client"

import { useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { createBrowserClient } from "@supabase/ssr"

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

export default function StudentResultsPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.quizId as string

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  useEffect(() => {
    localStorage.removeItem(`student_nickname_${sessionId}`)
    router.push("/student/join")
  }, [sessionId, router])

  return null
}
