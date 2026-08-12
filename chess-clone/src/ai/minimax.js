import { boardEvaluate } from '../engine/pst.js'
import { findLegalMoves} from '../engine/legalMoves.js'
import { findKing, isKingInCheck, getPinnedSquares } from '../engine/check.js'
import {makeMoveInPlace, unmakeMove} from '../engine/moveMutation.js'

function getAllMoves(board, color, enPassantTarget){
    const kingPos = findKing(board, color)
    const kingInCheck = isKingInCheck(board, color, kingPos)
    const pinnedSquares = getPinnedSquares(board, color, kingPos.row, kingPos.col)
    const precomputed = {kingPos, kingInCheck, pinnedSquares}

    const allMoves = []

    for (let r = 0; r < 8; r++){
        for (let c = 0; c < 8; c++){
            const piece = board[r][c]
            if (piece && piece.color === color){
                const moves = findLegalMoves(board, color, r, c, enPassantTarget, precomputed)
                for (const move of moves){
                    allMoves.push({
                        from: {row: r, col: c},
                        to: {row: move.row, col: move.col},
                        isEnPassant: move.isEnPassant || false
                    })
                }
            }
        }
    }
    return allMoves
}



function nextEnPassantTarget(board, move){
    const piece = board[move.from.row][move.from.col]
    if (piece.piece === 'pawn' && Math.abs(move.to.row - move.from.row) === 2){
        return {
            row: (move.from.row + move.to.row) / 2,
            col: move.to.col
        }
    }
    return null
}


export function minimax(board, depth, maximizingPlayer, enPassantTarget, alpha = -Infinity, beta = Infinity){
    if (depth === 0) {
        return {score: boardEvaluate(board), move:null}
    }
    
    const currentTurn = maximizingPlayer ? 'White' : 'Black';
    const legalMoves = getAllMoves(board, currentTurn, enPassantTarget);


    // Terminal state check (Checkmate / Stalemate)
    if (legalMoves.length === 0) {
        const kingPos = findKing(board, currentTurn)
        const inCheck = isKingInCheck(board, currentTurn, kingPos)
        const score = inCheck ? (maximizingPlayer ? -99999 - depth : 99999 + depth): 0
        return { score, move: null }
    }
    let bestMove = null
    if (maximizingPlayer) {
        let maxEval = -Infinity;

        for (const move of legalMoves) {

            const nextTarget = nextEnPassantTarget(board, move) // compute BEFORE mutating

            // 1. Mutate board in place
            const undoInfo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col)

            // 2. Recurse down search tree
            const result = minimax(board, depth - 1, false, move.isEnPassant);

            // 3. Unmake move to reset board state for next iteration
            unmakeMove(board, undoInfo);

            // 4. Compare evaluations
            if (result.score > maxEval) {
                maxEval = result.score;
                bestMove = move;
            }
            // 5. Update Alpha
            alpha = Math.max(alpha, result.score);

            // 6. Prune branch (Beta Cutoff)
            if (beta <= alpha) {
                break; // Skip evaluating remaining legal moves for White
            }
        }
        return {
            score: maxEval,
            move: bestMove
        }

    } else {
        let minEval = Infinity;

        for (const move of legalMoves) {

            const nextTarget = nextEnPassantTarget(board, move) // compute BEFORE mutating

            // 1. Mutate board in place
            const undoInfo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col);

            // 2. Recurse down search tree
            const result = minimax(board, depth - 1, true, move.isEnPassant);

            // 3. Unmake move to reset board state for next iteration
            unmakeMove(board, undoInfo);

            // 4. Compare evaluations
            if (result.score < minEval) {
                minEval = result.score;
                bestMove = move;
            }

            beta = Math.min(beta, result.score);

            // 6. Prune branch (Alpha Cutoff)
            if (beta <= alpha) {
                break; // Skip evaluating remaining legal moves for Black
            }
        }
        return {
            score: minEval,
            move: bestMove
        }
    }
}


// export function getAiMoveWithTimeLimit(board, maxTimeMs = 100) {
//     const startTime = Date.now();
//     let bestMove = null;

//     try {
//         // Incrementally search deeper until time runs out
//         for (let depth = 1; depth <= 30; depth++) {
//             // Check if we already spent over the limit before starting a deeper search
//             if (Date.now() - startTime >= maxTimeMs) break;

//             const result = minimax(board, depth, ...);
//             bestMove = result.move; // Save the complete search result from this depth
//         }
//     } catch (e) {
//         if (e.message !== "TIMEOUT") throw e;
//         // If timed out mid-depth, bestMove still holds the completed result from depth-1!
//     }

//     return bestMove;
// }