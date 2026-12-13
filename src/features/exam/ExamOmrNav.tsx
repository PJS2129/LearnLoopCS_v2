import { useState } from 'react'
import { ShieldIcon } from '../../components/Icon'
import type { FlaggedMap, UserAnswers } from './types'

interface Props {
  totalQuestions: number
  answers: UserAnswers
  flags: FlaggedMap
  onScrollToQuestion: (qNo: number) => void
  cameraSlot?: React.ReactNode
  onClickSubmit?: () => void
  isSubmitDisabled?: boolean
}

export default function ExamOmrNav({
  totalQuestions,
  answers,
  flags,
  onScrollToQuestion,
  cameraSlot,
  onClickSubmit,
  isSubmitDisabled = false,
}: Props) {
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false)

  const answeredCount = Object.keys(answers).length
  const isAllAnswered = answeredCount >= totalQuestions && totalQuestions > 0

  const handleItemClick = (qNo: number) => {
    onScrollToQuestion(qNo)
    setIsMobileSheetOpen(false)
  }

  const handleSubmitClick = () => {
    setIsMobileSheetOpen(false)
    onClickSubmit?.()
  }

  const renderLegend = () => (
    <div className="omr-legend" aria-label="문항 마킹 상태 범례">
      <span className="legend-item">
        <span className="legend-dot dot-answered" />답변 완료
      </span>
      <span className="legend-item">
        <span className="legend-dot dot-empty" />미답변
      </span>
      <span className="legend-item">
        <span className="legend-dot dot-answered-flagged" />검토(답변)
      </span>
      <span className="legend-item">
        <span className="legend-dot dot-empty-flagged" />검토(미답변)
      </span>
    </div>
  )

  const renderGrid = () => {
    const items = []
    for (let i = 1; i <= totalQuestions; i++) {
      const isAnswered = answers[i] !== undefined
      const isFlagged = Boolean(flags[i])

      const cellClasses = [
        'omr-cell',
        isAnswered ? 'is-answered' : 'is-unanswered',
        isFlagged ? 'is-flagged' : '',
      ]
        .filter(Boolean)
        .join(' ')

      const statusText = `${isAnswered ? `답: ${answers[i]}번` : '미답변'}${
        isFlagged ? ', 검토 표시' : ''
      }`

      items.push(
        <button
          key={i}
          type="button"
          className={cellClasses}
          onClick={() => handleItemClick(i)}
          title={`${i}번 문항으로 이동 (${statusText})`}
          aria-label={`${i}번 문항, ${statusText}`}
        >
          {isFlagged && (
            <span className="omr-flag-corner" aria-hidden="true">
              🚩
            </span>
          )}
          <span className="omr-num mono">{i}</span>
          {isAnswered ? (
            <span className="omr-ans-val mono">{answers[i]}</span>
          ) : isFlagged ? (
            <span className="omr-unanswered-tag">미답</span>
          ) : null}
        </button>,
      )
    }
    return items
  }

  const renderSubmitSection = () => {
    if (!onClickSubmit) return null
    return (
      <div className="omr-submit-wrap">
        <button
          type="button"
          className={`omr-submit-btn ${isAllAnswered ? 'is-all-answered' : ''}`}
          onClick={handleSubmitClick}
          disabled={isSubmitDisabled}
        >
          <ShieldIcon size={16} />
          <span>시험지 최종 제출하기</span>
        </button>
        {isAllAnswered && (
          <span className="omr-submit-ready-note">모든 문항 답변 완료</span>
        )}
      </div>
    )
  }

  return (
    <>
      {/* 데스크톱 고정 OMR 패널 */}
      <aside className="exam-omr-desktop" aria-label="답안 마킹 현황">
        <div className="omr-header">
          <h3 className="omr-title">OMR 답안 현황</h3>
          <span className={`omr-progress-chip ${isAllAnswered ? 'is-complete' : ''}`}>
            {answeredCount} / {totalQuestions}
          </span>
        </div>

        {/* 6단계 응시 보조 웹캠 미리보기 슬롯 */}
        {cameraSlot && (
          <div className="omr-camera-slot">
            {cameraSlot}
          </div>
        )}

        {renderLegend()}

        <div className="omr-grid">{renderGrid()}</div>

        {renderSubmitSection()}
      </aside>

      {/* 모바일 하단 플로팅 버튼 */}
      <div className="exam-omr-mobile-bar">
        <button
          type="button"
          className={`exam-mobile-omr-btn ${isAllAnswered ? 'is-all-done' : ''}`}
          onClick={() => setIsMobileSheetOpen(true)}
        >
          <span>📋 답안 현황</span>
          <strong className="mono">
            {answeredCount} / {totalQuestions} 완료
          </strong>
        </button>
      </div>

      {/* 모바일 바텀 시트 */}
      {isMobileSheetOpen && (
        <div
          className="exam-omr-bottomsheet-backdrop"
          onClick={() => setIsMobileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="exam-omr-bottomsheet-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bottomsheet-header">
              <div className="bottomsheet-title-wrap">
                <span className="bottomsheet-handle" />
                <h3>OMR 답안 현황</h3>
                <span className="omr-progress-chip">
                  {answeredCount} / {totalQuestions}
                </span>
              </div>
              <button
                type="button"
                className="bottomsheet-close-btn"
                onClick={() => setIsMobileSheetOpen(false)}
              >
                닫기
              </button>
            </div>

            {renderLegend()}

            <div className="omr-grid is-mobile">{renderGrid()}</div>

            {renderSubmitSection()}
          </div>
        </div>
      )}
    </>
  )
}
