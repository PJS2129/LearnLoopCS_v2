import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import { formatOfficialDateTime, parseDateValue } from '../../lib/dateFormat'
import { db } from '../../lib/firebase'
import type { StudentProfile } from '../../lib/types'
import type { ExamInfo, ExamSession, StudentExamQuestion } from './types'

export type ExamEntryErrorType =
  | 'code_mismatch'
  | 'exam_closed'
  | 'exam_not_open'
  | 'student_not_registered'
  | 'auth_expired'
  | 'network'
  | 'unknown'

export interface ExamEntryErrorInfo {
  type: ExamEntryErrorType
  message: string
  showBackToCode?: boolean
}

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code?: unknown }).code || '')
  }
  return ''
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err)
  const msg = err instanceof Error ? err.message : String(err)
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  )
}

function isUnauthenticatedError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err)
  const msg = err instanceof Error ? err.message : String(err)
  return code === 'unauthenticated' || msg.includes('unauthenticated')
}

function isNetworkError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err)
  const msg = err instanceof Error ? err.message : String(err)
  return (
    code === 'unavailable' ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('Failed to fetch')
  )
}

async function diagnosePermissionFailure(
  examId: string,
  uid: string,
  context: 'code_entry' | 'start_exam',
): Promise<ExamEntryErrorInfo> {
  try {
    const latestInfo = await fetchExamInfo(examId)
    if (latestInfo?.status === 'closed') {
      return {
        type: 'exam_closed',
        message: '시험이 종료되어 입장할 수 없습니다.',
        showBackToCode: false,
      }
    }
    if (latestInfo && latestInfo.status !== 'open') {
      return {
        type: 'exam_not_open',
        message: '현재 시험이 열려 있지 않아 입장할 수 없습니다. 교수자의 안내를 확인해 주세요.',
        showBackToCode: false,
      }
    }
    if (db) {
      const studentSnap = await getDoc(doc(db, 'students', uid))
      if (!studentSnap.exists()) {
        return {
          type: 'student_not_registered',
          message: '학생 등록 정보가 확인되지 않아 입장할 수 없습니다. 새로고침 후 다시 로그인해 주세요.',
          showBackToCode: false,
        }
      }
    }
  } catch {
    // 진단 조회 실패 시 기본 코드 불일치 안내로 폴백
  }

  return {
    type: 'code_mismatch',
    message:
      context === 'code_entry'
        ? '시험 코드가 일치하지 않습니다. 교수자가 안내한 코드를 다시 확인해 주세요.'
        : '시험 코드가 올바르지 않아 입장할 수 없습니다. 코드를 다시 입력해 주세요.',
    showBackToCode: context === 'start_exam',
  }
}

/**
 * [UX #1] 코드 입력 단계에서 서버(Firestore 보안 규칙)로 시험 코드 일치 여부를 사전 확인
 */
export async function verifyExamAccessCode(
  examId: string,
  uid: string,
  rawCode: string,
): Promise<{ ok: true } | { ok: false; error: ExamEntryErrorInfo }> {
  if (!db) {
    return {
      ok: false,
      error: {
        type: 'unknown',
        message: '시험 서버에 연결할 수 없습니다. 페이지를 새로고침해 주세요.',
      },
    }
  }

  const normalized = rawCode.trim().toUpperCase()
  if (!normalized || normalized.includes('/')) {
    return {
      ok: false,
      error: {
        type: 'code_mismatch',
        message: '시험 코드가 일치하지 않습니다. 교수자가 안내한 코드를 다시 확인해 주세요.',
      },
    }
  }

  try {
    await getDoc(doc(db, 'exams', examId, 'codeChecks', normalized))
    return { ok: true }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      const diagnosed = await diagnosePermissionFailure(examId, uid, 'code_entry')
      return { ok: false, error: diagnosed }
    }
    if (isUnauthenticatedError(err)) {
      return {
        ok: false,
        error: {
          type: 'auth_expired',
          message: '로그인 인증이 만료되었습니다. 페이지를 새로고침한 뒤 다시 로그인해 주세요.',
        },
      }
    }
    if (isNetworkError(err)) {
      return {
        ok: false,
        error: {
          type: 'network',
          message: '네트워크 연결이 불안정하여 시험 코드를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.',
        },
      }
    }
    return {
      ok: false,
      error: {
        type: 'unknown',
        message: '시험 코드를 확인하는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      },
    }
  }
}

/**
 * [UX #2] 시험 시작(세션 생성) 오류를 원인별 한국어 안내로 변환
 */
export async function classifyExamStartError(
  err: unknown,
  examId: string,
  uid: string,
): Promise<ExamEntryErrorInfo> {
  if (isPermissionDeniedError(err)) {
    return diagnosePermissionFailure(examId, uid, 'start_exam')
  }
  if (isUnauthenticatedError(err)) {
    return {
      type: 'auth_expired',
      message: '로그인 인증이 만료되었습니다. 페이지를 새로고침한 뒤 다시 로그인해 주세요.',
      showBackToCode: false,
    }
  }
  if (isNetworkError(err)) {
    return {
      type: 'network',
      message: '네트워크 연결이 불안정하여 입장할 수 없습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
      showBackToCode: false,
    }
  }
  return {
    type: 'unknown',
    message: '시험 입장에 실패했습니다. 잠시 후 다시 시도하거나 교수자에게 문의해 주세요.',
    showBackToCode: true,
  }
}

export async function fetchExamInfo(examId: string): Promise<ExamInfo | null> {
  if (!db) throw new Error('Firestore가 초기화되지 않았습니다.')
  const examRef = doc(db, 'exams', examId)
  const snap = await getDoc(examRef)
  if (!snap.exists()) return null
  return snap.data() as ExamInfo
}

/**
 * Apps Script Web App에서 서버 공인 시각 조회 (GET 요청)
 * 3초 타임아웃, 실패 시 null 반환 (로컬 fallback용)
 */
export async function fetchServerTime(): Promise<Date | null> {
  const gasUrl = import.meta.env.VITE_GAS_URL as string | undefined
  if (!gasUrl) return null

  try {
    const controller = new AbortController()
    const timerId = setTimeout(() => controller.abort(), 3000)

    const res = await fetch(gasUrl, {
      method: 'GET',
      signal: controller.signal,
    })
    clearTimeout(timerId)

    if (!res.ok) return null
    const data = await res.json()
    if (data && data.timestamp) {
      const d = new Date(data.timestamp)
      if (!isNaN(d.getTime())) return d
    }
    return null
  } catch (err) {
    console.warn('서버 시각 조회 실패 (로컬 시각 fallback):', err)
    return null
  }
}

export async function fetchExamSession(
  examId: string,
  uid: string,
  examInfo?: ExamInfo | null,
): Promise<ExamSession | null> {
  if (!db) throw new Error('Firestore가 초기화되지 않았습니다.')
  const sessionRef = doc(db, 'exams', examId, 'sessions', uid)
  const snap = await getDoc(sessionRef)
  if (!snap.exists()) return null
  const data = snap.data() as ExamSession

  // [4-3단계 A안] 세션 문서에 individualEndAt이 없으면 enteredAt + duration, closeAt으로 계산하여 주입
  if (!data.individualEndAt && data.enteredAt && examInfo) {
    let enteredTime = 0
    if (typeof (data.enteredAt as { toDate?: () => Date }).toDate === 'function') {
      enteredTime = (data.enteredAt as { toDate: () => Date }).toDate().getTime()
    } else if (data.enteredAt instanceof Date) {
      enteredTime = data.enteredAt.getTime()
    } else if (typeof data.enteredAt === 'string' || typeof data.enteredAt === 'number') {
      enteredTime = new Date(data.enteredAt).getTime()
    }

    if (enteredTime > 0) {
      const durationMs = (examInfo.durationMinutes || 50) * 60 * 1000
      let limitDate = new Date(enteredTime + durationMs)
      const closeAtSnap = examInfo.closeAt as { toDate?: () => Date } | undefined
      if (closeAtSnap?.toDate) {
        const closeAtDate = closeAtSnap.toDate()
        if (closeAtDate.getTime() < limitDate.getTime()) {
          limitDate = closeAtDate
        }
      }
      data.individualEndAt = limitDate
    }
  }

  return data
}

export interface CreateSessionParams {
  examId: string
  uid: string
  profile: StudentProfile
  enteredCode: string
  examInfo: ExamInfo
}

export async function createExamSession(
  params: CreateSessionParams,
): Promise<ExamSession> {
  if (!db) throw new Error('Firestore가 초기화되지 않았습니다.')

  const { examId, uid, profile, enteredCode, examInfo } = params
  const sessionRef = doc(db, 'exams', examId, 'sessions', uid)

  // [4-3단계 A안] Firestore 세션 문서에는 enteredAt만 serverTimestamp()로 저장 (individualEndAt 제외)
  const sessionData = {
    uid,
    studentId: profile.studentId,
    name: profile.name,
    section: profile.section,
    enteredCode: enteredCode.trim().toUpperCase(),
    enteredAt: serverTimestamp(),
  }

  await setDoc(sessionRef, sessionData)

  // UI 반환 객체에는 min(입장 시각 + 제한시간, closeAt)을 계산해 부여
  const durationMs = (examInfo.durationMinutes || 50) * 60 * 1000
  const now = new Date()
  let limitDate = new Date(now.getTime() + durationMs)

  const closeAtSnap = examInfo.closeAt as { toDate?: () => Date } | undefined
  if (closeAtSnap?.toDate) {
    const closeAtDate = closeAtSnap.toDate()
    if (closeAtDate.getTime() > now.getTime() && closeAtDate.getTime() < limitDate.getTime()) {
      limitDate = closeAtDate
    }
  }

  return {
    ...sessionData,
    enteredAt: now,
    individualEndAt: limitDate,
  }
}

export async function fetchExamQuestions(
  examId: string,
): Promise<StudentExamQuestion[]> {
  if (!db) throw new Error('Firestore가 초기화되지 않았습니다.')

  const qCol = collection(db, 'exams', examId, 'questions')
  const qQuery = query(qCol, orderBy('no', 'asc'))
  const snap = await getDocs(qQuery)

  return snap.docs.map((d) => d.data() as StudentExamQuestion)
}

/**
 * [4-2단계] Firestore에서 학생의 시험 접수 완료 문서 조회
 */
export async function fetchExamSubmission(
  examId: string,
  uid: string,
): Promise<{ receiptId: string; submittedAt: string } | null> {
  if (!db) return null
  try {
    const subRef = doc(db, 'exams', examId, 'submissions', uid)
    const snap = await getDoc(subRef)
    if (!snap.exists()) return null
    const data = snap.data()
    return {
      receiptId: data.receiptId || `REC-${examId}`,
      submittedAt: formatOfficialDateTime(data.submittedAt),
    }
  } catch {
    return null
  }
}

/**
 * [4-2단계 + UX #11] Firestore에 학생 답안 접수 문서 기록
 * - 채점 서버가 확정한 제출 시각(submittedAt)을 공식 시각으로 저장하고,
 *   Firestore 기록 시각은 recordedAt 필드에 별도 저장한다.
 */
export async function recordExamSubmission(params: {
  examId: string
  uid: string
  receiptId: string
  submitType: 'manual' | 'auto' | 'delayed'
  submittedAt?: string
}): Promise<void> {
  if (!db) return
  const { examId, uid, receiptId, submitType, submittedAt } = params
  const subRef = doc(db, 'exams', examId, 'submissions', uid)

  // 이미 채점 서버 측에서 접수 문서를 생성한 경우 중복 쓰기(update 거부) 방지
  try {
    const existing = await getDoc(subRef)
    if (existing.exists()) return
  } catch {
    // 조회 실패 시 아래 create 시도
  }

  const parsedSubmittedAt = parseDateValue(submittedAt)

  await setDoc(subRef, {
    uid,
    receiptId,
    submittedAt: parsedSubmittedAt ? Timestamp.fromDate(parsedSubmittedAt) : serverTimestamp(),
    recordedAt: serverTimestamp(),
    submitType,
  })
}

/**
 * [4-2단계] Apps Script 채점 서버로 답안 전송 및 자동 재전송
 */
export async function submitExamToGas(params: {
  examId: string
  idToken: string
  answers: Record<number, number>
  submitType: 'manual' | 'auto'
}): Promise<{ receiptId: string; submittedAt: string }> {
  const gasUrl = import.meta.env.VITE_GAS_URL
  if (!gasUrl) {
    throw new Error(
      '채점 서버 주소(VITE_GAS_URL)가 설정되지 않았습니다. 관리자에게 문의하세요.',
    )
  }

  const payload = {
    action: 'submitExam',
    idToken: params.idToken,
    examId: params.examId,
    answers: params.answers,
    submitType: params.submitType,
  }

  const maxAttempts = 3
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        throw new Error(`서버 응답 오류 (HTTP ${res.status})`)
      }

      const json = await res.json()
      if (!json.success) {
        throw new Error(json.error || '답안 접수에 실패했습니다.')
      }

      return {
        receiptId: json.receiptId,
        submittedAt: json.submittedAt,
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      // 토큰 만료 또는 세션 없음 등 재시도해도 불가능한 오류는 즉시 중단
      if (
        lastError.message.includes('만료') ||
        lastError.message.includes('존재하지 않습니다')
      ) {
        throw lastError
      }
      // 재시도 전 지연 (1회차: 1.2초, 2회차: 2.5초)
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1200))
      }
    }
  }

  throw lastError || new Error('네트워크 연결 불안정으로 답안 전송에 실패했습니다.')
}

