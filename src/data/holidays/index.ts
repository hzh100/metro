import holiday2026 from './2026.json'
import holiday2027 from './2027.json'
import type { HolidayRecord } from '../../types'

const holidayYears = [holiday2026, holiday2027]
export const holidayRecords = holidayYears.flatMap(({ records }) => records) as HolidayRecord[]
export const holidayInfo = holidayYears.map(({ year, source, url, lastUpdated }) => ({ year, source, url, lastUpdated }))
