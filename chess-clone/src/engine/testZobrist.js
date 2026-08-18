import { createInitialBoard } from './boardSetup.js'
import { makeMoveInPlace } from './moveMutation.js'
import { computeInitialHash, updateHashForMove, updateCastlingHash, zobristCastlingRights } from './zobrist.js'

function nextEnPassantTarget(board, move) {
    const piece = board[move.from.row][move.from.col]
    if (piece.piece === 'pawn' && Math.abs(move.to.row - move.from.row) === 2) {
        return { row: (move.from.row + move.to.row) / 2, col: move.to.col }
    }
    return null
}

// Applies one move, returns the updated hash and the new en passant target
function applyMoveAndHash(board, move, hash, currentTarget) {
    const epTarget = nextEnPassantTarget(board, move)
    const prevEnPassantCol = currentTarget ? currentTarget.col : null

    const rightsBefore = zobristCastlingRights(board)
    const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col)
    const rightsAfter = zobristCastlingRights(board)

    let newHash = updateHashForMove(hash, undo, prevEnPassantCol)
    newHash = updateCastlingHash(newHash, rightsBefore, rightsAfter)
    return { newHash, newTarget: epTarget }
}

function runSequence(label, moves) {
    const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
    const board = createInitialBoard(FEN, 'KQkq')

    let hash = computeInitialHash(board, 'White')
    let target = null

    for (const move of moves) {
        const result = applyMoveAndHash(board, move, hash, target)
        hash = result.newHash
        target = result.newTarget
    }

    console.log(`${label} final hash:`, hash.toString(16))
    return { hash, board }
}

// e4 (White), e5 (Black), Nf3 (White) — sequence A
const seqA = [
    { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } }, // e2-e4
    { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }, // e7-e5
    { from: { row: 7, col: 6 }, to: { row: 5, col: 5 } }, // g1-f3 (Nf3)
]

// Nf3 (White), e5 (Black), e4 (White) — sequence B, different order, same final position
const seqB = [
    { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }, // e7-e5
    { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } }, // e2-e4
    { from: { row: 7, col: 6 }, to: { row: 5, col: 5 } }, // g1-f3 (Nf3)

]

const resultA = runSequence('Sequence A (e4, e5, Nf3)', seqA)
const resultB = runSequence('Sequence B (Nf3, e5, e4)', seqB)

console.log('Hashes match:', resultA.hash === resultB.hash)

// Cross-check against a from-scratch recompute of the final board
// (side to move after 3 plies, starting White: White, Black, White moved → Black to move next)
const recomputed = computeInitialHash(resultA.board, 'Black')
console.log('Incremental vs from-scratch recompute match:', resultA.hash === recomputed)