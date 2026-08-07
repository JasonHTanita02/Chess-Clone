export function applyMove(board, oldRow, oldCol, newRow, newCol){
   const currPiece = board[oldRow][oldCol]
   const new_board = board.map(row => [...row])

   const movedPiece = { ...currPiece, hasMoved: true }



   //if king was moved and it changed two positions col
   if (currPiece.piece === 'king' && Math.abs(oldCol - newCol) >= 2){
      new_board[oldRow][oldCol] = null
      //short side castle
      if (newCol >= 6){
         const rook = new_board[oldRow][7]
         new_board[oldRow][7] = null
         new_board[oldRow][6] = movedPiece
         new_board[oldRow][5] = {... rook, hasMoved: true}
         return new_board
      } else if (newCol <= 2){
         const rook = new_board[oldRow][0]
         new_board[oldRow][0] = null
         new_board[oldRow][2] = movedPiece
         new_board[oldRow][3] = {... rook, hasMoved: true}
         return new_board
      }
   }

   //En Passant capture
   //If pawn can capture on new diagonal and there is no piece there
   if (currPiece.piece === 'pawn' && oldCol != newCol && !board[newRow][newCol]){
      const capturedPawnRow = currPiece.color === 'White' ? newRow + 1 : newRow - 1
      new_board[capturedPawnRow][newCol] = null
   }

   new_board[oldRow][oldCol] = null
   new_board[newRow][newCol] = movedPiece

   return new_board
}