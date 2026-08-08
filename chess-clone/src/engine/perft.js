// engine/perft.js
import { findLegalMoves } from './legalMoves.js'
import { applyMove } from './applyMove.js'

export function perft(board, color, enPassantTarget, depth) {
  if (depth === 0) return 1

  let nodes = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece || piece.color !== color) continue

      const moves = findLegalMoves(board, color, r, c, enPassantTarget)
      for (const move of moves) {
        const newBoard = applyMove(board, r, c, move.row, move.col)

        let nextEnPassant = null
        if (piece.piece === 'pawn' && Math.abs(move.row - r) === 2) {
          nextEnPassant = { row: (r + move.row) / 2, col: move.col }
        }

        nodes += perft(newBoard, color === 'White' ? 'Black' : 'White', nextEnPassant, depth - 1)
      }
    }
  }
  return nodes
}

// export function perftDivide(board, color, enPassantTarget, depth) {
//   const results = {}
//   for (let r = 0; r < 8; r++) {
//     for (let c = 0; c < 8; c++) {
//       const piece = board[r][c]
//       if (!piece || piece.color !== color) continue
//       const moves = findLegalMoves(board, color, r, c, enPassantTarget)
//       for (const move of moves) {
//         const newBoard = applyMove(board, r, c, move.row, move.col)
//         let nextEnPassant = null
//         if (piece.piece === 'pawn' && Math.abs(move.row - r) === 2) {
//           nextEnPassant = { row: (r + move.row) / 2, col: move.col }
//         }
//         const key = `${r}${c}->${move.row}${move.col}`
//         results[key] = perft(newBoard, color === 'White' ? 'Black' : 'White', nextEnPassant, depth - 1)
//       }
//     }
//   }
//   return results
// }