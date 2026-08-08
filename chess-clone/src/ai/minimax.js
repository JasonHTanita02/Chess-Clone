import { boardEvaluate } from '../engine/pst.js'
import { findLegalMoves} from '../engine/legalMoves.js'



function getAllMoves(board, color, enPassantTarget){
    
}

export function minimax(board, depth, status, maximizingPlayer, enPassantTarget){
    if (depth === 0 || status !== 'PLAYING') {
        return boardEvaluate(board)
    }

    if (maximizingPlayer){
        let maxEval = -Infinity
        let legalMoves = findLegalMoves(board, 'White', )
    }
}