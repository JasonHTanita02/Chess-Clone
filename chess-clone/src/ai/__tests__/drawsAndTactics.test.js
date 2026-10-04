import { describe, it, expect } from 'vitest'
import { minimaxWithStats } from '../minimax.js'
import { createInitialGameState, makeMove } from '../../engine/gameState.js'
import { findLegalMoves } from '../../engine/legalMoves.js'
import { computeInitialHash } from '../../engine/zobrist.js'

// --- helpers ---

const hashKey = state => {
  const { hash_high, hash_low } = computeInitialHash(state.board, state.currentTurn, state.enPassantTarget)
  return `${hash_high}|${hash_low}`
}

function legalMoves(state) {
  const moves = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = state.board[r][c]
      if (!piece || piece.color !== state.currentTurn) continue
      for (const m of findLegalMoves(state.board, state.currentTurn, r, c, state.enPassantTarget)) {
        moves.push({ from: { row: r, col: c }, to: { row: m.row, col: m.col } })
      }
    }
  }
  return moves
}

const childKey = (state, move) => hashKey(makeMove(state, move.from, move.to).nextState)

function search(state, depth, options = {}) {
  return minimaxWithStats(state.board, depth, state.currentTurn === 'White', state.enPassantTarget, {
    verifyHash: true,
    halfMoveClock: state.halfMoveClock,
    ...options,
  }).result
}

const sameMove = (a, b) =>
  a.from.row === b.from.row && a.from.col === b.from.col && a.to.row === b.to.row && a.to.col === b.to.col

// K+Q vs K, no mate within the search horizon used below
const KQK_WHITE = '7k/8/8/8/Q7/8/8/4K3 w - - 0 1'
const KQK_BLACK = '7k/8/8/8/Q7/8/8/4K3 b - - 0 1'

// --- repetition ---

describe('repetition detection in search', () => {
  it('scores 0 when every move repeats a game position', () => {
    const state = createInitialGameState(KQK_WHITE)
    const gameHashes = legalMoves(state).map(m => childKey(state, m))

    expect(search(state, 2).score).toBeGreaterThan(500)
    expect(search(state, 2, { gameHashes }).score).toBe(0)
  })

  it('the winning side avoids a move that repeats', () => {
    const state = createInitialGameState(KQK_WHITE)
    const best = search(state, 3).move

    const result = search(state, 3, { gameHashes: [childKey(state, best)] })
    expect(sameMove(result.move, best)).toBe(false)
    expect(result.score).toBeGreaterThan(500)
  })

  it('the losing side steers into a repetition', () => {
    const state = createInitialGameState(KQK_BLACK)
    const target = legalMoves(state)[0]

    const result = search(state, 2, { gameHashes: [childKey(state, target)] })
    expect(sameMove(result.move, target)).toBe(true)
    expect(result.score).toBe(0)
  })
})

// --- fifty-move rule ---

describe('fifty-move rule in search', () => {
  it('scores 0 when the next quiet move reaches 100 halfmoves', () => {
    const fresh = createInitialGameState(KQK_WHITE)
    const nearLimit = createInitialGameState('7k/8/8/8/Q7/8/8/4K3 w - - 99 60')

    expect(search(fresh, 2).score).toBeGreaterThan(500)
    expect(search(nearLimit, 2).score).toBe(0)
  })

  it('a capture resets the clock, so it still scores', () => {
    // White Qd1 can take the undefended rook on d5; every other move hits halfmove 100
    const state = createInitialGameState('k7/8/8/3r4/8/8/8/3Q2K1 w - - 99 60')
    const result = search(state, 1)

    expect(result.move).toMatchObject({ from: { row: 7, col: 3 }, to: { row: 3, col: 3 } })
    expect(result.score).toBeGreaterThan(500)
  })
})

// --- insufficient material ---

describe('insufficient material in search', () => {
  it('the side ahead does not trade into K+N vs K', () => {
    // White Nb4 can take the last black pawn on a6, but that leaves K+N vs K (dead draw)
    const state = createInitialGameState('k7/8/p7/8/1N6/8/8/6K1 w - - 0 1')
    const result = search(state, 2)

    expect(result.move).not.toMatchObject({ from: { row: 4, col: 1 }, to: { row: 2, col: 0 } })
    expect(result.score).toBeGreaterThan(0)
  })
})

// --- quiescence ---

describe('quiescence tactics', () => {
  it('takes a hanging queen', () => {
    // White Rd1 can take the undefended queen on d5
    const state = createInitialGameState('k7/8/8/3q4/8/8/8/3R2K1 w - - 0 1')
    expect(search(state, 1).move).toMatchObject({ from: { row: 7, col: 3 }, to: { row: 3, col: 3 } })
  })

  it('does not grab a pawn that is defended by a pawn (depth 1)', () => {
    // Qxd5 wins a pawn at the leaf, but ...cxd5 loses the queen. Only quiescence sees the recapture.
    const state = createInitialGameState('k7/8/2p5/3p4/8/8/8/3Q2K1 w - - 0 1')
    expect(search(state, 1).move).not.toMatchObject({ from: { row: 7, col: 3 }, to: { row: 3, col: 3 } })
  })
})

// --- endgame conversion (A3 + A4 together) ---

describe('converting won endgames', () => {
  // Plays both sides at depth 6, building gameHashes the same way board.jsx does
  function playOut(fen, maxPlies = 150) {
    const history = [createInitialGameState(fen)]
    while (history.length <= maxPlies) {
      const state = history.at(-1)
      if (state.status !== 'PLAYING') break

      const gameHashes = []
      for (let i = history.length - 2; i >= 0 && history.length - 1 - i <= state.halfMoveClock; i--) {
        gameHashes.push(hashKey(history[i]))
      }
      const result = search(state, 6, { gameHashes, verifyHash: false })
      history.push(makeMove(state, result.move.from, result.move.to).nextState)
    }
    return history.at(-1)
  }

  for (const [name, fen] of [
    ['K+Q vs K', '8/8/8/3k4/8/8/8/Q3K3 w - - 0 1'],
    ['K+R vs K', '8/8/8/3k4/8/8/8/R3K3 w - - 0 1'],
  ]) {
    it(`${name}: mates instead of drawing`, () => {
      const final = playOut(fen)
      expect(final.status).toBe('CHECKMATE')
      expect(final.currentTurn).toBe('Black') // Black is the side that got mated
    }, 30000)
  }
})
