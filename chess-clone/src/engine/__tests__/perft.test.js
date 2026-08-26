import { describe, it, expect } from 'vitest'
import { perft, perftDivide } from '../perft.js'
import { createInitialBoard } from '../boardSetup.js'


describe('perft', ()=>{
    it('startpos depth 1-4', ()=>{
        const board = createInitialBoard()
        expect(perft(board, 'White', null, 1)).toBe(20)
        expect(perft(board, 'White', null, 2)).toBe(400)
        expect(perft(board, 'White', null, 3)).toBe(8902)
        expect(perft(board, 'White', null, 4)).toBe(197281)
    })
})

describe('kiwipete', ()=>{
    it('kiwipete start position depth 1-4', ()=>{
        const kiwipete = createInitialBoard('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'KQkq')
        expect(perft(kiwipete, 'White', null, 1)).toBe(48)
        expect(perft(kiwipete, 'White', null, 2)).toBe(2039)
        expect(perft(kiwipete, 'White', null, 3)).toBe(97862)
        expect(perft(kiwipete, 'White', null, 4)).toBe(4085603)
    })
})


describe('En passant/pins', () =>{
    it('Positon 3 start position depth 1-4', ()=>{
        const position3 = createInitialBoard('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8', '')
        expect(perft(position3, 'White', null, 1)).toBe(14)
        expect(perft(position3, 'White', null, 2)).toBe(191)
        expect(perft(position3, 'White', null, 3)).toBe(2812)
        expect(perft(position3, 'White', null, 4)).toBe(43238)
    })
})

describe('Position 4', () =>{
    it('Positon 4 start position depth 1-4', ()=>{
        const position4 = createInitialBoard('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1', 'kq')
        expect(perft(position4, 'White', null, 1)).toBe(6)
        expect(perft(position4, 'White', null, 2)).toBe(264)
        expect(perft(position4, 'White', null, 3)).toBe(9467)
        expect(perft(position4, 'White', null, 4)).toBe(422333)
    })
})
describe('Position 4 Mirrored', () =>{
    it('Mirroed Positon 4 start position depth 1-4', ()=>{
        const mirroredPos4 = createInitialBoard('r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R', 'KQ')
        expect(perft(mirroredPos4, 'Black', null, 1)).toBe(6)
        expect(perft(mirroredPos4, 'Black', null, 2)).toBe(264)
        expect(perft(mirroredPos4, 'Black', null, 3)).toBe(9467)
        expect(perft(mirroredPos4, 'Black', null, 4)).toBe(422333)
    })
})
describe('Position 5', () =>{
    it('Position 5 start position depth 1-4', ()=>{
        const pos5 = createInitialBoard('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R', 'KQ')
        expect(perft(pos5, 'White', null, 1)).toBe(44)
        expect(perft(pos5, 'White', null, 2)).toBe(1486)
        expect(perft(pos5, 'White', null, 3)).toBe(62379)
        expect(perft(pos5, 'White', null, 4)).toBe(2103487)
    })
})

describe('perftDivide', () => {
    it('per-move breakdown sums to the same total as perft, and matches known root moves', () => {
        const board = createInitialBoard()
        const { divide, total } = perftDivide(board, 'White', null, 3)

        expect(total).toBe(perft(board, 'White', null, 3))
        expect(Object.keys(divide).length).toBe(20) // 20 legal root moves from the startpos
        expect(divide['e2e4']).toBe(600)
        expect(divide['g1f3']).toBe(440)
    })
})

describe('Position 6', () =>{
    it('Position 6 start position depth 1-4', ()=>{
        const pos6 = createInitialBoard('r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1', '')
        expect(perft(pos6, 'White', null, 1)).toBe(46)
        expect(perft(pos6, 'White', null, 2)).toBe(2079)
        expect(perft(pos6, 'White', null, 3)).toBe(89890)
        expect(perft(pos6, 'White', null, 4)).toBe(3894594)
    })
})