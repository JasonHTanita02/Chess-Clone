


const pieceValues = {
    pawn: 100,
    knight: 320,
    bishop: 330,
    rook: 500,
    queen: 900,
    king: 20000,
}

const PST = {
    pawn: [
        [  0,   0,   0,   0,   0,   0,   0,   0],
        [ 50,  50,  50,  50,  50,  50,  50,  50],
        [ 10,  10,  20,  30,  30,  20,  10,  10],
        [  5,   5,  10,  25,  25,  10,   5,   5],
        [  0,   0,   0,  20,  20,   0,   0,   0],
        [  5,  -5, -10,   0,   0, -10,  -5,   5],
        [  5,  10,  10, -20, -20,  10,  10,   5],
        [  0,   0,   0,   0,   0,   0,   0,   0]
    ],
    knight: [
        [-50, -40, -30, -30, -30, -30, -40, -50],
        [-40, -20,   0,   0,   0,   0, -20, -40],
        [-30,   0,  10,  15,  15,  10,   0, -30],
        [-30,   5,  15,  20,  20,  15,   5, -30],
        [-30,   0,  15,  20,  20,  15,   0, -30],
        [-30,   5,  10,  15,  15,  10,   5, -30],
        [-40, -20,   0,   5,   5,   0, -20, -40],
        [-50, -40, -30, -30, -30, -30, -40, -50]
    ],
    bishop: [
        [-20, -10, -10, -10, -10, -10, -10, -20],
        [-10,   0,   0,   0,   0,   0,   0, -10],
        [-10,   0,   5,  10,  10,   5,   0, -10],
        [-10,   5,   5,  10,  10,   5,   5, -10],
        [-10,   0,  10,  10,  10,  10,   0, -10],
        [-10,  10,  10,  10,  10,  10,  10, -10],
        [-10,   5,   0,   0,   0,   0,   5, -10],
        [-20, -10, -10, -10, -10, -10, -10, -20]
    ],
    rook: [
        [  0,   0,   0,   0,   0,   0,   0,   0],
        [  5,  10,  10,  10,  10,  10,  10,   5],
        [ -5,   0,   0,   0,   0,   0,   0,  -5],
        [ -5,   0,   0,   0,   0,   0,   0,  -5],
        [ -5,   0,   0,   0,   0,   0,   0,  -5],
        [ -5,   0,   0,   0,   0,   0,   0,  -5],
        [ -5,   0,   0,   0,   0,   0,   0,  -5],
        [  0,   0,   0,   5,   5,   0,   0,   0]
    ], 
    queen: [
        [-20, -10, -10,  -5,  -5, -10, -10, -20],
        [-10,   0,   0,   0,   0,   0,   0, -10],
        [-10,   0,   5,   5,   5,   5,   0, -10],
        [ -5,   0,   5,   5,   5,   5,   0,  -5],
        [  0,   0,   5,   5,   5,   5,   0,  -5],
        [-10,   5,   5,   5,   5,   5,   0, -10],
        [-10,   0,   5,   0,   0,   0,   0, -10],
        [-20, -10, -10,  -5,  -5, -10, -10, -20]
    ],
    kingMid: [
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-20, -30, -30, -40, -40, -30, -30, -20],
        [-10, -20, -20, -20, -20, -20, -20, -10],
        [ 20,  20,   0,   0,   0,   0,  20,  20],
        [ 20,  30,  10,   0,   0,  10,  30,  20]
    ],
    kingEnd: [
        [-50, -40, -30, -20, -20, -30, -40, -50],
        [-30, -20, -10,   0,   0, -10, -20, -30],
        [-30, -10,  20,  30,  30,  20, -10, -30],
        [-30, -10,  30,  40,  40,  30, -10, -30],
        [-30, -10,  30,  40,  40,  30, -10, -30],
        [-30, -10,  20,  30,  30,  20, -10, -30],
        [-30, -30,   0,   0,   0,   0, -30, -30],
        [-50, -30, -30, -30, -30, -30, -30, -50]
    ]
}

function getKingPstValue(r, c, phase) {
    const midVal = PST.kingMid[r][c]
    const endVal = PST.kingEnd[r][c]
    
    // Max non-pawn phase score is 24 (4 knights/bishops * 1 + 4 rooks * 2 + 2 queens * 4)
    const phaseFactor = Math.min(phase, 24) / 24
    
    return Math.round(midVal * phaseFactor + endVal * (1 - phaseFactor))
}

export function boardEvaluate(board) {
    let white = 0
    let black = 0
    let phase = 0

    // Store King positions so we can evaluate them after computing phase
    let whiteKingPos = null
    let blackKingPos = null

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c]
            if (!piece) {
                continue
            }
            // Add phase weight for non-pawn, non-king pieces
            if (piece.piece === 'knight' || piece.piece === 'bishop') phase += 1
            else if (piece.piece === 'rook') phase += 2
            else if (piece.piece === 'queen') phase += 4

            if (piece.color === 'White') {
                if (piece.piece !== 'king') {
                    white += pieceValues[piece.piece] + PST[piece.piece][r][c]
                } else {
                    whiteKingPos = { r, c }
                }
            } else {
                const blackRow = 7 - r
                if (piece.piece !== 'king') {
                    black += pieceValues[piece.piece] + PST[piece.piece][blackRow][c]
                } else {
                    blackKingPos = { r: blackRow, c }
                }
            }
        }
    }

    // Evaluate Kings now that total phase is known (Single pass complete!)
    if (whiteKingPos) {
        white += pieceValues.king + getKingPstValue(whiteKingPos.r, whiteKingPos.c, phase)
    }
    if (blackKingPos) {
        black += pieceValues.king + getKingPstValue(blackKingPos.r, blackKingPos.c, phase)
    }

    return white - black
}


