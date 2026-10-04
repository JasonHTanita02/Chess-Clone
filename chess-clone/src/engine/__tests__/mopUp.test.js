import { describe, it, expect } from 'vitest'
import { boardEvaluate } from '../pst.js'
import { createInitialBoard } from '../boardSetup.js'

const evalOf = fen => boardEvaluate(createInitialBoard(fen, '-'))

describe('mop-up evaluation', () => {
  // K+Q vs K, black king cornered on h8. White king on e1 vs d1: both squares have the
  // same king PST value, so the only difference is d1 being one square further from h8.
  const kingE1 = '7k/8/8/8/Q7/8/8/4K3'
  const kingD1 = '7k/8/8/8/Q7/8/8/3K4'

  it('rewards the winning king for being closer to the losing king (4cp per square)', () => {
    expect(evalOf(kingE1) - evalOf(kingD1)).toBe(4)
  })

  it('rewards driving the losing king toward the corner', () => {
    const cornered = '7k/8/8/8/Q7/8/8/4K3'
    const centered = '8/8/8/4k3/Q7/8/8/4K3'
    expect(evalOf(cornered)).toBeGreaterThan(evalOf(centered))
  })

  it('is off when the losing side still has a pawn', () => {
    // Same two positions plus a black pawn on a7 — the gate turns mop-up off,
    // so king distance no longer matters.
    const pawnE1 = '7k/p7/8/8/Q7/8/8/4K3'
    const pawnD1 = '7k/p7/8/8/Q7/8/8/3K4'
    expect(evalOf(pawnE1) - evalOf(pawnD1)).toBe(0)
  })

  it('is off when material is level', () => {
    // K+R vs K+R: no winning side
    const e1 = 'r6k/8/8/8/8/8/8/R3K3'
    const d1 = 'r6k/8/8/8/8/8/8/R2K4'
    expect(evalOf(e1) - evalOf(d1)).toBe(0)
  })

  it('applies symmetrically when Black is the winning side', () => {
    // Colour-and-rank mirror of kingE1: should score exactly the negation
    const mirrored = '4k3/8/8/q7/8/8/8/7K'
    expect(evalOf(mirrored)).toBe(-evalOf(kingE1))
  })
})
