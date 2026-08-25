import {isKingInCheck, findKing, getPinnedSquares} from './check.js'
import {validMoves} from './moveGen.js'
import { applyMove } from './applyMove.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'


// `precomputed`, if passed, is { kingPos, kingInCheck, pinnedSquares } for
// this position -- computed once by a caller that's about to ask about
// many pieces (hasNoLegalMoves, getAllMoves) so it isn't recomputed once
// per piece. If omitted (e.g. board.jsx asking about a single clicked
// piece), it's computed fresh here. Either way the return value and
// board side-effects are identical to before -- only the internal cost
// changes.
export function findLegalMoves(board, color, row, col, enPassant, precomputed){
   const moves = validMoves(board, color, row, col, enPassant)  
   const legalMoves = []
   if (moves.length === 0){
      return moves
   }


   const kingPos = precomputed ? precomputed.kingPos : findKing(board, color)
   const kingInCheck = precomputed ? precomputed.kingInCheck : isKingInCheck(board, color, kingPos)
   const pinnedSquares = precomputed ? precomputed.pinnedSquares : getPinnedSquares(board, color, kingPos.row, kingPos.col)

   // console.log(pinnedSquares)

   

   const piece = board[row][col]
   const isKingMoving = piece.piece === 'king'

   // console.log(`piece: ${piece} and isKingMoving: ${isKingMoving}`)
   const isPiecePinned = pinnedSquares.has(`${row},${col}`)
   // console.log(`IspiecePinned value: ${isPiecePinned}`)



   // A move can only possibly expose our own king if: the king is
   // already in check (we need to verify this move actually escapes
   // it), the king itself is what's moving (it could walk into a new
   // attack), or the moving piece is pinned along a line to the king.
   // Everything else is provably safe -- moving an unpinned piece while
   // not in check cannot create a check, so it can skip the expensive
   // make/unmake + isKingInCheck simulation entirely

   const mustVerify = kingInCheck || isKingMoving || isPiecePinned


   const PROMOTION_PIECES = ['queen', 'rook', 'bishop', 'knight']

   function pushMove(move){
      const isPromotion = piece.piece === 'pawn' && (move.row === 0 || move.row === 7)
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
      // En passant is the one exception even for an unpinned pawn: it
      // removes two pawns from the board in one move (the mover's own
      // square and the captured pawn's square beside it), which can
      // expose a discovered check along a rank that ordinary pin
      // detection -- built around a single piece leaving one square --
      // doesn't account for. So it always gets the full simulation.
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