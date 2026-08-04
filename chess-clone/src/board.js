import moveSound from './assets/audio/chessMove.mp3'
import castleSound from './assets/audio/castle.mp3'
import checkSound from './assets/audio/check.mp3'
import captureSound from './assets/audio/chessCapture.mp3'
import startSound from './assets/audio/game-start.mp3'
import endSound from './assets/audio/game-end.mp3'
import promotionSound from './assets/audio/promotion.mp3'
import invalidSound from './assets/audio/illegalMove.mp3'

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

const sounds = {
   move: new Audio(moveSound),
   castle: new Audio(castleSound),
   check: new Audio(checkSound),
   capture: new Audio(captureSound),
   start: new Audio(startSound),
   end: new Audio(endSound),
   promotion: new Audio(promotionSound),
   invalid: new Audio(invalidSound)
}

export function playAudio(type){
   if (sounds[type]) {
      sounds[type].currentTime = 0 // Rewind to start if clicked rapidly
      sounds[type].volume = 1
      sounds[type].play().catch(err => console.log("Audio play blocked by browser:", err))
   }
}

export function serializeBoard(board, currTurn, enPassantTarget){
   let FEN = piecePlacement(board)
   FEN += currTurn[0].toLowerCase() + ' '
   FEN += castlingRights(board)
   if (enPassantTarget){
      FEN += String(enPassantTarget.row) + String(enPassantTarget.col) + ' '
   }else{
      FEN += '- '
   }
   return FEN
}

function castlingRights(board){
   const WK = board[7][7]
   const WQ = board[7][0]
   const BK = board[0][7]
   const BQ = board[0][0]

   let FEN = ""
   const whiteKing = board[7][4]
   const blackKing = board[0][4]

   let kingSideW = null
   let queenSideW = null

   let kingSideB = null
   let queenSideB= null

   if (whiteKing && whiteKing.piece === 'king' && whiteKing.color === 'White' && !whiteKing.hasMoved){
      if (WK && WK.piece === 'rook' && !WK.hasMoved && WK.color === 'White'){
         kingSideW = true
      }
      if (WQ && WQ.piece === 'rook' && !WQ.hasMoved && WQ.color === 'White'){
         queenSideW = true
      }
   }

   if (blackKing && blackKing.piece === 'king' && blackKing.color === 'Black' && !blackKing.hasMoved){
      if (BK && BK.piece === 'rook' && BK.color === 'Black' && !BK.hasMoved){
         kingSideB = true
      }
      if (BQ && BQ.piece === 'rook' && BQ.color === 'Black' && !BQ.hasMoved){
         queenSideB = true
      }
   }

   if (!kingSideW && !queenSideW){
      FEN += '- '
   }else{
      FEN += (kingSideW ? 'K' : '') + (queenSideW ? 'Q': '')
   }

   if (!kingSideB && !queenSideB){
      FEN += '-'
   }else{
      FEN += (kingSideB ? 'k' : '') + (queenSideB ? 'q': '')
   }
   FEN += ' '


   return FEN


   

   
   
}

export function piecePlacement(board){
   let FEN = ""
   let spaces = 0
   const pieces = {
      pawn: 'P',
      queen: 'Q',
      rook: 'R',
      knight: 'N',
      bishop: 'B',
      king: 'K'
   }

   for (let r = 0; r <= 7; r ++){
      spaces = 0
      for (let c = 0; c <= 7; c++){
         const piece = board[r][c]
         if (piece){
            FEN += spaces ? spaces : ''
            spaces = 0
            if (piece.color === 'White'){
               FEN += pieces[piece.piece]
            }else{
               FEN += pieces[piece.piece].toLowerCase()
            }
         }else{
            spaces += 1
         }
      }
      FEN += spaces ? spaces + '/' : '/'
   }
   FEN += ' '
   return FEN

}

export function selectedSquare(board, currentTurn, selectedPos, row, col, enPassantTarget){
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


      const viableMoves = findLegalMoves(board, currentTurn, selectedPos.row, selectedPos.col, enPassantTarget)
      if (viableMoves.some(moves=>moves.row === row && moves.col === col)){
         const updatedBoard = newBoard(board, selectedPos.row, selectedPos.col, row, col)
         board[selectedPos.row][selectedPos.col].hasMoved = true
         // console.log(board[selectedPos.row][selectedPos.col])
         return {
            newPos: null,
            newBoardState: updatedBoard,
            newTurn: flipTurns[currentTurn]
         }
      }


      if (piece && piece.color === currentTurn){
         return{
            newPos: {row: row, col: col},
            newBoardState: board,
            newTurn: currentTurn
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


// refactor pawnMoves
export function pawnMoves(board, color, row, col, enPassant){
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

export function getCastleMoves(board, color, row, col){
   const king = board[row][col]
   const validPos = []

   // King cant be in check and hasnt moved yet

   if (king && !isKingInCheck(board, color) && !king.hasMoved){
      //Kingside Castling
      const shortRook = board[row][7]
      //Rook exists, hasnt moved, and is our color
      if (shortRook && !shortRook.hasMoved && shortRook.piece === 'rook' && shortRook.color === color){
         if (!board[row][5] && !board[row][6]){
            const tempBoard5 = newBoard(board, row, col, row, 5)
            const tempBoard6 = newBoard(board, row, col, row, 6)

            //Above simulates the two positions that the king would 'move'

            //Cant allow king to walk through a check

            if (!isKingInCheck(tempBoard5, color) && !isKingInCheck(tempBoard6, color)){
               validPos.push({
                  row: row,
                  col: 6
               },
               {
                  row: row,
                  col: 7
               })
            }
         }
      }

      const longRook = board[row][0]

      if (longRook && longRook.piece === 'rook' && longRook.color === color && !longRook.hasMoved){
         if (!board[row][1] && !board[row][2] && !board[row][3]){
            const tempBoard2 = newBoard(board, row, col, row, 2)
            const tempBoard3 = newBoard(board, row, col, row, 3)

            if (!isKingInCheck(tempBoard2, color) && !isKingInCheck(tempBoard3, color)){
               validPos.push({
                  row: row,
                  col: 2
               },
               {
                  row: row,
                  col: 0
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

export function newBoard(board, oldRow, oldCol, newRow, newCol){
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


export function isKingInCheck(board, color){
   const kingLocation = findKing(board, color)
   const {row, col} = kingLocation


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
         if (!piece){
            continue
         }

         if (piece.piece === 'king' && piece.color === kingColor){
            return {
               row: x,
               col: y
            }
         }
      }
   }
}


export function findLegalMoves(board, color, row, col, enPassant){
   const moves = validMoves(board, color, row, col, enPassant)  
   const legalMoves = []
   for (const move of moves){
      const {row: newRow, col: newCol} = move
      const tempBoard = newBoard(board, row, col, newRow, newCol)

      //Simulate board state each move, see if our king is in check
      if (!isKingInCheck(tempBoard, color)){
         legalMoves.push(move)
      }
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

