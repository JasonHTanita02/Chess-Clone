import { describe, it, expect } from 'vitest'
import { isInsufficientMaterial } from '../draw.js'
import { createInitialBoard } from '../boardSetup.js'
import { createInitialGameState, makeMove } from '../gameState.js'

describe('isInsufficientMaterial', () => {
  const cases = [
    { name: 'K vs K', fen: '4k3/8/8/8/8/8/8/4K3', expected: true },
    { name: 'K+B vs K', fen: '4k3/8/8/8/8/8/8/2B1K3', expected: true },
    { name: 'K+N vs K', fen: '4k3/8/8/8/8/8/8/1N2K3', expected: true },
    { name: 'K vs K+N (black minor)', fen: '1n2k3/8/8/8/8/8/8/4K3', expected: true },
    { name: 'K+N vs K+B (two minors)', fen: '2b1k3/8/8/8/8/8/8/1N2K3', expected: false },
    { name: 'K+N+N vs K (mate possible)', fen: '4k3/8/8/8/8/8/8/1N2KN2', expected: false },
    { name: 'K+P vs K', fen: '4k3/8/8/8/8/8/4P3/4K3', expected: false },
    { name: 'K+R vs K', fen: '4k3/8/8/8/8/8/8/R3K3', expected: false },
    { name: 'K+Q vs K', fen: '4k3/8/8/8/8/8/8/3QK3', expected: false },
  ]

  for (const { name, fen, expected } of cases) {
    it(`${name} → ${expected}`, () => {
      expect(isInsufficientMaterial(createInitialBoard(fen, '-'))).toBe(expected)
    })
  }
})

describe('game status after a move', () => {
  it('capturing the last pawn into K+B vs K ends the game as DRAW_INSUFFICIENT', () => {
    // White Ba1 takes the lone black pawn on b2
    const state = createInitialGameState('k7/8/8/8/8/8/1p6/B5K1 w - - 0 1')
    const { nextState } = makeMove(state, { row: 7, col: 0 }, { row: 6, col: 1 })
    expect(nextState.status).toBe('DRAW_INSUFFICIENT')
  })

  it('capturing into K+R vs K keeps playing', () => {
    // White Ra1 takes the lone black pawn on a2
    const state = createInitialGameState('k7/8/8/8/8/8/p7/R5K1 w - - 0 1')
    const { nextState } = makeMove(state, { row: 7, col: 0 }, { row: 6, col: 0 })
    expect(nextState.status).toBe('PLAYING')
  })
})
