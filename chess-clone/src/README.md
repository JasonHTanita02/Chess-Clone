# Chess Engine

A React-based chess app with a from-scratch move generator and a minimax AI opponent (alpha-beta pruning, move ordering, and a transposition table).

## Features

**Rules engine**
- Full legal move generation, including pins, checks, castling, en passant, and pawn promotion
- Threefold repetition and fifty-move-rule draw detection
- Undo / move history navigation

**AI (`ai/minimax.js`)**
- Minimax search with alpha-beta pruning
- Move ordering heuristic (MVV-LVA captures, promotion bonus, pawn-attack penalty) — see Known Issues
- Transposition table using Zobrist hashing to avoid re-searching repeated positions — see Known Issues
- Live performance stats surfaced in the UI: depth, positions evaluated, transpositions, best move, eval score, nodes/sec

**UI**
- `board.jsx` — board rendering, click-to-move, AI move triggering, game clocks
- `SetupModal.jsx` — time control presets, custom time/increment, AI vs AI toggle
- `PerformancePanel.jsx` — real-time search stats display

## Architecture notes

- Board state is a plain `8x8` array of `{ piece, color, hasMoved }` objects (not bitboards).
- The AI search mutates the board in place during recursion (`makeMoveInPlace` / `unmakeMove` in `moveMutation.js`) rather than cloning the board per node, for performance.
- The Zobrist hash is maintained incrementally alongside search (`zobrist.js`), updated via XOR in lockstep with `makeMoveInPlace`/`unmakeMove`, rather than recomputed from scratch each node.
- The transposition table (`Map` keyed by hash) is scoped per call to `minimaxWithStats`, storing `{ depth, score, bestMove, flag }` per position, with `flag` (`EXACT` / `LOWERBOUND` / `UPPERBOUND`) tracking whether alpha-beta cut the search short at that node.

## Known issues / TODO

- **Zobrist hash is incomplete.** It currently encodes piece placement + side to move only — it does *not* encode castling rights or en passant target. Two positions that differ only in castling rights or en passant availability will hash identically and can return an incorrect cached result from the TT. Needs dedicated Zobrist keys for castling rights (4 keys) and en passant file (8 keys), folded into `computeInitialHash` and `updateHashForMove`.
- **`moveOrder` has a piece-value indexing bug.** In `minimax.js`, `pieceValues[victim]` / `pieceValues[attacker]` index the lookup table with piece *objects* instead of `victim.piece` / `attacker.piece` strings, so the function currently returns `NaN` for every move and `legalMoves.sort` silently leaves the array unordered. Two-line fix; until fixed, move ordering is a no-op.
- **Iterative deepening is not implemented.** Search currently runs to a single fixed depth per call rather than progressively deepening under a time budget. A working version (with time-budget cutoff and using shallow-iteration best moves to seed move ordering on deeper passes) has been sketched but not committed.
- **`SetupModal`'s time control / increment are not yet wired into AI search time.** The AI currently searches to a fixed depth regardless of remaining clock time.
- Terminal nodes (checkmate/stalemate) and depth-0 leaves are not stored in the transposition table — a minor missed caching opportunity, not a correctness issue.

## Suggested next steps, in priority order

1. Fix the `moveOrder` indexing bug (cheap, currently silently disabled).
2. Extend the Zobrist hash to cover castling rights + en passant (correctness-critical, TT is already live).
3. Implement iterative deepening with a time budget, using TT best-moves from shallow iterations to seed ordering at deeper ones.
4. Wire the time budget to `whiteTime` / `blackTime` so the AI actually uses its clock.
