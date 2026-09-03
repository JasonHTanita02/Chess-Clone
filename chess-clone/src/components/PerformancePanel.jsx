import React from 'react'
import './PerformancePanel.css'
import { MATE, isMateScore } from '../ai/minimax.js'

export function PerformancePanel({ stats }) {
  const {
    depth = 0,
    positionsEvaluated = 0,
    checkmatesFound = 0,
    transpositions = 0, // Placeholder until TT is implemented
    bestMove = 'N/A',
    evalScore = 0,
    timeMs = 0,
    nps = 0
  } = stats || {}

  // Format chess coordinates to standard algebraic notation (e.g., g8-f6)
  const formatMove = (move) => {
    if (!move || !move.from || !move.to) return 'N/A'
    const cols = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const fromStr = `${cols[move.from.col]}${8 - move.from.row}`
    const toStr = `${cols[move.to.col]}${8 - move.to.row}`
    return `${fromStr}-${toStr}`
  }

  // Format evaluation score into standard pawn units (+1.5, -0.8, etc.)
  const formatEval = (score) => {
    if (isMateScore(score)) {
      // Score is MATE - plyFromRoot, so plies-to-mate recovers the distance.
      // Two plies per full move; a mate on the side to move's own ply rounds up.
      const pliesToMate = MATE - Math.abs(score)
      const movesToMate = Math.ceil(pliesToMate / 2)
      return `Mate in ${movesToMate}`
    }
    const val = (score / 100).toFixed(2)
    return val > 0 ? `+${val}` : `${val}`
  }

  return (
    <div className="performance-panel">
      <div className="metric-row depth">
        <span className="metric-label">Depth searched:</span>
        <span className="metric-value">{depth}</span>
      </div>

      <div className="metric-row positions">
        <span className="metric-label">Positions evaluated:</span>
        <span className="metric-value">{positionsEvaluated.toLocaleString()}</span>
      </div>

      <div className="metric-row checkmates">
        <span className="metric-label">Checkmates found:</span>
        <span className="metric-value">{checkmatesFound}</span>
      </div>

      <div className="metric-row transpositions">
        <span className="metric-label">Transpositions:</span>
        <span className="metric-value">{transpositions.toLocaleString()}</span>
      </div>

      <div className="metric-row move">
        <span className="metric-label">Move:</span>
        <span className="metric-value">{formatMove(bestMove)}</span>
      </div>

      <div className="metric-row eval">
        <span className="metric-label">Eval:</span>
        <span className="metric-value">{formatEval(evalScore)}</span>
      </div>

      <div className="metric-row time">
        <span className="metric-label">Speed:</span>
        <span className="metric-value">{nps.toLocaleString()} NPS ({timeMs}ms)</span>
      </div>
    </div>
  )
}