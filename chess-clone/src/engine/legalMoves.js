import {isKingInCheck} from './check.js'
import {validMoves} from './moveGen.js'
import { applyMove } from './applyMove.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'


//Refactor, newBoard call
export function findLegalMoves(board, color, row, col, enPassant){
   const moves = validMoves(board, color, row, col, enPassant)  
   const legalMoves = []
   // console.log("moves: ", moves)
   for (const move of moves){
      const {row: newRow, col: newCol} = move
      const undo = makeMoveInPlace(board, row, col, newRow, newCol)

      //Simulate board state each move, see if our king is in check
      if (!isKingInCheck(board, color)){
         legalMoves.push(move)
      }
      unmakeMove(board, undo)
   }
   return legalMoves
}


export function hasNoLegalMoves(board, color, enPassant){
   let legalMoves = 0
   for (let x = 0; x <= 7; x++){
      for (let y = 0; y <= 7; y++){
         const piece = board[x][y]
         if (piece && piece.color === color){
            legalMoves += (findLegalMoves(board, color, x, y, enPassant).length)
         }
      }
   }

   if (legalMoves === 0){
      if (isKingInCheck(board, color)){
         return 'CHECKMATE'
      }
      return 'STALEMATE'
   }
   return 'PLAYING'
}