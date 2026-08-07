import {hasNoLegalMoves} from './legalMoves.js'


export function pawnPromotion(board, color, row, col){
   const piece = board[row][col]

   if (piece && piece.piece === 'pawn'){
      if (color === 'Black' && row === 7){
         return {
            row: row,
            col: col
         }
      }
      if (color === 'White' && row === 0){
         return {
            row: row,
            col: col
         }
      }
   }
   return null
}

export function applyPromotion(board, promotionSquare, currentTurn, chosenPiece){
   const flipTurns = {
      'White': 'Black',
      'Black': 'White'
   }

      
   const {row, col} = promotionSquare

   const boardCopy = board.map(r=> [...r])

   //update board

   boardCopy[row][col] = {
      color: currentTurn,
      piece: chosenPiece
   }

   const nextTurn = flipTurns[currentTurn]
   const nextGameState = hasNoLegalMoves(boardCopy, nextTurn, null)

   return {
      boardCopy,
      nextTurn,
      nextGameState
   }
}