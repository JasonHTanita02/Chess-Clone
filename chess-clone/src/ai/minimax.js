import { boardEvaluate } from '../engine/pst.js'
import { findLegalMoves} from '../engine/legalMoves.js'
import { findKing, isKingInCheck, getPinnedSquares } from '../engine/check.js'
import {makeMoveInPlace, unmakeMove} from '../engine/moveMutation.js'
import { computeInitialHash, updateHashForMove, updateCastlingHash, zobristCastlingRights} from '../engine/zobrist.js'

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
                        isEnPassant: move.isEnPassant || false,
                        promotion: move.promotion
                    })
                }
            }
        }
    }
    return allMoves
}



const PIECE_VALUES = {
  queen: 900,
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  king: 20000
}

function moveOrder(board, move){
    const pieceValues = PIECE_VALUES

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
      score += 1000 + (pieceValues[victim.piece] - pieceValues[attacker.piece] / 10)
    }

    if (attacker.piece === 'pawn' && (move.to.row === 0 || move.to.row === 7)){
      score += 900 //Queen value
    }

    // Penalize moving into a pawn-attacked square
    if (pawnAttacking(board, move, attacker.color)) {
        score -= pieceValues[attacker.piece]
    }

    return score

}

function captureMoves(board, color, enPassantTarget){
    const allMoves = getAllMoves(board, color, enPassantTarget)
    const attackMoves = []
    //Need to filter out the moves for only capture moves
    for (const move of allMoves){
      const victim = board[move.to.row][move.to.col]
      const isCapture = victim || move.isEnPassant
      if (isCapture){
        attackMoves.push({
          from: {row: move.from.row, col: move.from.col},
          to: {row: move.to.row, col: move.to.col},
          isEnPassant: move.isEnPassant,
          promotion: move.promotion
        })
      }
    }
    return attackMoves

}


// Mate scores are stored as MATE minus the ply-from-root at which the mate
// occurs, so a faster mate scores higher. Anything within MATE_THRESHOLD of
// ±MATE is treated as a mate score rather than an ordinary evaluation.
export const MATE = 30000
const MATE_THRESHOLD = 1000

export function isMateScore(score){
    return Math.abs(score) >= MATE - MATE_THRESHOLD
}

// A mate score is only meaningful relative to where it sits in the tree, but
// the TT is keyed by position — and the same position can be reached at
// different plies. So convert to "distance from THIS position" on store, and
// back to root-relative on probe. Non-mate scores pass through untouched.
function toTTScore(score, ply){
    if (score >= MATE - MATE_THRESHOLD) return score + ply
    if (score <= -MATE + MATE_THRESHOLD) return score - ply
    return score
}

function fromTTScore(score, ply){
    if (score >= MATE - MATE_THRESHOLD) return score - ply
    if (score <= -MATE + MATE_THRESHOLD) return score + ply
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

export function minimaxWithStats(board, depth, maximizingPlayer, enPassantTarget = null, options = {}) {
  const { useAlphaBeta = true, useTT = true, verifyHash = false } = options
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
  const transpositionTable = new Map()
  const rootTurn = maximizingPlayer ? 'White' : 'Black'
  //Maybe feed FEN string to compute hash on starting board
  const { hash_high: initialHashHigh, hash_low: initialHashLow } = computeInitialHash(board, rootTurn, enPassantTarget)

  const startTime = performance.now()

  function search(board, currentDepth, isMax, target, hashHigh, hashLow, alpha = -Infinity, beta = Infinity) {
    const originalAlpha = alpha
    const originalBeta = beta

    if (verifyHash){
      const playerTurn = isMax ? 'White' : 'Black'
      const { hash_high: safetyHigh, hash_low: safetyLow } = computeInitialHash(board, playerTurn, target)

      if (safetyHigh !== hashHigh || safetyLow !== hashLow){
        throw new Error(`Hash desync at depth ${currentDepth}: incremental=(${hashHigh},${hashLow}) recomputed=(${safetyHigh},${safetyLow})`)
      }
    }

    const ttKey = `${hashHigh}|${hashLow}`
    const ply = depth - currentDepth

    // 1. TT LOOKUP
    if (useTT) {
      const cached = transpositionTable.get(ttKey)
      if (cached && cached.depth >= currentDepth) {
        stats.transpositions++
        const cachedScore = fromTTScore(cached.score, ply)
        if (cached.flag === 'EXACT') return { score: cachedScore, move: cached.bestMove }
        if (cached.flag === 'LOWERBOUND') alpha = Math.max(alpha, cachedScore)
        if (cached.flag === 'UPPERBOUND') beta = Math.min(beta, cachedScore)
        if (alpha >= beta) return { score: cachedScore, move: cached.bestMove }
      }
    }

    stats.positionsEvaluated++

    if (currentDepth === 0) {
      const side = isMax ? 'White' : 'Black'
      const kingPos = findKing(board, side)
      const inCheck = isKingInCheck(board, side, kingPos)

      // Can't stand pat while in check — "do nothing" isn't a legal option,
      // so every evasion has to be searched, not just captures.
      if (inCheck) {
        const evasions = getAllMoves(board, side, target)

        if (evasions.length === 0) {
          stats.checkmatesFound++
          const score = isMax ? -MATE + ply : MATE - ply
          return { score, move: null }
        }

        let bestScore = isMax ? -Infinity : Infinity

        for (const move of evasions) {
          const epTarget = nextEnPassantTarget(board, move)
          const prevEnPassantCol = target ? target.col : null

          const rightsBefore = zobristCastlingRights(board)
          const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col, move.promotion)
          const rightsAfter = zobristCastlingRights(board)

          const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
          const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)

          const result = search(board, 0, !isMax, epTarget, afterCastling.hash_high, afterCastling.hash_low, alpha, beta)
          unmakeMove(board, undo)

          if (isMax) {
            if (result.score > bestScore) bestScore = result.score
            alpha = Math.max(alpha, bestScore)
          } else {
            if (result.score < bestScore) bestScore = result.score
            beta = Math.min(beta, bestScore)
          }
          if (alpha >= beta) break
        }

        return { score: bestScore, move: null }
      }

      const currentScore = boardEvaluate(board)

      if (isMax) {
        // White stands pat: it can already guarantee currentScore by declining
        // to capture further. If that already meets or beats beta, black
        // (the minimizer one level up) will never let this branch happen —
        // cut off immediately.
        if (currentScore >= beta) return { score: currentScore, move: null }
        if (currentScore > alpha) alpha = currentScore
      } else {
        // Mirror for black: standing pat at currentScore already falls to or
        // below alpha, so white (the maximizer above) has a better option
        // elsewhere and will never steer into this branch.
        if (currentScore <= alpha) return { score: currentScore, move: null }
        if (currentScore < beta) beta = currentScore
      }

      const attackMoves = captureMoves(board, side, target)
      attackMoves.sort((a, b) => moveOrder(board, b) - moveOrder(board, a))

      let bestScore = currentScore   // start at stand-pat, not Infinity — this is the "we can always decline" baseline
      const DELTA_MARGIN = 200

      for (const move of attackMoves) {
        // Delta pruning: even in the best case (winning the captured piece
        // outright, plus a safety margin for positional swings) this capture
        // can't reach alpha/beta, so skip searching it. Exempt promotions —
        // the promoted piece's value isn't captured material, so the same
        // bound doesn't apply.
        if (!move.promotion) {
          const victim = board[move.to.row][move.to.col]
          const victimValue = victim ? PIECE_VALUES[victim.piece] : PIECE_VALUES.pawn // en passant: victim is a pawn not on the `to` square
          if (isMax && currentScore + victimValue + DELTA_MARGIN <= alpha) continue
          if (!isMax && currentScore - victimValue - DELTA_MARGIN >= beta) continue
        }

        const epTarget = nextEnPassantTarget(board, move)
        const prevEnPassantCol = target ? target.col : null

        const rightsBefore = zobristCastlingRights(board)
        const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col, move.promotion)
        const rightsAfter = zobristCastlingRights(board)

        const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
        const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)

        const result = search(board, 0, !isMax, epTarget, afterCastling.hash_high, afterCastling.hash_low, alpha, beta)
        unmakeMove(board, undo)

        if (isMax) {
          if (result.score > bestScore) bestScore = result.score
          alpha = Math.max(alpha, bestScore)
        } else {
          if (result.score < bestScore) bestScore = result.score
          beta = Math.min(beta, bestScore)
        }
        if (alpha >= beta) break
      }

      return { score: bestScore, move: null }
    }

    const currentTurn = isMax ? 'White' : 'Black'
    const legalMoves = getAllMoves(board, currentTurn, target)

    if (legalMoves.length === 0) {
      const kingPos = findKing(board, currentTurn)
      const inCheck = isKingInCheck(board, currentTurn, kingPos)
      if (inCheck) {
        stats.checkmatesFound++
        // Scored by ply from root, so the same mate gets the same score
        // regardless of what depth this search happens to be running at.
        const score = isMax ? -MATE + ply : MATE - ply
        return { score, move: null }
      }
      return { score: 0, move: null }
    }

    legalMoves.sort((a, b) => moveOrder(board, b) - moveOrder(board, a))

    let bestMove = null
    let bestScore

    if (isMax) {
      bestScore = -Infinity
      for (const move of legalMoves) {
        const epTarget = nextEnPassantTarget(board, move) // NEW target, for the next recursion level
        const prevEnPassantCol = target ? target.col : null    // OLD target, for clearing in the hash

        const rightsBefore = zobristCastlingRights(board) //Were checking previous castling rights
        const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col, move.promotion)
        const rightsAfter = zobristCastlingRights(board) //Castling rights after

        const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
        const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)

        const result = search(board, currentDepth - 1, false, epTarget, afterCastling.hash_high, afterCastling.hash_low, alpha, beta)
        unmakeMove(board, undo)

        if (result.score > bestScore) {
          bestScore = result.score
          bestMove = move
        }
        if (useAlphaBeta) {
          alpha = Math.max(alpha, result.score)
          if (beta <= alpha) break
        }
      }
    } else {
      bestScore = Infinity
      for (const move of legalMoves) {
        const epTarget = nextEnPassantTarget(board, move) // NEW target, for the next recursion level
        const prevEnPassantCol = target ? target.col : null    // OLD target, for clearing in the hash

        const rightsBefore = zobristCastlingRights(board)
        const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col, move.promotion)
        const rightsAfter = zobristCastlingRights(board)

        const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
        const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)

        const result = search(board, currentDepth - 1, true, epTarget, afterCastling.hash_high, afterCastling.hash_low, alpha, beta)
        unmakeMove(board, undo)

        if (result.score < bestScore) {
          bestScore = result.score
          bestMove = move
        }
        if (useAlphaBeta) {
          beta = Math.min(beta, result.score)
          if (beta <= alpha) break
        }
      }
    }

    // 2. TT STORE — flag determined by comparing bestScore to the ORIGINAL window
    if (useTT) {
      let flag = 'EXACT'
      if (bestScore <= originalAlpha) flag = 'UPPERBOUND'
      else if (bestScore >= originalBeta) flag = 'LOWERBOUND'

      transpositionTable.set(ttKey, { depth: currentDepth, score: toTTScore(bestScore, ply), bestMove, flag })
    }

    return { score: bestScore, move: bestMove }
  }

  const result = search(board, depth, maximizingPlayer, enPassantTarget, initialHashHigh, initialHashLow)

  const endTime = performance.now()
  stats.timeMs = Math.round(endTime - startTime)
  stats.nps = stats.timeMs > 0 ? Math.round((stats.positionsEvaluated / stats.timeMs) * 1000) : 0
  stats.bestMove = result.move
  stats.evalScore = result.score

  return { result, stats }
}



