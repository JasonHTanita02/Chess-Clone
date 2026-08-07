import {queenMoves, knightMoves, kingMoves } from './moveGen.js'

export function isKingInCheck(board, color){
   const kingLocation = findKing(board, color)
   const {row, col} = kingLocation
   const enemyColor = color === 'White' ? 'Black' : 'White'

   //Check for diagonals / straight rows using kings location
   //King is psuedo queen
   const queenThreats = queenMoves(board, color, row, col)

   for (const move of queenThreats){
      const piece = board[move.row][move.col]
      if (piece && piece.color === enemyColor){
         //we know its a bishop or queen if its not in same col or row as king
         const isDiagonal = move.row !== row && move.col !== col
         if (isDiagonal && (piece.piece === 'bishop' || piece.piece === 'queen')){
            return true
         }

         //On same row or col
         if (!isDiagonal && (piece.piece === 'rook' || piece.piece === 'queen')){
            return true
         }
      }
   }
   // Next we check knight / pawn moves.

   const knightThreats = knightMoves(board, color, row, col)

   for (const move of knightThreats){
      const piece = board[move.row][move.col]

      if (piece && piece.color === enemyColor && piece.piece === 'knight'){
         return true
      }
   }

   // Check for pawns
   const rowDelta = color === 'White' ? -1 : 1

   const pawnAttacks = [col - 1, col + 1]

   for (const c of pawnAttacks){
      const r = row + rowDelta
      if (r <= 7 && r >= 0 && c >= 0 && c <= 7){
         const piece = board[r][c]
         if (piece && piece.color === enemyColor && piece.piece === 'pawn'){
            return true
         }
      }
   }

   const kingThreats = kingMoves(board, color, row, col)
   for (const move of kingThreats){
      const piece = board[move.row][move.col]
      if (piece && piece.color === enemyColor && piece.piece === 'king'){
         return true
      }
   }

   return false

}

export function findKing(board, kingColor){
   for (let x = 0; x <= 7; x++){
      for (let y = 0; y <= 7; y++){
         const piece = board[x][y]
         if (piece && piece.piece === 'king' && piece.color === kingColor){
            return {
               row: x,
               col: y
            }
         }
      }
   }
}