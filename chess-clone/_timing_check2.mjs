import { minimaxWithStats } from './src/ai/minimax.js'
import { createInitialBoard } from './src/engine/boardSetup.js'

const kiwipete = createInitialBoard('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'KQkq')
const t0 = performance.now()
const r = minimaxWithStats(kiwipete, 5, true, null, { useAlphaBeta: false, useTT: false })
console.log('depth5 no-AB kiwipete:', performance.now() - t0, 'ms, nodes', r.stats.positionsEvaluated)

const endgame = createInitialBoard('8/8/4k3/8/8/4K3/4P3/8', '-')
const t1 = performance.now()
const r2 = minimaxWithStats(endgame, 5, true, null, { useAlphaBeta: false, useTT: false })
console.log('depth5 no-AB endgame:', performance.now() - t1, 'ms, nodes', r2.stats.positionsEvaluated)
