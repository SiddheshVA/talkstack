import { useSyncExternalStore } from 'react'

/** Accent the speech recogniser listens for. Indian English by default; US English as the alternative. */
export type SpeechLang = 'en-IN' | 'en-US'

export const SPEECH_LANGS: { value: SpeechLang; label: string }[] = [
  { value: 'en-IN', label: 'English (India)' },
  { value: 'en-US', label: 'English (US)' },
]

const LANG_KEY = 'talkstack.speechLang'
const MIC_EXPLAINED_KEY = 'talkstack.micExplained'

const listeners = new Set<() => void>()

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage blocked: the choice lasts until reload
    memory.set(key, value)
  }
  listeners.forEach((listener) => listener())
}

// Fallback when localStorage is unavailable (private mode)
const memory = new Map<string, string>()

export function getSpeechLang(): SpeechLang {
  const stored = read(LANG_KEY) ?? memory.get(LANG_KEY)
  return stored === 'en-US' ? 'en-US' : 'en-IN'
}

export function setSpeechLang(lang: SpeechLang) {
  write(LANG_KEY, lang)
}

/** Whether the "why we need your microphone" note was already shown (once per browser). */
export function wasMicExplained() {
  return (read(MIC_EXPLAINED_KEY) ?? memory.get(MIC_EXPLAINED_KEY)) === '1'
}

export function markMicExplained() {
  write(MIC_EXPLAINED_KEY, '1')
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSpeechLang() {
  return useSyncExternalStore(subscribe, getSpeechLang, () => 'en-IN' as SpeechLang)
}

/** How the user prefers to answer; remembered so every question opens the same way. */
export type InputMode = 'voice' | 'type'
const INPUT_MODE_KEY = 'talkstack.inputMode'

export function getInputMode(): InputMode {
  return (read(INPUT_MODE_KEY) ?? memory.get(INPUT_MODE_KEY)) === 'type' ? 'type' : 'voice'
}

export function setInputMode(mode: InputMode) {
  write(INPUT_MODE_KEY, mode)
}

export function useInputMode() {
  return useSyncExternalStore(subscribe, getInputMode, () => 'voice' as InputMode)
}

/** Whether the coach reads questions aloud (on by default). */
const READ_ALOUD_KEY = 'talkstack.readAloud'

export function getReadAloud() {
  return (read(READ_ALOUD_KEY) ?? memory.get(READ_ALOUD_KEY)) !== '0'
}

export function setReadAloud(on: boolean) {
  write(READ_ALOUD_KEY, on ? '1' : '0')
}

export function useReadAloud() {
  return useSyncExternalStore(subscribe, getReadAloud, () => true)
}

/** Send a spoken message as soon as the recording stops (on by default); off = review and edit first. */
const AUTO_SEND_KEY = 'talkstack.autoSend'

export function getAutoSend() {
  return (read(AUTO_SEND_KEY) ?? memory.get(AUTO_SEND_KEY)) !== '0'
}

export function setAutoSend(on: boolean) {
  write(AUTO_SEND_KEY, on ? '1' : '0')
}

export function useAutoSend() {
  return useSyncExternalStore(subscribe, getAutoSend, () => true)
}
