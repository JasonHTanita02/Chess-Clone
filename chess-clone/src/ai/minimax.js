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



function moveOrder(board, move){
    const pieceValues = {
      queen: 900,
      pawn: 100,
      knight: 320,
      bishop: 330,
      rook: 500,
      king: 20000
    }
    

    let score = 0
    const attacker = board[move.from.row][move.from.col]
    const victim = board[move.to.row][move.to.col]


    function pawnAttacking(board, move, color) {
      const enemyColor = color === 'White' ? 'Black' : 'White'

      // White pawns attack "upward" (toward row 0), so an enemy White pawn
      // attacking (toRow, toCol) must sit at toRow + 1.
      // Black pawns attack "downward" (toward row 7), so an enemy Black pawn
      // attacking (toRow, toCol) must sit at toRow - 1.
      const enemyPawnRow = enemyColor === 'White' ? move.to.row + 1 : move.to.row - 1

      if (enemyPawnRow < 0 || enemyPawnRow > 7) return false

      const cols = [move.to.col - 1, move.to.col + 1]

      for (const c of cols) {
          if (c < 0 || c > 7) continue
          const square = board[enemyPawnRow][c]
          if (square && square.piece === 'pawn' && square.color === enemyColor) {
              return true
          }
      }
      return false
    }

    
    // MVV-LVA: capturing is scored by (victim value - attacker value/10)
    if (victim){
      score += 1000 + (pieceValues[victim] - pieceValues[attacker] / 10)
    }

    if (attacker.piece === 'pawn' && (move.to.row === 0 || move.to.row === 7)){
      score += 900 //Queen value
    }

    // Penalize moving into a pawn-attacked square
    if (pawnAttacking(board, move, attacker.color)) {
        score -= pieceValues[attacker]
    }

    return score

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
    const legalMoves = getAllMoves(board, currentTurn, target) // Filter moves by move ordering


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

    legalMoves.sort((a,b) => moveOrder(board, b) - moveOrder(board,a))
    // console.log(legalMoves)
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

