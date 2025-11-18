"use client"

import { useEffect, useRef, useState } from "react"

export function useSound() {
  const [volume, setVolume] = useState(0.5)
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map())

  useEffect(() => {
    // Update volume for all audio elements
    audioRefs.current.forEach((audio) => {
      audio.volume = volume
    })
  }, [volume])

  const playSound = (soundPath: string, loop = false) => {
    try {
      let audio = audioRefs.current.get(soundPath)

      if (!audio) {
        audio = new Audio(soundPath)
        audio.volume = volume
        audioRefs.current.set(soundPath, audio)

        if (loop) {
          audio.addEventListener("timeupdate", function () {
            // When close to the end (0.3 seconds before), restart
            if (this.duration - this.currentTime < 0.3) {
              this.currentTime = 0
            }
          })
        }
      }

      audio.play().catch((error) => {
        console.error("[v0] Error playing sound:", error)
      })
    } catch (error) {
      console.error("[v0] Error creating audio:", error)
    }
  }

  const stopSound = (soundPath: string) => {
    const audio = audioRefs.current.get(soundPath)
    if (audio) {
      audio.pause()
      audio.currentTime = 0
    }
  }

  const stopAllSounds = () => {
    audioRefs.current.forEach((audio) => {
      audio.pause()
      audio.currentTime = 0
    })
  }

  return {
    volume,
    setVolume,
    playSound,
    stopSound,
    stopAllSounds,
  }
}
