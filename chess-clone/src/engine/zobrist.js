const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']
const COLORS = ['White', 'Black']

function random32() {
    // Two 16-bit random chunks combined, avoids JS float precision issues
    return (Math.floor(Math.random() * 0xFFFF) << 16) | Math.floor(Math.random() * 0xFFFF)
}


export const zobristKeys = {}

export const enPassantKeys = {
    0: random32(),
    1: random32(),
    2: random32(),
    3: random32(),
    4: random32(),
    5: random32(),
    6: random32(),
    7: random32()
}
export const castlingKeys = {
    whiteKingSide: random32(),
    whiteQueenSide: random32(),
    blackKingSide: random32(),
    blackQueenSide: random32()
}


export function zobristCastlingRights(board){
   const WK = board[7][7]
   const WQ = board[7][0]
   const BK = board[0][7]
   const BQ = board[0][0]

   const whiteKing = board[7][4]
   const blackKing = board[0][4]

   let kingSideW = false
   let queenSideW = false

   let kingSideB = false
   let queenSideB= false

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

   return {
        whiteKingSide: kingSideW,
        whiteQueenSide: queenSideW,
        blackKingSide: kingSideB,
        blackQueenSide: queenSideB
   }
}

//Generates a random 32 bit number for each piece/color being at a specific board.
for (const color of COLORS) {
    zobristKeys[color] = {}
    for (const piece of PIECES) {
        zobristKeys[color][piece] = new Array(64) // one key per square
        for (let sq = 0; sq < 64; sq++) {
            zobristKeys[color][piece][sq] = random32()
        }
    }
}

export const zobristSideToMove = random32() // XORed in only when it's Black's turn (or pick a convention)


export function updateCastlingHash(hash, before, after){
    if (before.whiteKingSide !== after.whiteKingSide) hash^= castlingKeys.whiteKingSide
    if (before.whiteQueenSide !== after.whiteQueenSide) hash^= castlingKeys.whiteQueenSide
    if (before.blackKingSide !== after.blackKingSide) hash^= castlingKeys.blackKingSide
    if (before.blackQueenSide !== after.blackQueenSide) hash^= castlingKeys.blackQueenSide

    return hash
}

export function computeInitialHash(board, sideToMove, enPassantTarget) {
    //This computes the pieces and side to move. 
    //TODO: Castling / enpassant
    let hash = 0
    //Hashes all pieces
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c]
            if (piece) {
                const sq = r * 8 + c
                hash ^= zobristKeys[piece.color][piece.piece][sq]
            }
        }
    }
    //Hashes turn
    if (sideToMove === 'Black') hash ^= zobristSideToMove

    const rights = zobristCastlingRights(board)

    //Hashes castling rights
    if (rights.whiteKingSide) hash^= castlingKeys.whiteKingSide
    if (rights.whiteQueenSide) hash^= castlingKeys.whiteQueenSide
    if (rights.blackKingSide) hash ^= castlingKeys.blackKingSide
    if (rights.blackQueenSide) hash^= castlingKeys.blackQueenSide

    //Hashes enPassant
    if(enPassantTarget){
        hash ^= enPassantKeys[enPassantTarget.col]
    }
    return hash
}



export function updateHashForMove(hash, undo, prevEnPassantCol) {
    const { movedPiece, fromRow, fromCol, toRow, toCol, capturedPiece, capturedRow, capturedCol, promoted } = undo
    const fromSq = fromRow * 8 + fromCol

    //step 1 remove mover from origin square
    hash ^= zobristKeys[movedPiece.color][undo.promoted ? 'pawn' : movedPiece.piece][fromSq]

    // remove captured piece, if any
    if (capturedPiece) {
        const capSq = capturedRow * 8 + capturedCol
        hash ^= zobristKeys[capturedPiece.color][capturedPiece.piece][capSq]
    }

    // Clear whatever en passant target existed BEFORE this move — it's stale after one ply no matter what
    if (prevEnPassantCol !== null && prevEnPassantCol !== undefined){
        hash ^= enPassantKeys[prevEnPassantCol]
    }

    if (movedPiece.piece === 'pawn' && fromCol === toCol && Math.abs(toRow - fromRow) === 2){
        hash ^= enPassantKeys[toCol]
    }


    //Castling moves two pieces
    //step 1 already removed king from its moved spot
    if (undo.isCastle) {
        const { kingToCol, rook, rookFromCol, rookToCol } = undo
        const toSq = fromRow * 8 + kingToCol
        hash ^= zobristKeys[movedPiece.color][movedPiece.piece][toSq] // move king back
        hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookFromCol] // rook leaves
        hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookToCol] // rook lands
    }else {
        //normal move / promotion case
        const toSq = undo.toRow * 8 + undo.toCol
        // movedPiece.piece already reflects the promoted type here — makeMoveInPlace
        // mutated it in place before this runs, for whichever piece was actually chosen
        hash ^= zobristKeys[movedPiece.color][movedPiece.piece][toSq]
    }

    //toggles between each side. If its black turns it removes it otherwise its whites turn it adds it
    hash ^= zobristSideToMove // flip turn every move
    return hash
}