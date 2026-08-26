import { describe, it, expect } from 'vitest'
import { minimaxWithStats } from '../minimax.js'
import { createInitialBoard } from '../../engine/boardSetup.js'

// Standard starting position.
const startpos = () => createInitialBoard()

// Kiwipete — dense middlegame position (many captures, checks, castling rights
// on both sides). High branching factor, so plain minimax is only run to depth 4
// here; depth 5 unpruned takes multiple minutes on this position.
const kiwipete = () =>
  createInitialBoard('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'KQkq')

// Sparse K+P endgame — few legal moves per side, so full-depth unpruned search
// stays cheap even at depth 5.
const kpEndgame = () => createInitialBoard('8/8/4k3/8/8/4K3/4P3/8', '-')

describe('minimaxWithStats search invariants', () => {
  describe('startpos', () => {
    it('alpha-beta and plain minimax agree on score (depth 5)', () => {
      const withAB = minimaxWithStats(startpos(), 5, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      const withoutAB = minimaxWithStats(startpos(), 5, true, null, { useAlphaBeta: false, useTT: false, verifyHash: true })
      expect(withAB.result.score).toBe(withoutAB.result.score)
    }, 20000)

    it('TT on and TT off agree on score (depth 5)', () => {
      const withTT = minimaxWithStats(startpos(), 5, true, null, { useAlphaBeta: true, useTT: true, verifyHash: true })
      const withoutTT = minimaxWithStats(startpos(), 5, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      expect(withTT.result.score).toBe(withoutTT.result.score)
    })
  })

  describe('kiwipete', () => {
    it('alpha-beta and plain minimax agree on score (depth 4)', () => {
      const withAB = minimaxWithStats(kiwipete(), 4, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      const withoutAB = minimaxWithStats(kiwipete(), 4, true, null, { useAlphaBeta: false, useTT: false, verifyHash: true })
      expect(withAB.result.score).toBe(withoutAB.result.score)
    }, 20000)

    it('TT on and TT off agree on score (depth 5)', () => {
      const withTT = minimaxWithStats(kiwipete(), 5, true, null, { useAlphaBeta: true, useTT: true, verifyHash: true })
      const withoutTT = minimaxWithStats(kiwipete(), 5, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      expect(withTT.result.score).toBe(withoutTT.result.score)
    }, 20000)
  })

  describe('K+P endgame', () => {
    it('alpha-beta and plain minimax agree on score (depth 5)', () => {
      const withAB = minimaxWithStats(kpEndgame(), 5, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      const withoutAB = minimaxWithStats(kpEndgame(), 5, true, null, { useAlphaBeta: false, useTT: false, verifyHash: true })
      expect(withAB.result.score).toBe(withoutAB.result.score)
    })

    it('TT on and TT off agree on score (depth 5)', () => {
      const withTT = minimaxWithStats(kpEndgame(), 5, true, null, { useAlphaBeta: true, useTT: true, verifyHash: true })
      const withoutTT = minimaxWithStats(kpEndgame(), 5, true, null, { useAlphaBeta: true, useTT: false, verifyHash: true })
      expect(withTT.result.score).toBe(withoutTT.result.score)
    })
  })
})
