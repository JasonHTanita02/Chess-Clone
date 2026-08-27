import {isKingInCheck, findKing, getPinnedSquares} from './check.js'
import {validMoves} from './moveGen.js'
import { applyMove } from './applyMove.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'


// `precomputed`, if passed, is { kingPos, kingInCheck, pinnedSquares } 
export function findLegalMoves(board, color, row, col, enPassant, precomputed){
   const moves = validMoves(board, color, row, col, enPassant)  
   const legalMoves = []
   if (moves.length === 0){
      return moves
   }


   const kingPos = precomputed ? precomputed.kingPos : findKing(board, color)
   const kingInCheck = precomputed ? precomputed.kingInCheck : isKingInCheck(board, color, kingPos)
   const pinnedSquares = precomputed ? precomputed.pinnedSquares : getPinnedSquares(board, color, kingPos.row, kingPos.col)


   

   const piece = board[row][col]
   const pieceType = piece.piece
   const isKingMoving = pieceType === 'king'

   const isPiecePinned = pinnedSquares.has(`${row},${col}`)


   const mustVerify = kingInCheck || isKingMoving || isPiecePinned


   const PROMOTION_PIECES = ['queen', 'rook', 'bishop', 'knight']

   function pushMove(move){
      const isPromotion = pieceType === 'pawn' && (move.row === 0 || move.row === 7)
      if (isPromotion){
         for (const promotion of PROMOTION_PIECES){
            legalMoves.push({ ...move, promotion })
         }
      } else {
         legalMoves.push(move)
      }
   }

   for (const move of moves){
      const {row: newRow, col: newCol} = move
      if (!mustVerify && !move.isEnPassant){
         pushMove(move)
         continue
      }

      const undo = makeMoveInPlace(board, row, col, newRow, newCol)

      const testKingPos = isKingMoving ? {row: newRow, col: newCol} : kingPos

      //Simulate board state each move, see if our king is in check
      if (!isKingInCheck(board, color, testKingPos)){
         pushMove(move)
      }
      unmakeMove(board, undo)
   }
   return legalMoves
}


export function hasNoLegalMoves(board, color, enPassant){
   const kingPos = findKing(board,color)
   const kingInCheck = isKingInCheck(board, color, kingPos)
   const pinnedSquares = getPinnedSquares(board, color, kingPos.row, kingPos.col)
   const precomputed = { kingPos, kingInCheck, pinnedSquares }


   let hasMove = false
   for (let x = 0; x <= 7; x++){
      for (let y = 0; y <= 7; y++){
         const piece = board[x][y]
         if (piece && piece.color === color){
            if (findLegalMoves(board, color, x, y, enPassant, precomputed).length > 0){
               hasMove = true
            }
         }
      }
   }

   if (!hasMove){
      if (kingInCheck){
         return 'CHECKMATE'
      }
      return 'STALEMATE'
   }
   return 'PLAYING'
}