const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']
const COLORS = ['White', 'Black']

function random32() {
    // Two 16-bit random chunks combined, avoids JS float precision issues
    return (Math.floor(Math.random() * 0xFFFF) << 16) | Math.floor(Math.random() * 0xFFFF)
}


export const zobristKeys = {}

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


export function computeInitialHash(board, sideToMove) {
    let hash = 0
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c]
            if (piece) {
                const sq = r * 8 + c
                hash ^= zobristKeys[piece.color][piece.piece][sq]
            }
        }
    }
    if (sideToMove === 'Black') hash ^= zobristSideToMove
    return hash
}


export function updateHashForMove(hash, undo) {
    const { movedPiece, fromRow, fromCol, capturedPiece, capturedRow, capturedCol, promoted } = undo
    const fromSq = fromRow * 8 + fromCol

    //step 1 remove mover from origin square
    hash ^= zobristKeys[movedPiece.color][undo.promoted ? 'pawn' : movedPiece.piece][fromSq]

    // remove captured piece, if any
    if (capturedPiece) {
        const capSq = capturedRow * 8 + capturedCol
        hash ^= zobristKeys[capturedPiece.color][capturedPiece.piece][capSq]
    }

    //Castling moves two pieces
    //step 1 already removed king from its moved spot
    if (undo.isCastle) {
        const { kingToCol, rook, rookFromCol, rookToCol } = undo
        const toSq = fromRow * 8 + kingToCol
        hash ^= zobristKeys[movedPiece.color][movedPiece.piece][toSq] // move king back
        hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookFromCol] // rook leaves
        hash ^= zobristKeys[rook.color]['rook'][fromRow * 8 + rookToCol] // rook lands
    } else {
        //normal move / promotion case
        const toSq = undo.toRow * 8 + undo.toCol
        // place mover at destination — 'queen' if promoted, else original type
        hash ^= zobristKeys[movedPiece.color][promoted ? 'queen' : movedPiece.piece][toSq]
    }

    //toggles between each side. If its black turns it removes it otherwise its whites turn it adds it
    hash ^= zobristSideToMove // flip turn every move
    return hash
}