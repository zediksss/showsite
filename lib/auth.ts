// Simple authentication with hardcoded credentials
export const TEACHER_CREDENTIALS = [
  { username: "teacher1", password: "pass123" },
  { username: "zharovairina", password: "lyceumquizteacher1" },
]

export function validateTeacher(username: string, password: string): boolean {
  return TEACHER_CREDENTIALS.some((cred) => cred.username === username && cred.password === password)
}

export function setUserSession(username: string, role: "teacher" | "student") {
  if (typeof window !== "undefined") {
    sessionStorage.setItem("username", username)
    sessionStorage.setItem("role", role)
  }
}

export function getUserSession() {
  if (typeof window !== "undefined") {
    return {
      username: sessionStorage.getItem("username"),
      role: sessionStorage.getItem("role") as "teacher" | "student" | null,
    }
  }
  return { username: null, role: null }
}

export function clearUserSession() {
  if (typeof window !== "undefined") {
    sessionStorage.clear()
  }
}
