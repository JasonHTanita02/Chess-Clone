export function createInitialBoard() {
   const board = Array.from({length: 8}, () => Array(8).fill(null));
   
   const backRank = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']

   for (let col = 0; col < 8; col++){
      board[0][col] = {color: 'Black', piece: backRank[col], hasMoved: false}
      board[1][col] = {color: 'Black', piece: "pawn", hasMoved: false}
      board[6][col] = {color: 'White', piece: 'pawn', hasMoved: false}
      board[7][col] = {color: 'White', piece: backRank[col], hasMoved: false}
   }
   return board
}