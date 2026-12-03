import { beforeEach, describe, expect, it } from 'vitest'
import { clearSettings, loadSettings, saveSettings } from './storage'
import type { AppSettings } from '../types'

const settings: AppSettings = { singleFareCents: 700, dailyTrips: 2, startDate: '2026-01-01', calculationDays: 30, commuteWeekdays: [1, 2, 3, 4, 5], paymentChannel: 'alipay', overrides: {}, target: 'cost' }

describe('versioned local settings', () => {
  beforeEach(() => localStorage.clear())
  it('saves and restores versioned settings', () => { expect(saveSettings(settings)).toBe(true); expect(loadSettings()).toEqual(settings) })
  it('clears the saved settings', () => { saveSettings(settings); clearSettings(); expect(loadSettings()).toBeNull() })
  it('ignores an unsupported data version', () => { localStorage.setItem('metro-saving-assistant:v1', JSON.stringify({ version: 2, settings })); expect(loadSettings()).toBeNull() })
})
