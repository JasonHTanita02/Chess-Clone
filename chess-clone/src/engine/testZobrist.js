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
function applyMoveAndHash(board, move, hashHigh, hashLow, currentTarget) {
    const epTarget = nextEnPassantTarget(board, move)
    const prevEnPassantCol = currentTarget ? currentTarget.col : null

    const rightsBefore = zobristCastlingRights(board)
    const undo = makeMoveInPlace(board, move.from.row, move.from.col, move.to.row, move.to.col)
    const rightsAfter = zobristCastlingRights(board)

    const afterMove = updateHashForMove(hashHigh, hashLow, undo, prevEnPassantCol)
    const afterCastling = updateCastlingHash(afterMove.hash_high, afterMove.hash_low, rightsBefore, rightsAfter)
    return { newHashHigh: afterCastling.hash_high, newHashLow: afterCastling.hash_low, newTarget: epTarget }
}

function runSequence(label, moves) {
    const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
    const board = createInitialBoard(FEN, 'KQkq')

    let { hash_high: hashHigh, hash_low: hashLow } = computeInitialHash(board, 'White', null)
    let target = null

    for (const move of moves) {
        const result = applyMoveAndHash(board, move, hashHigh, hashLow, target)
        hashHigh = result.newHashHigh
        hashLow = result.newHashLow
        target = result.newTarget
    }

    console.log(`${label} final hash:`, hashHigh.toString(16), hashLow.toString(16))
    return { hashHigh, hashLow, board, target }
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

console.log('Hashes match:', resultA.hashHigh === resultB.hashHigh && resultA.hashLow === resultB.hashLow)

// Cross-check against a from-scratch recompute of the final board
// (side to move after 3 plies, starting White: White, Black, White moved → Black to move next)
const recomputed = computeInitialHash(resultA.board, 'Black', resultA.target)
console.log('Incremental vs from-scratch recompute match:', resultA.hashHigh === recomputed.hash_high && resultA.hashLow === recomputed.hash_low)

// Sequences C/D end on a double pawn push (e7-e5), so an en-passant key is
// still live in the final hash. seqA/seqB above both end on the quiet Nf3,
// so neither ever exercises the ep-key path in computeInitialHash — this is
// the case that previously passed the incremental/from-scratch check by
// accident while bug #2 (missing ep XOR in computeInitialHash) was still live.
const seqC = [
    { from: { row: 7, col: 6 }, to: { row: 5, col: 5 } }, // g1-f3 (Nf3)
    { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } }, // e2-e4
    { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }, // e7-e5
]

// Same three moves, first two swapped — same final position, still ending on e7-e5.
const seqD = [
    { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } }, // e2-e4
    { from: { row: 7, col: 6 }, to: { row: 5, col: 5 } }, // g1-f3 (Nf3)
    { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }, // e7-e5
]

const resultC = runSequence('Sequence C (Nf3, e4, e5) — ends on double push', seqC)
const resultD = runSequence('Sequence D (e4, Nf3, e5) — ends on double push', seqD)

console.log('EP-ending hashes match:', resultC.hashHigh === resultD.hashHigh && resultC.hashLow === resultD.hashLow)

const recomputedEp = computeInitialHash(resultC.board, 'Black', resultC.target)
console.log('EP-ending incremental vs from-scratch recompute match:', resultC.hashHigh === recomputedEp.hash_high && resultC.hashLow === recomputedEp.hash_low)
