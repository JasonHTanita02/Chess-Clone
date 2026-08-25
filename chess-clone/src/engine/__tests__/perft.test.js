import { describe, it, expect } from 'vitest'
import { perft } from '../perft.js'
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