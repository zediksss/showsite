// Generate 5-character game code with Russian letters and numbers
const RUSSIAN_LETTERS = "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ"
const NUMBERS = "0123456789"

export function generateGameCode(): string {
  let code = ""
  const chars = RUSSIAN_LETTERS + NUMBERS

  for (let i = 0; i < 5; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length)
    code += chars[randomIndex]
  }

  return code
}
