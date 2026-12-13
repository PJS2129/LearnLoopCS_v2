/**
 * LearnLoopCS 공통 날짜/시각 파싱 및 포맷 유틸 (Asia/Seoul 기준)
 * - 채점 서버(Apps Script), Firestore Timestamp, 로컬 영수증의 시각 표기를 단일 형식으로 통일한다.
 */

const KST_TIMEZONE = 'Asia/Seoul'

const KST_PARTS_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function pad2(num: number): string {
  return String(num).padStart(2, '0')
}

function toKstIso(
  year: number,
  month: number,
  day: number,
  hour24: number,
  minute: number,
  second: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour24)}:${pad2(minute)}:${pad2(second)}+09:00`
}

interface KstDateParts {
  year: string
  month: string
  monthNum: number
  day: string
  dayNum: number
  weekday: string
  period: '오전' | '오후'
  hour12: number
  minute: string
  second: string
}

function getKstDateParts(date: Date): KstDateParts {
  const parts = KST_PARTS_FORMATTER.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''

  const year = get('year')
  const month = get('month')
  const day = get('day')
  const weekday = get('weekday')
  const hour24 = Number(get('hour')) % 24
  const minute = get('minute')
  const second = get('second')

  const period: '오전' | '오후' = hour24 >= 12 ? '오후' : '오전'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12

  return {
    year,
    month,
    monthNum: Number(month),
    day,
    dayNum: Number(day),
    weekday,
    period,
    hour12,
    minute,
    second,
  }
}

/**
 * Firestore Timestamp, Date, number(ms), ISO 문자열,
 * Apps Script 문자열('yyyy.MM.dd HH:mm:ss'), 한국어 오전/오후 문자열을 Date로 변환
 */
export function parseDateValue(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }

  if (typeof value === 'number') {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }

  if (typeof value === 'object') {
    const maybeTs = value as {
      toDate?: () => Date
      seconds?: number
      nanoseconds?: number
    }
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate()
      return Number.isNaN(d.getTime()) ? null : d
    }
    if (typeof maybeTs.seconds === 'number') {
      const ms = maybeTs.seconds * 1000 + Math.floor((maybeTs.nanoseconds || 0) / 1e6)
      const d = new Date(ms)
      return Number.isNaN(d.getTime()) ? null : d
    }
    return null
  }

  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null

  // 1) Apps Script KST 형식: '2026.12.13 14:38:56'
  const gasMatch = trimmed.match(
    /^(\d{4})\.(\d{1,2})\.(\d{1,2})\s+(\d{1,2}):(\d{2}):(\d{2})$/,
  )
  if (gasMatch) {
    const [, y, m, d, hh, mm, ss] = gasMatch
    const parsed = new Date(
      toKstIso(Number(y), Number(m), Number(d), Number(hh), Number(mm), Number(ss)),
    )
    if (!Number.isNaN(parsed.getTime())) return parsed
  }

  // 2) 한국어 오전/오후 형식: '2026.12.13(일) 오후 2:38:56' 또는 '2026. 12. 13. 오후 02:38:58'
  const koMatch = trimmed.match(
    /^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?(?:\([일월화수목금토]\))?\s+(오전|오후)\s+(\d{1,2}):(\d{2}):(\d{2})$/,
  )
  if (koMatch) {
    const [, y, m, d, period, hStr, mm, ss] = koMatch
    let hour24 = Number(hStr) % 12
    if (period === '오후') hour24 += 12
    const parsed = new Date(
      toKstIso(Number(y), Number(m), Number(d), hour24, Number(mm), Number(ss)),
    )
    if (!Number.isNaN(parsed.getTime())) return parsed
  }

  // 3) ISO 8601 등 표준 형식
  const fallback = new Date(trimmed)
  return Number.isNaN(fallback.getTime()) ? null : fallback
}

/**
 * 공식 제출 시각 포맷: '2026.12.13(일) 오후 2:38:56'
 */
export function formatOfficialDateTime(value: unknown): string {
  const date = parseDateValue(value)
  if (!date) {
    return typeof value === 'string' ? value : ''
  }

  const p = getKstDateParts(date)
  return `${p.year}.${p.month}.${p.day}(${p.weekday}) ${p.period} ${p.hour12}:${p.minute}:${p.second}`
}

/**
 * 마감 시각 안내용 날짜+시각 포맷: '12월 13일(일) 오후 3시 20분'
 */
export function formatKoreanDeadline(value: unknown): string {
  const date = parseDateValue(value)
  if (!date) return ''

  const p = getKstDateParts(date)
  return `${p.monthNum}월 ${p.dayNum}일(${p.weekday}) ${p.period} ${p.hour12}시 ${p.minute}분`
}

/**
 * 마감 시각 안내용 시각 포맷: '오후 3시 20분'
 */
export function formatKoreanTimeOnly(value: unknown): string {
  const date = parseDateValue(value)
  if (!date) return ''

  const p = getKstDateParts(date)
  return `${p.period} ${p.hour12}시 ${p.minute}분`
}
