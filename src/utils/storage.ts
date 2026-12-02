import type { AppSettings } from '../types'
const STORAGE_KEY = 'metro-saving-assistant:v1'
export interface StoredSettings { version: 1; settings: AppSettings }
export function loadSettings(): AppSettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredSettings
    return parsed.version === 1 && parsed.settings ? parsed.settings : null
  } catch { return null }
}
export function saveSettings(settings: AppSettings): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, settings } satisfies StoredSettings)); return true } catch { return false }
}
export function clearSettings(): void { localStorage.removeItem(STORAGE_KEY) }
