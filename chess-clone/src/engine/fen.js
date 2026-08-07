export function serializePositionKey(board, currTurn, enPassantTarget, halfMoveClock, fullMoveClock){
   let key = piecePlacement(board)
   key += currTurn[0].toLowerCase() + ' '
   key += castlingRights(board)
   key += enPassantTarget ? `${enPassantTarget.row}${enPassantTarget.col}` : '-'

   return key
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


   if ((!kingSideW && !queenSideW) && (!kingSideB && !queenSideB)){
      FEN += '- '
      return FEN
   }

   FEN += (kingSideW ? 'K' : '') + (queenSideW ? 'Q': '') + (kingSideB ? 'k' : '') + (queenSideB ? 'q': '') + ' '

 


   return FEN


   

   
   
}

function piecePlacement(board){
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