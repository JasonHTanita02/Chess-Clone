import { describe, it, expect } from 'vitest'
import { perft } from '../perft.js'
import { createInitialBoard } from '../boardSetup.js'

// Depth-5 perft, run separately from the fast default suite via `npm run test:deep`.
// Reference values verified against both the chessprogramming.org wiki and
// Stockfish's own tests/perft.sh, cross-checked to agree before being used here.

describe('deep perft (depth 5)', () => {
    it('startpos', () => {
        const board = createInitialBoard()
        expect(perft(board, 'White', null, 5)).toBe(4865609)
    }, 30000)

    it('kiwipete', () => {
        const board = createInitialBoard('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'KQkq')
        expect(perft(board, 'White', null, 5)).toBe(193690690)
    }, 30000)

    it('Position 3 (en passant/pins)', () => {
        const board = createInitialBoard('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8', '')
        expect(perft(board, 'White', null, 5)).toBe(674624)
    }, 30000)

    it('Position 4', () => {
        const board = createInitialBoard('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1', 'kq')
        expect(perft(board, 'White', null, 5)).toBe(15833292)
    }, 30000)

    it('Position 5', () => {
        // Known failing as of this writing: engine computes 89928561, short by 12633.
        // Passes depth 1-4 (see perft.test.js) — this bug only manifests at depth 5.
        const board = createInitialBoard('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R', 'KQ')
        expect(perft(board, 'White', null, 5)).toBe(89941194)
    }, 30000)

    it('Position 6', () => {
        const board = createInitialBoard('r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1', '')
        expect(perft(board, 'White', null, 5)).toBe(164075551)
    }, 30000)
})
