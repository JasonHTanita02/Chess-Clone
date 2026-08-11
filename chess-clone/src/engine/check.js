import {queenMoves, knightMoves, kingMoves } from './moveGen.js'

export function isKingInCheck(board, color, kingPos){
   const {row, col} = kingPos || findKing(board, color)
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

// Method: walk all 8 rays out from the king. On each ray, the first
// friendly piece found is a pin *candidate*. If, continuing along that
// same ray, the next piece we hit is an enemy slider that attacks along
// that ray's direction (rook/queen on the 4 orthogonal rays, bishop/queen
// on the 4 diagonal rays) with nothing else in between, the candidate is
// pinned. Any other piece in between (friendly or non-attacking enemy)
// breaks the ray with no pin.
export function getPinnedSquares(board, color, kingRow, kingCol){
   const pinned = new Set()

   // console.log(`color ${color}, row: ${kingRow},  col: ${kingCol}`)
   // console.log("inside getpinned, ", pinned.has('k'))
   const rayDirections = [
      { dr: -1, dc: 0,  sliders: ['rook', 'queen'] },
      { dr: 1,  dc: 0,  sliders: ['rook', 'queen'] },
      { dr: 0,  dc: -1, sliders: ['rook', 'queen'] },
      { dr: 0,  dc: 1,  sliders: ['rook', 'queen'] },
      { dr: -1, dc: -1, sliders: ['bishop', 'queen'] },
      { dr: -1, dc: 1,  sliders: ['bishop', 'queen'] },
      { dr: 1,  dc: -1, sliders: ['bishop', 'queen'] },
      { dr: 1,  dc: 1,  sliders: ['bishop', 'queen'] },
   ]

   for (const { dr, dc, sliders } of rayDirections){
      let r = kingRow + dr
      let c = kingCol + dc
      let candidate = null // first friendly piece found along this ray so far

      while (r >= 0 && r <= 7 && c >= 0 && c <= 7){
         const piece = board[r][c]
         if (piece){
            if (piece.color === color){
               if (candidate){
                  // a second friendly piece blocks the ray -- no pin possible here
                  candidate = null
                  break
               }
               candidate = { row: r, col: c }
            } else {
               //If enemy piece is in behind friendly piece and is along the correct slider
               if (candidate && sliders.includes(piece.piece)){
                  pinned.add(`${candidate.row},${candidate.col}`)
               }
               break // any enemy piece stops the ray, whether it pins or not
            }
         }
         r += dr
         c += dc
      }
   }
   // console.log("this is pinned: ", pinned)
   return pinned
}