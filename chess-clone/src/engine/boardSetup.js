export function createInitialBoard(FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', castling = "KQkq") {
   const board = Array.from({length: 8}, () => Array(8).fill(null));
   
   const backRank = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']
   
   const pieces = {
      r: 'rook',
      n: 'knight',
      b: 'bishop',
      q: 'queen',
      k: 'king',
      p: 'pawn'
   }

   // Quick helper to determine hasMoved for a piece based on its square and color
   function checkHasMoved(pieceType, color, row, col) {
      if (pieceType === 'king') {
         if (color === 'White') {
            const canCastle = castling.includes('K') || castling.includes('Q')
            return !canCastle; // If White can't castle either side, King must have moved
         } else {
            const canCastle = castling.includes('k') || castling.includes('q')
            return !canCastle; // If Black can't castle either side, King must have moved
         }
      }

      if (pieceType === 'rook') {
         if (color === 'White' && row === 7) {
            if (col === 7) return !castling.includes('K'); // Kingside Rook
            if (col === 0) return !castling.includes('Q'); // Queenside Rook
         }
         if (color === 'Black' && row === 0) {
            if (col === 7) return !castling.includes('k'); // Kingside Rook
            if (col === 0) return !castling.includes('q'); // Queenside Rook
         }
         // Any rook not on its starting corner square has moved
         return true;
      }

      return false; // Default for Pawns, Knights, Bishops, Queens
   }


   let r = 0
   let c = 0


   const queenSideW = castling.includes('Q')
   const kingSideW = castling.includes('K')

   const queenSideB = castling.includes('q')
   const kingSideB = castling.includes('k')

   for (const char of FEN){
      if (char === '/'){ //new row
         r += 1
         c = 0
         continue
      }
      const lowerChar = char.toLowerCase()
      if (pieces[lowerChar]){
         const color = char === char.toUpperCase() ? 'White' : 'Black'
         board[r][c] = {
            piece: pieces[lowerChar],
            color: color,
            hasMoved: checkHasMoved(pieces[lowerChar], color, r, c)
         }
         c += 1

      }else{
         c += Number(char)
      }

   }


   // for (let col = 0; col < 8; col++){
   //    board[0][col] = {color: 'Black', piece: backRank[col], hasMoved: false}
   //    board[1][col] = {color: 'Black', piece: "pawn", hasMoved: false}
   //    board[6][col] = {color: 'White', piece: 'pawn', hasMoved: false}
   //    board[7][col] = {color: 'White', piece: backRank[col], hasMoved: false}
   // }
   return board
}