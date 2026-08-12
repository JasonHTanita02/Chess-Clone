import { boardEvaluate } from '../engine/pst.js'
import { findLegalMoves} from '../engine/legalMoves.js'
import { findKing, isKingInCheck, getPinnedSquares } from '../engine/check.js'
import {makeMoveInPlace, unmakeMove} from '../engine/moveMutation.js'

function getAllMoves(board, color, enPassantTarget){
    const kingPos = findKing(board, color)
    const kingInCheck = isKingInCheck(board, color, kingPos)
    const pinnedSquares = getPinnedSquares(board, color, kingPos.row, kingPos.col)
    const precomputed = {kingPos, kingInCheck, pinnedSquares}

    const allMoves = []

    for (let r = 0; r < 8; r++){
        for (let c = 0; c < 8; c++){
            const piece = board[r][c]
            if (piece && piece.color === color){
                const moves = findLegalMoves(board, color, r, c, enPassantTarget, precomputed)
                for (const move of moves){
                    allMoves.push({
                        from: {row: r, col: c},
                        to: {row: move.row, col: move.col},
                        isEnPassant: move.isEnPassant || false
                    })
                }
            }
        }
    }
    return allMoves
}



function nextEnPassantTarget(board, move){
    const piece = board[move.from.row][move.from.col]
    if (piece.piece === 'pawn' && Math.abs(move.to.row - move.from.row) === 2){
        return {
            row: (move.from.row + move.to.row) / 2,
            col: move.to.col
        }
    }
    return null
}

export function minimaxWithStats(board, depth, maximizingPlayer, enPassantTarget = null) {
  const stats = {
    depth,
    positionsEvaluated: 0,
    checkmatesFound: 0,
    transpositions: 0,
    bestMove: null,
    evalScore: 0,
    timeMs: 0,
    nps: 0
  }

  const startTime = performance.now()

  // Internal recursive search
  function search(board, currentDepth, isMax, target, alpha = -Infinity, beta = Infinity) {
    stats.positionsEvaluated++ // Count leaf and node visits

    if (currentDepth === 0) {
      return { score: boardEvaluate(board), move: null }
    }

    const currentTurn = isMax ? 'White' : 'Black'
    const legalMoves = getAllMoves(board, currentTurn, target)

    // Checkmate / Stalemate Terminal check
    if (legalMoves.length === 0) {
      const kingPos = findKing(board, currentTurn)
      const inCheck = isKingInCheck(board, currentTurn, kingPos)
      if (inCheck) {
        stats.checkmatesFound++
        const score = isMax ? -99999 - currentDepth : 99999 + currentDepth
        return { score, move: null }
      }
      return { score: 0, move: null }
    }

    let bestMove = null

    if (isMax) {
      let maxEval = -Infinity
      for (const move of legalMoves) {
        const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col)
        const result = search(board, currentDepth - 1, false, move.isEnPassant, alpha, beta)
        unmakeMove(board, undo)

        if (result.score > maxEval) {
          maxEval = result.score
          bestMove = move
        }
        alpha = Math.max(alpha, result.score)
        if (beta <= alpha) break
      }
      return { score: maxEval, move: bestMove }
    } else {
      let minEval = Infinity
      for (const move of legalMoves) {
        const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col)
        const result = search(board, currentDepth - 1, true, move.isEnPassant, alpha, beta)
        unmakeMove(board, undo)

        if (result.score < minEval) {
          minEval = result.score
          bestMove = move
        }
        beta = Math.min(beta, result.score)
        if (beta <= alpha) break
      }
      return { score: minEval, move: bestMove }
    }
  }

  const result = search(board, depth, maximizingPlayer, enPassantTarget) // eval and best move

  const endTime = performance.now()
  stats.timeMs = Math.round(endTime - startTime)
  stats.nps = stats.timeMs > 0 ? Math.round((stats.positionsEvaluated / stats.timeMs) * 1000) : 0
  stats.bestMove = result.move
  stats.evalScore = result.score

  return { result, stats }
}

