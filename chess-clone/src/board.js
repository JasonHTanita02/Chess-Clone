export function createInitialBoard() {
   const board = Array.from({length: 8}, () => Array(8).fill(null));
   
   const backRank = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']

   for (let col = 0; col < 8; col++){
      board[0][col] = {color: 'Black', piece: backRank[col]},
      board[1][col] = {color: 'Black', piece: "pawn"}
      board[6][col] = {color: 'White', piece: 'pawn'}
      board[7][col] = {color: 'White', piece: backRank[col]}
   }
   return board
}

export function selectedSquare(board, currentTurn, selectedPos, row, col){
   const flipTurns = {
        White: 'Black',
        Black: 'White'
   }

   if (!selectedPos){
      const piece = board[row][col]

      if (piece && piece.color === currentTurn){
         return{
            newPos: {row: row, col: col},
            newBoardState: board,
            newTurn: currentTurn
         }
      }
      // Was not a valid piece 
      return{
         newPos: null,
         newBoardState: board,
         newTurn: currentTurn
      }
   }else{
      //We currently have a valid selected piece

      //Unselects current piece
      if (row === selectedPos.row && col === selectedPos.col){
         return{
            newPos: null,
            newBoardState: board,
            newTurn: currentTurn
         }
      }
      //Position user selects
      const piece = board[row][col]

      //If user selects a different piece but same color
      if (piece && piece.color === currentTurn){
         return{
            newPos: {row: row, col: col},
            newBoardState: board,
            newTurn: currentTurn
         }
      }

      const viableMoves = validMoves(board, currentTurn, selectedPos.row, selectedPos.col)
      if (viableMoves.some(moves=>moves.row === row && moves.col === col)){
         const updatedBoard = newBoard(board, selectedPos.row, selectedPos.col, row, col)
         return {
            newPos: null,
            newBoardState: updatedBoard,
            newTurn: flipTurns[currentTurn]
         }
      }

      return {
         newPos: null,
         newBoardState: board,
         newTurn: currentTurn
      }
   }

}
   



export function jumpDirection(board, color, row, col, rowDelta, colDelta){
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


export function walkDirection(board, color, row, col, rowDelta, colDelta){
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

export function pawnMoves(board, color, row, col){
   const validPos = []
   if (color === 'Black'){
      if (row === 7){
         return validPos
      }
      let r = row + 1 
      // if a piece doesnt exists in front of the pawn
      if (!board[r][col]){
         validPos.push({
         row: r,
         col: col
      })   
      }
      

      if (row === 1){
         if (!board[r+1][col]){
            validPos.push({
               row: r+1,
               col: col
            })
         }
      }

      let left = col - 1
      let right = col + 1

      if (left >= 0){
         if (board[r][left] && board[r][left].color === "White"){
            validPos.push({
               row: r,
               col : left
            })
         }
      }
      if (right <= 7){
         if (board[r][right] && board[r][right].color === "White"){
            validPos.push({
               row: r,
               col: right
            })
         }
      }
      return validPos
   }

   if (color === 'White'){
      if (row === 0){
         return validPos
      }
      let r = row - 1 
      // if a piece doesnt exists in front of the pawn
      if (!board[r][col]){
         validPos.push({
         row: r,
         col: col
      })   
      }
      

      if (row === 6){
         if (!board[r-1][col]){
            validPos.push({
               row: r-1,
               col: col
            })
         }
      }

      let left = col - 1
      let right = col + 1

      if (left >= 0){
         if (board[r][left] && board[r][left].color === "Black"){
            validPos.push({
               row: r,
               col : left
            })
         }
      }
      if (right <= 7){
         if (board[r][right] && board[r][right].color === "Black"){
            validPos.push({
               row: r,
               col: right
            })
         }
      }
      return validPos
   }
   

}

export function slidingMoves(board, color, row, col, directions){
   let validPos = []
   for (const [rowChange, colChange] of directions){
      validPos = validPos.concat(walkDirection(board, color, row, col, rowChange, colChange))
   }
   return validPos
}

export function rookMoves(board, color, row, col){
   const directions = [[0, -1], [0, 1], [1, 0], [-1, 0]]
   return slidingMoves(board, color, row, col, directions)
}

export function bishopMoves(board, color, row, col){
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

export function validMoves(board, color, row, col){

   const piece = board[row][col]
   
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
         return kingMoves(board, color, row, col);
      case 'pawn':
         return pawnMoves(board, color, row, col);
   }
}

export function newBoard(board, oldRow, oldCol, newRow, newCol){
   const currPiece = board[oldRow][oldCol]
   const new_board = board.map(row => [...row])

   new_board[oldRow][oldCol] = null
   new_board[newRow][newCol] = currPiece
   return new_board
}
