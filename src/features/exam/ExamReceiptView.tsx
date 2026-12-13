import { useEffect, useState } from 'react'
import { BarChartIcon, BookIcon, ClockIcon, ShieldIcon } from '../../components/Icon'
import { useAuth } from '../../lib/auth'
import { formatOfficialDateTime } from '../../lib/dateFormat'
import type { StudentProfile } from '../../lib/types'
import { fetchMyPublishedExams } from '../results/resultService'
import type { ExamInfo } from './types'

interface Props {
  examInfo: ExamInfo
  profile: StudentProfile
  submittedAt: string
  receiptId?: string
}

export default function ExamReceiptView({
  examInfo,
  profile,
  submittedAt,
  receiptId,
}: Props) {
  const { user } = useAuth()
  const [isGradePublished, setIsGradePublished] = useState(false)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchMyPublishedExams(user)
      .then((publishedExams) => {
        if (cancelled) return
        setIsGradePublished(
          publishedExams.some((item) => item.examId === examInfo.examId),
        )
      })
      .catch(() => {
        // 공개 여부 조회 실패 시 기본(미공개 안내) 유지
      })
    return () => {
      cancelled = true
    }
  }, [examInfo.examId, user])

  const formattedSubmittedAt = formatOfficialDateTime(submittedAt)

  const handleGoResults = () => {
    window.dispatchEvent(new CustomEvent('shell:navigate', { detail: 'results' }))
  }

  const handleGoHome = () => {
    // 1. 커스텀 이벤트 전달
    window.dispatchEvent(new CustomEvent('shell:navigate', { detail: 'home' }))
    // 2. DOM 첫 번째 탭 클릭 fallback
    const firstTab = document.querySelector('.shell-tab') as HTMLButtonElement | null
    if (firstTab) {
      firstTab.click()
    } else {
      sessionStorage.removeItem('learnloop_active_tab')
      window.location.reload()
    }
  }

  return (
    <div className="exam-receipt-container">
      <div className="exam-receipt-card">
        {/* 상단 Navy -> Blue -> Gold 그라데이션 라인 */}
        <div className="exam-receipt-gradient-line" />

        <div className="exam-receipt-body">
          {/* 큰 초록 체크 원 */}
          <div className="exam-receipt-check-circle" aria-hidden="true">
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>

          <h2 className="exam-receipt-title">시험 답안이 정상적으로 접수되었습니다</h2>
          <p className="exam-receipt-desc">
            답안지 제출이 완료되어 안전하게 저장되었습니다. 제출된 답안은 이후 수정할 수 없습니다.
          </p>

          {/* 접수 정보 표 */}
          <div className="exam-receipt-table-box">
            <table className="exam-receipt-table">
              <tbody>
                <tr>
                  <th scope="row">접수 번호</th>
                  <td className="mono"><strong>{receiptId || `REC-${examInfo.examId}`}</strong></td>
                </tr>
                <tr>
                  <th scope="row">응시 과목</th>
                  <td>컴퓨터공학개론</td>
                </tr>
                <tr>
                  <th scope="row">시험명</th>
                  <td><strong>{examInfo.examName}</strong></td>
                </tr>
                <tr>
                  <th scope="row">시험 일시</th>
                  <td>{examInfo.examDate || '2026.4.22.(수) 11:30'}</td>
                </tr>
                <tr>
                  <th scope="row">제출 학생</th>
                  <td>
                    {profile.name} <span className="mono">({profile.studentId} / {profile.section})</span>
                  </td>
                </tr>
                <tr>
                  <th scope="row">제출 시각</th>
                  <td className="mono">
                    <ClockIcon size={14} />
                    <span>{formattedSubmittedAt}</span>
                  </td>
                </tr>
                <tr>
                  <th scope="row">제출 상태</th>
                  <td>
                    <span className="exam-receipt-lock-badge">
                      <ShieldIcon size={14} />
                      <span>제출 완료 (수정 불가)</span>
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* [UX #9] 실제 성적 공개 상태에 맞춘 확인 위치 안내 박스 */}
          {isGradePublished ? (
            <div className="exam-receipt-notice-box is-published" role="status">
              <BarChartIcon size={18} />
              <div className="notice-text">
                <strong>성적이 공개되었습니다.</strong> 아래 <strong>[결과 보기]</strong> 버튼 또는 상단 <strong>[내 결과]</strong> 탭에서 본인의 채점 결과와 영역별 성취도를 확인할 수 있습니다.
              </div>
            </div>
          ) : (
            <div className="exam-receipt-notice-box">
              <ShieldIcon size={18} />
              <div className="notice-text">
                <strong>안내:</strong> 이 화면에서는 점수가 표시되지 않습니다. 성적이 공개되면 상단 <strong>[내 결과]</strong> 탭에서 확인하실 수 있습니다.
              </div>
            </div>
          )}

          {/* 하단 이동 버튼 */}
          <div className="exam-receipt-actions">
            <button
              type="button"
              className="exam-results-btn"
              onClick={handleGoResults}
            >
              <BarChartIcon size={18} />
              <span>{isGradePublished ? '결과 보기' : '[내 결과] 탭으로 이동'}</span>
            </button>
            <button
              type="button"
              className="exam-home-btn is-secondary"
              onClick={handleGoHome}
            >
              <BookIcon size={18} />
              <span>학습 홈으로 돌아가기</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
