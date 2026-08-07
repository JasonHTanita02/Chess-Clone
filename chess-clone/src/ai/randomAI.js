import {findLegalMoves} from '../engine/legalMoves.js'

export function randomAI(board, color, enPassantTarget){
    const allLegalMoves = []
    for (let r = 0; r <= 7; r++){
        for (let c = 0; c <= 7; c++){
            const piece = board[r][c]

            if (piece && piece.color === color){
                const validMoves = findLegalMoves(board, color, r, c, enPassantTarget)
                
                for (const move of validMoves){
                    allLegalMoves.push({
                        from: {row: r, col: c},
                        to: {row: move.row, col: move.col}
                    })
                }
            }
        }
    }
    if (allLegalMoves.length === 0){
        return null;
    }
    const randomIndex = Math.floor(Math.random() * allLegalMoves.length);
    return allLegalMoves[randomIndex];
}