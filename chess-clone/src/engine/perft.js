// engine/perft.js
import { findLegalMoves } from './legalMoves.js'
import { findKing, isKingInCheck, getPinnedSquares } from './check.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'

/**
 * Recursive perft counter.
 */
export function perft(board, color, enPassantTarget, depth) {
  if (depth === 0) return 1

  const kingPos = findKing(board, color)
  const kingInCheck = isKingInCheck(board, color, kingPos)
  const pinnedSquares = getPinnedSquares(board, color, kingPos.row, kingPos.col)
  const precomputed = { kingPos, kingInCheck, pinnedSquares }

  let nodes = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece || piece.color !== color) continue

      const moves = findLegalMoves(board, color, r, c, enPassantTarget, precomputed)
      for (const move of moves) {
        const undo = makeMoveInPlace(board, r, c, move.row, move.col, move.promotion)

        let nextEnPassant = null
        if (piece.piece === 'pawn' && Math.abs(move.row - r) === 2) {
          nextEnPassant = { row: (r + move.row) / 2, col: move.col }
        }

        nodes += perft(board, color === 'White' ? 'Black' : 'White', nextEnPassant, depth - 1)

        unmakeMove(board, undo)
      }
    }
  }
  return nodes
}

export function runPerft(board, color, enPassantTarget, maxDepth = 7) {
  const results = []

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    const startTime = performance.now()
    
    // Run perft for current ply depth
    const nodes = perft(board, color, enPassantTarget, currentDepth)
    
    const endTime = performance.now()
    const timeMs = Math.round(endTime - startTime)

    // Formatted output matching your UI/console screenshot
    console.log(`Depth: ${currentDepth} ply  Result: ${nodes} positions  Time: ${timeMs} milliseconds`)

    results.push({
      depth: currentDepth,
      nodes,
      timeMs
    })
  }

  return results
}