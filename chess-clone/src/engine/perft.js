// engine/perft.js
import { findLegalMoves } from './legalMoves.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'
 
export function perft(board, color, enPassantTarget, depth) {
  if (depth === 0) return 1
 
  let nodes = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece || piece.color !== color) continue
 
      const moves = findLegalMoves(board, color, r, c, enPassantTarget)
      for (const move of moves) {
        const undo = makeMoveInPlace(board, r, c, move.row, move.col)
 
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