const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']
const COLORS = ['White', 'Black']
const PIECE_INDEX = {
    pawn: 0,
    knight: 1,
    bishop: 2,
    rook: 3,
    queen: 4,
    king: 5
}


const KEY_HI = new Uint32Array(2 * 6 * 64) // 2 colors, 6 pieces, 64 squares
const KEY_LOW = new Uint32Array(2 * 6 * 64) // 768 indexes


function makeSplitmix32(seed) {
  let state = seed >>> 0
  return function () {
    state = (state + 0x9e3779b9) >>> 0 
    let z = state
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad) //these two mixes the values up
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97)
    z = (z ^ (z >>> 15)) >>> 0
    return z
  }
}

const rng = makeSplitmix32(0xC0FFEE)  // any fixed constant — just never change it once keys matter
function random32() {
  return rng()
}


export const enPassantKeys = {
    0: {
        key_hi: random32(),
        key_low: random32()
    },
    1:{
        key_hi: random32(),
        key_low: random32()
    },
    2: {
        key_hi: random32(),
        key_low: random32()
    },
    3: {
        key_hi: random32(),
        key_low: random32()
    },
    4: {
        key_hi: random32(),
        key_low: random32()
    },
    5: {
        key_hi: random32(),
        key_low: random32()
    },
    6: {
        key_hi: random32(),
        key_low: random32()
    },
    7: {
        key_hi: random32(),
        key_low: random32()
    }
}
export const castlingKeys = {
    whiteKingSide: {
        key_hi: random32(),
        key_low: random32()
    },
    whiteQueenSide: {
        key_hi: random32(),
        key_low: random32()
    },
    blackKingSide: {
        key_hi: random32(),
        key_low: random32()
    },
    blackQueenSide: {
        key_hi: random32(),
        key_low: random32()
    }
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


for (const color of COLORS){
    const colorIDX = color === 'White' ? 0 : 1
    for (const piece of PIECES){
        const pieceIDX = PIECE_INDEX[piece]
        for (let sq = 0; sq < 64; sq++){
            KEY_HI[(colorIDX * 6 + pieceIDX) * 64 + sq] = random32()
            KEY_LOW[(colorIDX * 6 + pieceIDX) * 64 + sq] = random32()
        }
    }
}

export const zobristSideToMove = {
        key_hi: random32(),
        key_low: random32()
    } 


export function updateCastlingHash(hash_high, hash_low, before, after){
    if (before.whiteKingSide !== after.whiteKingSide){
        hash_high ^= castlingKeys.whiteKingSide.key_hi
        hash_low ^= castlingKeys.whiteKingSide.key_low
    }
    if (before.whiteQueenSide !== after.whiteQueenSide){
        hash_high ^= castlingKeys.whiteQueenSide.key_hi
        hash_low ^= castlingKeys.whiteQueenSide.key_low
    } 
    if (before.blackKingSide !== after.blackKingSide){
        hash_high ^= castlingKeys.blackKingSide.key_hi
        hash_low ^= castlingKeys.blackKingSide.key_low
    }
    if (before.blackQueenSide !== after.blackQueenSide){
        hash_high ^= castlingKeys.blackQueenSide.key_hi
        hash_low ^= castlingKeys.blackQueenSide.key_low
    }

    return {
        hash_high, hash_low
    }
}

export function computeInitialHash(board, sideToMove, enPassantTarget) {
    //This computes the pieces and side to move. 
    let hash_high = 0
    let hash_low = 0
    //Hashes all pieces
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c]
            if (piece) {
                const colorIDX = piece.color === 'White' ? 0 : 1
                const pieceIDX = PIECE_INDEX[piece.piece]
                const sq = r * 8 + c
                hash_high ^= KEY_HI[(colorIDX * 6 + pieceIDX) * 64 + sq]
                hash_low ^= KEY_LOW[(colorIDX * 6 + pieceIDX) * 64 + sq]
            }
        }
    }
    //Hashes turn
    if (sideToMove === 'Black') {
        hash_high ^= zobristSideToMove.key_hi
        hash_low ^= zobristSideToMove.key_low
    }
    const rights = zobristCastlingRights(board)

    //Hashes castling rights
    if (rights.whiteKingSide){
        hash_high ^= castlingKeys.whiteKingSide.key_hi
        hash_low ^= castlingKeys.whiteKingSide.key_low
    } 
    if (rights.whiteQueenSide){
        hash_high ^= castlingKeys.whiteQueenSide.key_hi
        hash_low ^= castlingKeys.whiteQueenSide.key_low
    } 
    if (rights.blackKingSide){
        hash_high ^= castlingKeys.blackKingSide.key_hi
        hash_low ^= castlingKeys.blackKingSide.key_low
    } 
    if (rights.blackQueenSide) {
        hash_high ^= castlingKeys.blackQueenSide.key_hi
        hash_low ^= castlingKeys.blackQueenSide.key_low
    }

    //Hashes enPassant
    if(enPassantTarget){
        hash_high ^= enPassantKeys[enPassantTarget.col].key_hi
        hash_low ^= enPassantKeys[enPassantTarget.col].key_low
    }
    return {
        hash_high, hash_low
    }
}



export function updateHashForMove(hash_high, hash_low, undo, prevEnPassantCol) {
    const { movedPiece, fromRow, fromCol, toRow, toCol, capturedPiece, capturedRow, capturedCol, promoted } = undo
    const fromSq = fromRow * 8 + fromCol

    //step 1 remove mover from origin square
    const colorIDX = movedPiece.color === 'White' ? 0 : 1
    const piece = undo.promoted ? 'pawn' : movedPiece.piece
    const pieceIDX = PIECE_INDEX[piece]
    hash_high ^= KEY_HI[(colorIDX * 6 + pieceIDX) * 64 + fromSq]
    hash_low ^= KEY_LOW[(colorIDX * 6 + pieceIDX) * 64 + fromSq]

    // hash ^= zobristKeys[movedPiece.color][undo.promoted ? 'pawn' : movedPiece.piece][fromSq]

    // remove captured piece, if any
    if (capturedPiece) {
        const capSq = capturedRow * 8 + capturedCol
        const capturedColorIDX = capturedPiece.color === 'White' ? 0 : 1
        const capturedPieceIDX = PIECE_INDEX[capturedPiece.piece]
        hash_high ^= KEY_HI[(capturedColorIDX * 6 + capturedPieceIDX) * 64 + capSq]
        hash_low ^= KEY_LOW[(capturedColorIDX * 6 + capturedPieceIDX) * 64 + capSq]
    }

    // Clear whatever en passant target existed BEFORE this move — it's stale after one ply no matter what
    if (prevEnPassantCol !== null && prevEnPassantCol !== undefined){
        hash_high ^= enPassantKeys[prevEnPassantCol].key_hi
        hash_low ^= enPassantKeys[prevEnPassantCol].key_low
        // hash ^= enPassantKeys[prevEnPassantCol]
    }

    if (movedPiece.piece === 'pawn' && fromCol === toCol && Math.abs(toRow - fromRow) === 2){
        hash_high ^= enPassantKeys[toCol].key_hi
        hash_low ^= enPassantKeys[toCol].key_low
        // hash ^= enPassantKeys[toCol]
    }


    //Castling moves two pieces
    //step 1 already removed king from its moved spot
    if (undo.isCastle) {
        const { kingToCol, rook, rookFromCol, rookToCol } = undo
        const rookColorIDX = rook.color === 'White' ? 0 : 1
        const toSq = fromRow * 8 + kingToCol
        hash_high ^= KEY_HI[(colorIDX * 6 + PIECE_INDEX[movedPiece.piece]) * 64 + toSq]
        hash_low ^= KEY_LOW[(colorIDX * 6 + PIECE_INDEX[movedPiece.piece]) * 64 + toSq]
        // hash ^= zobristKeys[movedPiece.color][movedPiece.piece][toSq] // move king back

        const rookFromColIDX = fromRow * 8 + rookFromCol
        hash_high ^= KEY_HI[(rookColorIDX * 6 + PIECE_INDEX['rook']) * 64 + rookFromColIDX]
        hash_low ^= KEY_LOW[(rookColorIDX * 6 + PIECE_INDEX['rook']) * 64 + rookFromColIDX]
        // hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookFromCol] // rook leaves

        const rookToColIDX = fromRow * 8 + rookToCol

        hash_high ^= KEY_HI[(rookColorIDX * 6 + PIECE_INDEX['rook']) * 64 + rookToColIDX]
        hash_low ^= KEY_LOW[(rookColorIDX * 6 + PIECE_INDEX['rook']) * 64 + rookToColIDX]
        // hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookToCol] // rook lands
    }else {
        //normal move / promotion case
        const toSq = undo.toRow * 8 + undo.toCol
        // movedPiece.piece already reflects the promoted type here — makeMoveInPlace
        // mutated it in place before this runs, for whichever piece was actually chosen
        hash_high ^= KEY_HI[(colorIDX * 6 + PIECE_INDEX[movedPiece.piece]) * 64 + toSq]
        hash_low ^= KEY_LOW[(colorIDX * 6 + PIECE_INDEX[movedPiece.piece]) * 64 + toSq]
        // hash ^= zobristKeys[movedPiece.color][movedPiece.piece][toSq]
    }

    //toggles between each side. If its black turns it removes it otherwise its whites turn it adds it
    hash_high ^= zobristSideToMove.key_hi
    hash_low ^= zobristSideToMove.key_low
    // hash ^= zobristSideToMove // flip turn every move
    return {
        hash_high, hash_low
    }
}