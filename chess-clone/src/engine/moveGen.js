import { isKingInCheck } from './check.js'
import { makeMoveInPlace, unmakeMove } from './moveMutation.js'

function jumpDirection(board, color, row, col, rowDelta, colDelta){
   const validPos = []
   let r = row + rowDelta
   let c = col + colDelta
   if (r >= 0 && r <=7 && c >= 0 && c <= 7){
      const piece = board[r][c]
      if (piece){
         if (piece.color !== color){
            validPos.push({
               row: r,
               col: c
            })
         }
      }else{
         validPos.push({
            row: r,
            col: c
         })
      }
      }
   return validPos

}

function walkDirection(board, color, row, col, rowDelta, colDelta){
   const validPos = []
   let r = row + rowDelta
   let c = col + colDelta

   while (r >= 0 && r <=7 && c >= 0 && c <= 7){
      const piece = board[r][c]
      if (piece){
         if (piece.color !== color){
            validPos.push({
               row: r,
               col: c
            })
         }
         break
      }else{
         validPos.push({
            row: r,
            col: c
         })
      }
      r += rowDelta
      c += colDelta
   }
   return validPos
}

function slidingMoves(board, color, row, col, directions){
   let validPos = []
   for (const [rowChange, colChange] of directions){
      validPos = validPos.concat(walkDirection(board, color, row, col, rowChange, colChange))
   }
   return validPos
}

function pawnMoves(board, color, row, col, enPassant){
   const validPos = []
   const enemyColor = color === 'White' ? 'Black' : 'White'
   let r = color === 'White' ? row - 1 : row + 1
   let left = col - 1
   let right = col + 1

   // if a piece doesnt exists in front of the pawn
   if (!board[r][col]){
      validPos.push({
         row: r,
         col: col
      })
      if (row === 1 && color === 'Black'){
         if (!board[r+1][col]){
            validPos.push({
               row: r+1,
               col: col
            })
         }
      }  
      if (row === 6 && color === 'White'){
         if (!board[r-1][col]){
            validPos.push({
               row: r-1,
               col: col
            })
         }
      }
   } 
   
   if (left >= 0){
         if (board[r][left] && board[r][left].color === enemyColor){
            validPos.push({
               row: r,
               col : left
            })
         }
      }
   if (right <= 7){
      if (board[r][right] && board[r][right].color === enemyColor){
         validPos.push({
            row: r,
            col: right
         })
      }
   }


   if (enPassant){ // {row: row, col: col}
      // console.log(enPassant.row, enPassant.col)
      const isCorrectRow = (color === 'White' && row === 3) || (color === 'Black' && row === 4)
      const isAdjacentCol = Math.abs(col - enPassant.col) === 1 // 1 distance in col
      if (isCorrectRow && isAdjacentCol){
         validPos.push({
         row: enPassant.row,
         col: enPassant.col,
         isEnPassant: true
      })
      }
      
   }

   return validPos
}

function rookMoves(board, color, row, col){
   const directions = [[0, -1], [0, 1], [1, 0], [-1, 0]]
   return slidingMoves(board, color, row, col, directions)
}

function bishopMoves(board, color, row, col){
   const directions = [
      [-1, -1],
      [-1, 1],
      [1,-1],
      [1, 1]
   ]
   return slidingMoves(board, color, row, col, directions)
}

export function queenMoves(board, color, row, col){
   const bishop = bishopMoves(board, color, row, col)
   const rook = rookMoves(board, color, row, col)

   return bishop.concat(rook)
}

export function knightMoves(board, color, row,col){
   const directions = [
      [-2, -1],
      [-1, -2],
      [-2, 1],
      [-1, 2],
      [1, -2],
      [2, -1],
      [2, 1],
      [1, 2]
   ]

   let validPos = []
   for (const [rowDelta, colDelta] of directions){
      validPos = validPos.concat(jumpDirection(board, color, row, col, rowDelta, colDelta))
   }
   return validPos
}

function getCastleMoves(board, color, row, col){
   const king = board[row][col]
   const validPos = []

   // King cant be in check and hasnt moved yet

   if (king && !isKingInCheck(board, color) && !king.hasMoved){
      //Kingside Castling
      const shortRook = board[row][7]
      //Rook exists, hasnt moved, and is our color
      if (shortRook && !shortRook.hasMoved && shortRook.piece === 'rook' && shortRook.color === color){
         if (!board[row][5] && !board[row][6]){

            const undo5 = makeMoveInPlace(board, row, col, row, 5)
            const passesThrough5 = isKingInCheck(board, color)
            unmakeMove(board, undo5)


            const undo6 = makeMoveInPlace(board, row, col, row, 6)
            const passesThrough6 = isKingInCheck(board, color)
            unmakeMove(board, undo6)

            //Above simulates the two positions that the king would 'move'

            //Cant allow king to walk through a check

            if (!passesThrough5 && !passesThrough6){
               validPos.push({
                  row: row,
                  col: 6
               })
            }
         }
      }

      const longRook = board[row][0]

      if (longRook && longRook.piece === 'rook' && longRook.color === color && !longRook.hasMoved){
         if (!board[row][1] && !board[row][2] && !board[row][3]){
            const undo2 = makeMoveInPlace(board, row, col, row, 2)
            const passesThrough2 = isKingInCheck(board, color)
            unmakeMove(board, undo2)


            const undo3 = makeMoveInPlace(board, row, col, row, 3)
            const passesThrough3 = isKingInCheck(board, color)
            unmakeMove(board, undo3)

            if (!passesThrough2 && !passesThrough3){
               validPos.push({
                  row: row,
                  col: 2
               })
            }
         }
      }
   }
   return validPos
}

export function kingMoves(board, color, row, col){
   let validPos = []
   const directions = [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 0],
      [1,1]
   ]

   for (const [rowDelta, colDelta] of directions){
      validPos = validPos.concat(jumpDirection(board, color, row, col, rowDelta, colDelta))
   }

   return validPos
}


export function validMoves(board, color, row, col, enPassant){

   const piece = board[row][col]

   if(!piece){
      return []
   }
   
   switch (piece.piece){
      case 'rook':
         return rookMoves(board, color, row, col);
      case 'bishop':
         return bishopMoves(board, color, row, col);
      case 'queen':
         return queenMoves(board, color, row, col);
      case 'knight':
         return knightMoves(board, color, row, col);
      case 'king':
         let validPos = kingMoves(board,color,row,col)
         validPos = validPos.concat(getCastleMoves(board, color, row, col))
         return validPos
      case 'pawn':
         return pawnMoves(board, color, row, col, enPassant);
   }
}
