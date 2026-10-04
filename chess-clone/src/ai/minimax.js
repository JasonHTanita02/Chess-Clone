import { boardEvaluate } from '../engine/pst.js'
import { findLegalMoves} from '../engine/legalMoves.js'
import { findKing, isKingInCheck, getPinnedSquares } from '../engine/check.js'
import {makeMoveInPlace, unmakeMove} from '../engine/moveMutation.js'
import { computeInitialHash, updateHashForMove, updateCastlingHash, zobristCastlingRights} from '../engine/zobrist.js'
import { isInsufficientMaterial } from '../engine/draw.js'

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

function pawnAttacking(board, move, color) {
    const enemyColor = color === 'White' ? 'Black' : 'White'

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

function moveOrder(board, move){
    const pieceValues = PIECE_VALUES

    let score = 0
    const attacker = board[move.from.row][move.from.col]
    const victim = board[move.to.row][move.to.col]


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

// Score each move once, then sort. Calling moveOrder inside the comparator
// would re-score both moves on every comparison (O(n log n) calls instead of O(n)).
function orderMoves(board, moves){
    for (const move of moves) move.score = moveOrder(board, move)
    moves.sort((a, b) => b.score - a.score)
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


function playMove(board, move, target, hashHigh, hashLow){
  const epTarget = nextEnPassantTarget(board, move) // NEW target, for the next recursion level
  const prevEnPassantCol = target ? target.col : null    // OLD target, for clearing in the hash

  const rightsBefore = zobristCastlingRights(board) //Were checking previous castling rights
  const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col, move.promotion)
  const rightsAfter = zobristCastlingRights(board) //Castling rights after

  const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
  const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)

  return {
    undo,
    epTarget,
    hash_high : afterCastling.hash_high,
    hash_low: afterCastling.hash_low,
    resetsClock: undo.capturedPiece !== null || undo.movedPiece.piece === 'pawn' || undo.promoted === true
  }
}


export function minimaxWithStats(board, depth, maximizingPlayer, enPassantTarget = null, options = {}) {
  const { useAlphaBeta = true, useTT = true, verifyHash = false, gameHashes = [], halfMoveClock = 0 } = options
  const seen = new Set(gameHashes) 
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

  function quiescience(board, isMaximizer, target, ply, hashHigh, hashLow, halfMove, alpha, beta){
    const side = isMaximizer ? 'White' : 'Black'
    const kingPos = findKing(board, side)
    const inCheck = isKingInCheck(board, side, kingPos)

    if (inCheck) { //Can't standpat in check
      const evasions = getAllMoves(board, side, target)
      
      if (evasions.length === 0){
        stats.checkmatesFound++
        const score = isMaximizer ? -MATE + ply : MATE - ply
        return {
          score,
          move: null
        }
      }
      let bestScore = isMaximizer ? -Infinity : Infinity
      for (const move of evasions){
        const play = playMove(board, move, target, hashHigh, hashLow)
        const result = search(board, 0, !isMaximizer, play.epTarget, play.hash_high, play.hash_low, play.resetsClock ? 0 : halfMove + 1, alpha, beta)
        unmakeMove(board, play.undo)

        if (isMaximizer){
          if (result.score > bestScore){
            bestScore = result.score
            alpha = Math.max(alpha, bestScore)
          }
        }else{
          if (result.score < bestScore){
            bestScore = result.score
            beta = Math.min(beta, bestScore)
          }
        }
        if (alpha >= beta){
          break
        }
      }
      return {
          score: bestScore,
          move: null
      }
    }

    const currentScore = boardEvaluate(board) // <- Our baseline standpat evaluation

    //Lets see if we can do any better than standpat

    if (isMaximizer){
      //If currentScore is greater than beta, black will never let this line occur so we cut off
      if (currentScore >= beta) return {score: currentScore, move:null} 
      if (currentScore > alpha) alpha = currentScore
    }else{
      //Essentially same thing, if currentScore <= alpha, meaning this line is better than what white can hold us to, cut off immediately.
      if (currentScore <= alpha) return {score: currentScore, move:null}
      if (currentScore < beta) beta = currentScore
    }

    const attackMoves = captureMoves(board, side, target)
    orderMoves(board, attackMoves)
    
    let bestScore = currentScore // Starts at standpat
    const DELTA_MARGIN = 200

    for (const move of attackMoves){
      if (!move.promotion){
        const victim = board[move.to.row][move.to.col]
        const victimValue = victim ? PIECE_VALUES[victim.piece] : PIECE_VALUES.pawn // en passant: victime is a pawn not pn the 'to' square
        // For both sides, if the victimValue and the 200 margin is not enough to be better than a different line, cut off
        if (isMaximizer && currentScore + victimValue + DELTA_MARGIN <= alpha) continue
        if (!isMaximizer && currentScore - victimValue - DELTA_MARGIN >= beta) continue 
      }

      const play = playMove(board, move, target, hashHigh, hashLow)
      const result = search(board, 0, !isMaximizer, play.epTarget, play.hash_high, play.hash_low, 0, alpha, beta)
      unmakeMove(board, play.undo)

      if (isMaximizer){
        //If score beats standpat/bestscore
        if (result.score > bestScore) bestScore = result.score
        alpha = Math.max(alpha, bestScore)
      }else{
        if (result.score < bestScore) bestScore = result.score
        beta = Math.min(beta, bestScore)
      }

      if (alpha >= beta) break
    
    }
    return {score: bestScore, move: null}
  }

  function search(board, currentDepth, isMax, target, hashHigh, hashLow, halfMove, alpha = -Infinity, beta = Infinity) {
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

    // Material only becomes insufficient right after a capture, which resets halfMove to 0
    if (ply > 0 && (halfMove >= 100 || seen.has(ttKey) || (halfMove === 0 && isInsufficientMaterial(board)))){
      return {
        score: 0,
        move: null
      }
    }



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
      return quiescience(board, isMax, target, ply, hashHigh, hashLow, halfMove, alpha, beta)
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

    seen.add(ttKey)
    

    orderMoves(board, legalMoves)

    let bestMove = null
    let bestScore

    if (isMax) {
      bestScore = -Infinity
      for (const move of legalMoves) {
        const play = playMove(board, move, target, hashHigh, hashLow)

        const result = search(board, currentDepth - 1, false, play.epTarget, play.hash_high, play.hash_low, play.resetsClock ? 0 : halfMove + 1, alpha, beta)
        unmakeMove(board, play.undo)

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

        const play = playMove(board, move, target, hashHigh, hashLow)
        
        const result = search(board, currentDepth - 1, true, play.epTarget, play.hash_high, play.hash_low, play.resetsClock ? 0 : halfMove + 1, alpha, beta)
        unmakeMove(board, play.undo)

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

    seen.delete(ttKey)

    // 2. TT STORE — flag determined by comparing bestScore to the ORIGINAL window
    if (useTT) {
      let flag = 'EXACT'
      if (bestScore <= originalAlpha) flag = 'UPPERBOUND'
      else if (bestScore >= originalBeta) flag = 'LOWERBOUND'

      transpositionTable.set(ttKey, { depth: currentDepth, score: toTTScore(bestScore, ply), bestMove, flag })
    }

    return { score: bestScore, move: bestMove }
  }

  const result = search(board, depth, maximizingPlayer, enPassantTarget, initialHashHigh, initialHashLow, halfMoveClock)

  const endTime = performance.now()
  stats.timeMs = Math.round(endTime - startTime)
  stats.nps = stats.timeMs > 0 ? Math.round((stats.positionsEvaluated / stats.timeMs) * 1000) : 0
  stats.bestMove = result.move
  stats.evalScore = result.score

  return { result, stats }
}



