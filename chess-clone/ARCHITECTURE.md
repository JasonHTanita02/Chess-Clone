# Chess Clone — Architecture Reference

A complete map of the codebase: every file, what each function does, how they connect, and detailed explanations of the parts that are genuinely subtle.

---

## Table of contents

1. [The 30-second version](#the-30-second-version)
2. [Core data structures](#core-data-structures)
3. [The single most important architectural fact: two move-application paths](#the-single-most-important-architectural-fact-two-move-application-paths)
4. [Layer 1 — Move generation](#layer-1--move-generation)
5. [Layer 2 — Legality filtering](#layer-2--legality-filtering)
6. [Layer 3 — Board mutation](#layer-3--board-mutation)
7. [Layer 4 — Evaluation](#layer-4--evaluation)
8. [Layer 5 — Hashing (Zobrist)](#layer-5--hashing-zobrist)
9. [Layer 6 — Search (the AI)](#layer-6--search-the-ai)
10. [Layer 7 — Game state](#layer-7--game-state)
11. [Layer 8 — React UI](#layer-8--react-ui)
12. [Testing & verification infrastructure](#testing--verification-infrastructure)
13. [End-to-end flows](#end-to-end-flows)
14. [Dead code and loose ends](#dead-code-and-loose-ends)

---

## The 30-second version

```
                          ┌─────────────────┐
                          │   main.jsx      │  React entry point
                          │   App.jsx       │
                          └────────┬────────┘
                                   │
                          ┌────────▼────────┐
                          │   board.jsx     │  All UI state, click handling,
                          │                 │  timers, AI trigger
                          └───┬─────────┬───┘
                    ┌─────────┘         └─────────┐
                    │                             │
          ┌─────────▼─────────┐         ┌─────────▼─────────┐
          │  gameState.js     │         │   minimax.js      │
          │  (immutable path) │         │  (mutable path)   │
          └─────────┬─────────┘         └─────────┬─────────┘
                    │                             │
          ┌─────────▼─────────┐         ┌─────────▼─────────┐
          │  applyMove.js     │         │ moveMutation.js   │
          │  (copies board)   │         │ (mutates + undo)  │
          └─────────┬─────────┘         └────┬──────────┬───┘
                    │                        │          │
                    └────────┬───────────────┘          │
                             │                     ┌────▼──────┐
                    ┌────────▼────────┐            │zobrist.js │
                    │ legalMoves.js   │            └───────────┘
                    │  (filters)      │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐        ┌──────────┐
                    │  moveGen.js     │───────▶│ check.js │
                    │  (raw moves)    │        └──────────┘
                    └─────────────────┘
```

**Three layers you should hold in your head:**

- **Engine core** (`src/engine/`) — pure chess logic, no React. Move generation, legality, board mutation, evaluation, hashing.
- **AI** (`src/ai/`) — the search that decides which move to play.
- **UI** (`src/board.jsx`, `src/components/`) — React state, rendering, user input.

---

## Core data structures

Everything in the codebase is built on four shapes. Get these right and the rest follows.

### The board

```js
board[row][col]   // 8×8 array of arrays
```

**Coordinate convention — memorize this, it's everywhere:**

| | col 0 | col 1 | ... | col 7 |
|---|---|---|---|---|
| **row 0** | a8 | b8 | | h8 |
| **row 1** | a7 | b7 | | h7 |
| ... | | | | |
| **row 7** | a1 | b1 | | h1 |

- **Row 0 is rank 8** (Black's back rank). **Row 7 is rank 1** (White's back rank).
- **Col 0 is the a-file**, col 7 is the h-file.
- To convert to algebraic: `file = 'abcdefgh'[col]`, `rank = 8 - row`.
- **White pawns move toward row 0** (decreasing row). Black pawns move toward row 7.

A "square index" used by Zobrist is `sq = row * 8 + col`, giving 0-63 where 0 = a8 and 63 = h1.

### A piece

```js
{ piece: 'pawn', color: 'White', hasMoved: false }
```

- `piece` — one of `'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'`
- `color` — `'White'` or `'Black'` (capitalized, always)
- `hasMoved` — **this is your source of truth for castling rights.** There is no separate castling-rights bitmask in the game state; `getCastleMoves` reads `king.hasMoved` and `rook.hasMoved` directly.

An empty square is `null`.

> **⚠️ Critical hazard:** piece objects are **shared by reference** between React state and the search board. `makeMoveInPlace` mutates `piece.hasMoved` and `piece.piece` in place on the same objects React is holding. This works today only because the search always calls `unmakeMove` to restore them. A Web Worker (roadmap B2) would eliminate this hazard by giving the search its own memory.

### A move

Move objects come in **two different shapes** depending on where you are, which is a frequent source of confusion:

**Shape A — from `moveGen.js` / `findLegalMoves` (destination only):**
```js
{ row: 4, col: 4, isEnPassant?: true, promotion?: 'queen' }
```
The *origin* is implicit — you passed it in as the `row, col` arguments.

**Shape B — from `getAllMoves` in `minimax.js` (full move):**
```js
{ from: {row, col}, to: {row, col}, isEnPassant: false, promotion: 'knight' | undefined }
```

`promotion` is `undefined` for ordinary moves, which `makeMoveInPlace` reads as "use the default."

> **Historical note:** `getAllMoves` originally dropped `promotion` during the Shape A → Shape B conversion, collapsing a promoting pawn's four distinct moves into four identical queen-promotions — the search literally could not underpromote. `perft.js` consumes Shape A directly and never goes through `getAllMoves`, so even the depth-5 perft suite was blind to it. Fixed; regression-checked with a knight-fork underpromotion position.

### The undo record

Returned by `makeMoveInPlace`, consumed by `unmakeMove`. Everything needed to perfectly reverse a move:

```js
{
  fromRow, fromCol, toRow, toCol,
  movedPiece,              // reference to the piece object that moved
  movedPieceHadMoved,      // its hasMoved value BEFORE the move
  isCastle,                // bool
  kingToCol, rook, rookFromCol, rookToCol, rookHadMoved,  // castling only
  capturedPiece,           // reference, or null
  capturedRow, capturedCol,// where it was (differs from toRow/toCol for en passant!)
  promoted                 // true if a pawn promoted on this move
}
```

`capturedRow/capturedCol` being separate from `toRow/toCol` is what makes en passant work — the captured pawn sits on a *different square* than the one the capturing pawn lands on.

---

## The single most important architectural fact: two move-application paths

This codebase applies moves **two completely different ways**, and understanding why is the key to understanding the whole design.

### Path 1 — Immutable (`applyMove.js`), used by the React UI

```js
const newBoard = applyMove(board, fromRow, fromCol, toRow, toCol)
```

- **Copies** the board (`board.map(row => [...row])`) and returns a new one.
- Creates a **new piece object** (`{...currPiece, hasMoved: true}`) rather than mutating.
- The original board is untouched.

**Why:** React state must be immutable. Every position is a separate snapshot stored in the `history` array, which is what makes the Undo button work — you just move `historyIndex` backward and the old board object is still intact.

**Cost:** allocates a new board + piece objects on every move. Fine at one move per second; catastrophic at millions of nodes per search.

### Path 2 — Mutable + undo (`moveMutation.js`), used by the search

```js
const undo = makeMoveInPlace(board, fromRow, fromCol, toRow, toCol, promotionPiece)
// ...recurse...
unmakeMove(board, undo)
```

- **Mutates the board in place.** No copying at all.
- Returns an `undo` record; `unmakeMove` reverses it exactly.
- The same single board object is used for the entire search tree.

**Why:** a depth-6 search visits millions of positions. Copying an 8×8 board plus piece objects at each one would spend all its time in the garbage collector.

**Cost:** correctness is now your responsibility. If `unmakeMove` doesn't perfectly reverse `makeMoveInPlace`, the board silently corrupts and every subsequent sibling move is generated against a wrong position.

### Why this split matters to you

- **Perft validates Path 2.** Because `perft.js` runs through `makeMoveInPlace`/`unmakeMove` — the exact same code the search uses — a green perft suite is genuine evidence that make/unmake round-trips correctly. That's why perft is the correctness foundation.
- **The two paths can drift.** `applyMove` and `makeMoveInPlace` implement the same chess rules twice. `applyMove` does *not* handle promotion at all (that's `promotion.js`'s job in the UI flow), while `makeMoveInPlace` auto-promotes. Keep this in mind when changing rules.
- **`findLegalMoves` uses Path 2 internally** even when called from the UI — it makes a move, tests for check, and unmakes it. So the UI does touch the mutable path, just transiently.

---

## Layer 1 — Move generation

### `src/engine/moveGen.js` (264 lines)

Generates **pseudo-legal** moves — geometrically valid, but may leave your own king in check. Legality filtering happens one layer up.

| Function | Exported | Purpose |
|---|---|---|
| `jumpDirection(board, color, row, col, dr, dc, out)` | no | Single-step move in one direction. Pushes to `out` if the target is empty or an enemy. Used by knight and king. |
| `walkDirection(board, color, row, col, dr, dc, out)` | no | Slides in one direction until it hits the board edge, a friendly piece (stop, don't include), or an enemy piece (include it, then stop). |
| `slidingMoves(board, color, row, col, directions)` | no | Runs `walkDirection` over a list of direction vectors. |
| `pawnMoves(board, color, row, col, enPassant)` | no | Forward push, double push from the starting rank, both diagonal captures, and en passant. |
| `rookMoves` / `bishopMoves` | no | `slidingMoves` with orthogonal / diagonal directions. |
| `queenMoves(board, color, row, col)` | **yes** | Bishop + rook directions concatenated. Also used by `check.js` (see below). |
| `knightMoves(board, color, row, col)` | **yes** | Eight L-shaped jumps. Also used by `check.js`. |
| `kingMoves(board, color, row, col)` | **yes** | Eight adjacent squares. Also used by `check.js`. |
| `getCastleMoves(board, color, row, col)` | no | Castling, with full legality checking (see below). |
| `validMoves(board, color, row, col, enPassant)` | **yes** | **The entry point.** Switches on piece type and dispatches. |

#### How castling is generated (`getCastleMoves`)

This is the most involved function in the file. It checks, in order:

1. King exists, **is not currently in check**, and `!king.hasMoved`.
2. The relevant rook exists, is a rook, is your color, and `!rook.hasMoved`.
3. The squares between king and rook are empty.
4. **The king doesn't pass through check** — done by actually simulating the king stepping to each intermediate square with `makeMoveInPlace`, testing `isKingInCheck`, then `unmakeMove`.

Step 4 is why `moveGen.js` imports from `moveMutation.js` and `check.js`, creating a circular-ish dependency (`check.js` also imports from `moveGen.js`). ES modules handle this fine because the imports are only used inside function bodies, not at module load time.

> **⚠️ Latent bug:** `getCastleMoves` trusts `king.hasMoved` without verifying the king is actually on its home square (e1/e8). If a FEN sets up a king on g1 with castling rights `'KQ'`, `checkHasMoved` marks it `hasMoved: false`, and this function will happily generate a "castle" that teleports the king from g1 to c1. This is exactly what produced the phantom 47th move in the Position 6 perft test — resolved by passing the correct castling string, but the underlying leniency is still there.

#### Pawn move details worth noting

- `r` is computed once as the "one step forward" row: `color === 'White' ? row - 1 : row + 1`.
- Double push is gated on the *starting* row (`row === 6` for White, `row === 1` for Black) rather than `hasMoved`.
- En passant is gated on the capturing pawn being on the correct rank (`row === 3` for White, `row === 4` for Black) and adjacent in file to the ep target. The generated move is tagged `isEnPassant: true`, which matters downstream.

---

## Layer 2 — Legality filtering

### `src/engine/check.js` (130 lines)

| Function | Purpose |
|---|---|
| `isKingInCheck(board, color, kingPos)` | Is `color`'s king attacked? `kingPos` optional — falls back to `findKing`. |
| `findKing(board, kingColor)` | Linear scan for the king. Returns `{row, col}`. |
| `getPinnedSquares(board, color, kingRow, kingCol)` | Returns a `Set` of `"row,col"` strings for pinned friendly pieces. |

#### The "king as a pseudo-queen" trick in `isKingInCheck`

Rather than scanning the whole board for enemy pieces and asking "can this attack my king?", it inverts the question: **generate moves *from* the king's square as if the king were each piece type, and see what you hit.**

```js
const queenThreats = queenMoves(board, color, row, col)
for (const move of queenThreats) {
   const piece = board[move.row][move.col]
   if (piece && piece.color === enemyColor) {
      const isDiagonal = move.row !== row && move.col !== col
      if (isDiagonal && (piece.piece === 'bishop' || piece.piece === 'queen')) return true
      if (!isDiagonal && (piece.piece === 'rook' || piece.piece === 'queen')) return true
   }
}
```

Because attack patterns are symmetric, "a bishop attacks my king" is equivalent to "walking diagonally from my king reaches a bishop." The `isDiagonal` test distinguishes which slider type is actually threatening. Then it repeats for knights, pawns (checking the two squares that could hold an attacking pawn), and the enemy king.

This is **much** faster than the naive approach because it only walks 8 rays plus a few jumps, instead of examining all 32 pieces.

#### Pin detection (`getPinnedSquares`)

Walks all 8 rays outward from the king. On each ray:

1. Track the **first friendly piece** found as a "pin candidate."
2. Keep walking. If you hit a **second friendly piece**, no pin is possible on this ray — abort.
3. If you hit an **enemy piece**: if there was a candidate *and* this enemy is a slider that attacks along this ray's direction (rook/queen on orthogonals, bishop/queen on diagonals), the candidate is pinned. Either way, stop — any enemy piece ends the ray.

The `sliders` array on each direction entry is what makes step 3 correct: a bishop sitting on an orthogonal ray doesn't pin anything.

Result is a `Set` of string keys like `"3,4"` — string keys because JS `Set` uses reference equality for objects, so `{row:3,col:4}` wouldn't match another identical-looking object.

### `src/engine/legalMoves.js` (92 lines)

| Function | Purpose |
|---|---|
| `findLegalMoves(board, color, row, col, enPassant, precomputed)` | **The main filter.** Takes pseudo-legal moves from `validMoves`, returns only those that don't leave your king in check. Also fans out promotions. |
| `hasNoLegalMoves(board, color, enPassant)` | Returns `'CHECKMATE'`, `'STALEMATE'`, or `'PLAYING'`. |

#### The `mustVerify` optimization — read this carefully

Naively, checking legality means: for every pseudo-legal move, make it, test `isKingInCheck`, unmake it. That's expensive — `isKingInCheck` walks 8 rays every time.

The insight: **most moves cannot possibly expose your own king.** If your king isn't in check, and the piece you're moving isn't pinned, and the piece isn't the king itself, then moving it is *provably* safe — it can't create a check against you.

```js
const mustVerify = kingInCheck || isKingMoving || isPiecePinned
```

Only when `mustVerify` is true does the expensive simulate-and-test path run. Otherwise the move is accepted immediately. This is a large constant-factor win in the search.

**The one exception:** en passant *always* gets full verification, even for an unpinned piece:

```js
if (!mustVerify && !move.isEnPassant) { pushMove(move); continue }
```

Why: en passant removes **two** pawns from the board in a single move — the mover leaves its square, and the captured pawn vanishes from a *different* square beside it. Standard pin detection reasons about one piece leaving one square, so it can miss a discovered check along a rank that only opens up because both pawns disappeared simultaneously.

#### The `precomputed` parameter

```js
findLegalMoves(board, color, row, col, enPassant, precomputed)
// precomputed = { kingPos, kingInCheck, pinnedSquares }
```

`kingPos`, `kingInCheck`, and `pinnedSquares` are properties of the **position**, not of the individual piece being asked about. When a caller is about to iterate over all 16 of your pieces (`getAllMoves`, `perft`, `hasNoLegalMoves`), computing them once and passing them in avoids 16 redundant recomputations.

When omitted (e.g. `board.jsx` asking about one clicked piece), they're computed fresh inside. Same result either way — only the cost differs.

#### Promotion fan-out (`pushMove`)

A pawn reaching the last rank isn't one move, it's **four** (queen, rook, bishop, knight). `pushMove` handles this:

```js
const pieceType = piece.piece        // captured ONCE at function top
function pushMove(move){
   const isPromotion = pieceType === 'pawn' && (move.row === 0 || move.row === 7)
   if (isPromotion) {
      for (const promotion of PROMOTION_PIECES) legalMoves.push({ ...move, promotion })
   } else {
      legalMoves.push(move)
   }
}
```

> **The `pieceType` local is load-bearing, not stylistic.** In the `mustVerify` branch, `pushMove` is called *after* `makeMoveInPlace` has already run — and `makeMoveInPlace` mutates `piece.piece` to `'queen'` in place when a pawn promotes. If `pushMove` read `piece.piece` live, it would see `'queen'`, conclude "not a pawn, not a promotion," and push only one move instead of four. That bug caused Position 5's perft to be short by exactly 12,633 nodes at depth 5, and only fired when the moving side was already in check (because that's what forces the `mustVerify` path).

---

## Layer 3 — Board mutation

### `src/engine/moveMutation.js` (111 lines) — the mutable path

| Function | Purpose |
|---|---|
| `makeMoveInPlace(board, fromRow, fromCol, toRow, toCol, promotionPiece = 'queen')` | Mutates the board, returns an `undo` record. |
| `unmakeMove(board, undo)` | Reverses it exactly. |

`makeMoveInPlace` handles three special cases before the normal path:

1. **Castling** — detected by `piece === 'king' && Math.abs(fromCol - toCol) >= 2`. Moves both king and rook, records both in `undo`, returns early.
2. **En passant** — detected by `piece === 'pawn' && fromCol !== toCol && !board[toRow][toCol]` (a diagonal pawn move to an *empty* square can only be en passant). Clears the captured pawn from its actual square (`toRow ± 1`), which is recorded separately in `capturedRow/capturedCol`.
3. **Promotion** — after the piece lands, if it's a pawn on row 0 or 7, `movedPiece.piece = promotionPiece` and `undo.promoted = true`.

`unmakeMove` reverses in the right order: restore `hasMoved`, un-promote (`piece = 'pawn'`), then handle castle-vs-normal, then restore any captured piece to `capturedRow/capturedCol`.

### `src/engine/applyMove.js` (38 lines) — the immutable path

`applyMove(board, oldRow, oldCol, newRow, newCol)` returns a **new** board. Handles castling and en passant, but **not promotion** — the UI handles that separately via `promotion.js`, because a human needs to *choose* the piece.

### `src/engine/boardSetup.js` (76 lines)

`createInitialBoard(FEN, castling)` parses the **piece-placement field** of a FEN string into a board array.

- Walks the FEN character by character: `/` = next row, digit = skip that many columns, letter = place a piece (uppercase White, lowercase Black).
- `checkHasMoved(pieceType, color, row, col)` is the clever bit: since the board has no castling-rights field, it *derives* `hasMoved` from the castling string. A king gets `hasMoved: false` only if its color appears in the castling rights; a rook gets `hasMoved: false` only if it's on its home corner and that specific side is listed.

> **Note:** it only reads the placement field, so passing a full FEN with `w KQkq - 0 1` appended still works (the loop hits the space and `Number(' ')` is 0, harmlessly advancing `c` by 0). The castling rights come from the second argument, not the FEN string itself.

### `src/engine/promotion.js` (49 lines)

| Function | Purpose |
|---|---|
| `pawnPromotion(board, color, row, col)` | Returns `{row, col}` if a pawn just landed on the last rank, else `null`. Used to trigger the UI picker. |
| `applyPromotion(board, promotionSquare, currentTurn, chosenPiece)` | Returns `{boardCopy, nextTurn, nextGameState}` with the chosen piece placed. |

> **Minor inconsistency:** `applyPromotion` creates `{color, piece}` without a `hasMoved` field, so it's `undefined` rather than `true`. Harmless in practice (a promoted piece is never a rook on its home corner), but inconsistent with every other piece object.

---

## Layer 4 — Evaluation

### `src/engine/pst.js` (144 lines)

`boardEvaluate(board)` returns a single number: **positive favors White, negative favors Black**, in centipawns (100 = one pawn).

Two components:

1. **Material** — `pieceValues`: pawn 100, knight 320, bishop 330, rook 500, queen 900, king 20000.
2. **Piece-square tables (PST)** — an 8×8 bonus/penalty grid per piece type, encoding positional knowledge like "knights are better in the center" and "pawns should advance."

#### Black's PST mirroring

```js
const blackRow = 7 - r
black += pieceValues[piece.piece] + PST[piece.piece][blackRow][c]
```

The tables are written from **White's perspective** (row 7 = White's back rank). For Black, the row index is flipped so that Black's back rank reads from the same table row. Note the *column* is not flipped — the tables are left-right symmetric, so it doesn't matter.

#### Game phase interpolation for the king

The king needs opposite behavior in the opening (hide in a corner) versus the endgame (march to the center). Two tables exist — `kingMid` and `kingEnd` — and `getKingPstValue` blends them:

```js
const phaseFactor = Math.min(phase, 24) / 24
return Math.round(midVal * phaseFactor + endVal * (1 - phaseFactor))
```

`phase` is accumulated during the board scan: knight/bishop = 1, rook = 2, queen = 4. A full opening board totals 24 (4 minors ×1 + 4 rooks ×2 + 2 queens ×4 = 4+8+8 = 24), so `phaseFactor` starts at 1.0 (pure middlegame table) and decays toward 0.0 (pure endgame table) as pieces come off.

This is why the kings are evaluated **after** the main loop — the total phase isn't known until every piece has been counted.

> **Roadmap note:** this eval has no *mop-up* term. `kingEnd` centralizes your own king, but nothing pushes the *enemy* king toward the edge, so K+Q vs K reads as flat and the search has no gradient to follow toward mate. That's roadmap item A4.

---

## Layer 5 — Hashing (Zobrist)

### `src/engine/zobrist.js` (297 lines)

**What Zobrist hashing is for:** the search reaches the same position through different move orders constantly (a *transposition*). Recognizing "I've already analyzed this exact position" lets you reuse the result instead of re-searching. That requires a fast, unique fingerprint per position — that's the Zobrist hash.

**How it works:** assign a random number to every (piece, color, square) combination, plus extras for castling rights, en passant file, and side-to-move. The position's hash is the XOR of all applicable keys.

XOR's magic property: **it's its own inverse.** `x ^ k ^ k === x`. So moving a knight from b1 to c3 is just:

```js
hash ^= KEY[white][knight][b1]   // remove it from b1
hash ^= KEY[white][knight][c3]   // add it to c3
```

Two XORs instead of rescanning 64 squares. That's *incremental* hashing.

#### The 64-bit two-lane design

JavaScript's bitwise operators only work on 32-bit integers. A 32-bit hash collides far too often — by the birthday bound you expect your first collision around √(2³²) ≈ 65,000 stored positions, and a depth-6 search stores millions.

The solution is **two parallel 32-bit lanes** (`BigInt` would be correct but allocates a heap object per operation, roughly 10-50× slower):

```js
const KEY_HI = new Uint32Array(2 * 6 * 64)   // 768 entries
const KEY_LOW = new Uint32Array(2 * 6 * 64)
```

Every fact gets **two independent random keys**, one per lane. The lanes never interact — you maintain two separate XOR chains from the same move sequence.

**Why this gives real 64-bit strength:** for two different positions to be confused, they must collide in `hash_high` **and** `hash_low` simultaneously. Since the two key tables are independently random, that's roughly (1/2³²) × (1/2³²) = 1/2⁶⁴.

#### The flat index

```js
KEY_HI[(colorIDX * 6 + pieceIDX) * 64 + sq]
```

This maps a 3-D coordinate (color, piece, square) into one flat array offset:
- `* 64` reserves a block of 64 consecutive slots per (color, piece) pair.
- `colorIDX * 6 + pieceIDX` picks which of the 12 blocks (White's 6 piece types first, then Black's).
- `+ sq` walks to the square within that block.

Examples: White pawn a8 → index 0. White king h1 → 383. Black pawn a8 → 384. Black king h1 → 767.

A flat `Uint32Array` read compiles to base-address + offset arithmetic. The previous nested-object form (`zobristKeys['White']['pawn'][sq]`) required two string-keyed property lookups per access, in the hottest loop in the codebase.

#### Seeded PRNG (`makeSplitmix32`)

```js
const rng = makeSplitmix32(0xC0FFEE)
```

Keys are generated deterministically from a **fixed hardcoded seed**, not `Math.random()`. Same seed → identical key tables on every run, forever.

Why it matters: with `Math.random()`, the same position hashed differently between runs, which breaks reproducible benchmarking (you can't compare today's run to yesterday's) and makes bugs non-reproducible.

How splitmix32 works, in two parts:
1. **`state = (state + 0x9e3779b9) >>> 0`** — a Weyl sequence. That constant is ⌊2³²/φ⌋ (golden ratio). Adding a fixed odd constant with wraparound visits all 2³² values before repeating. On its own it's a terrible RNG (consecutive outputs differ by a constant).
2. **The shift-XOR-multiply chain** — a bit mixer/"finalizer." `z ^ (z >>> 16)` folds high bits into low bits; `Math.imul` does true 32-bit integer multiplication (plain `*` loses precision at this magnitude) which mixes bits *non-linearly* via carry propagation. Two rounds are needed for full avalanche — flip one input bit, roughly half the output bits flip.

`>>> 0` throughout forces unsigned 32-bit interpretation, simulating the wraparound a real `uint32` has in C.

#### The exported functions

| Function | Purpose |
|---|---|
| `zobristCastlingRights(board)` | Derives current castling rights from the board (reads king/rook `hasMoved`). Returns 4 booleans. |
| `computeInitialHash(board, sideToMove, enPassantTarget)` | **From-scratch** hash: scans all 64 squares, XORs turn/castling/ep keys. Returns `{hash_high, hash_low}`. |
| `updateHashForMove(hash_high, hash_low, undo, prevEnPassantCol)` | **Incremental** update from an `undo` record. |
| `updateCastlingHash(hash_high, hash_low, before, after)` | XORs castling keys for rights that changed. |

`updateHashForMove` does, in order: remove the mover from its origin square (using `'pawn'` if it promoted, since it *was* a pawn there), remove any captured piece, clear the previous ep key, set a new ep key on a double push, then place the mover at the destination (handling castling's two-piece move), then flip side-to-move.

> **Subtle detail:** the destination XOR uses `movedPiece.piece` directly, which is correct precisely *because* `makeMoveInPlace` already mutated it to the promoted type. It used to hardcode `'queen'`, which was accidentally right until underpromotion became reachable.

---

## Layer 6 — Search (the AI)

### `src/ai/minimax.js` (~410 lines)

The heart of the engine. Fail-soft alpha-beta minimax with a transposition table and a quiescence search at the horizon.

#### Exported surface

| Export | Purpose |
|---|---|
| `minimaxWithStats(board, depth, maximizingPlayer, enPassantTarget, options)` | The entry point. Returns `{result, stats}`. |
| `MATE` | `30000` — the mate score constant. |
| `isMateScore(score)` | True if within 1000 of ±MATE. |

`options` currently supports `{useAlphaBeta = true, useTT = true, verifyHash = false}`.

#### Internal helpers

| Function | Purpose |
|---|---|
| `getAllMoves(board, color, enPassantTarget)` | Collects every legal move for a side as Shape-B move objects. Computes `precomputed` once and shares it. |
| `PIECE_VALUES` | Module-level piece value table (pawn=100 … king=20000), shared by `moveOrder` and quiescence's delta pruning. |
| `moveOrder(board, move)` | Heuristic score for move ordering (higher = try first). |
| `captureMoves(board, color, enPassantTarget)` | Filters `getAllMoves` down to captures (including en passant) for quiescence. |
| `nextEnPassantTarget(board, move)` | Returns the ep target square if this move is a double pawn push. |
| `toTTScore` / `fromTTScore` | Mate-score conversion at the TT boundary. |

#### Move ordering (`moveOrder`)

Alpha-beta's efficiency depends almost entirely on trying good moves first — a cutoff on move 1 skips the entire rest of the list.

- **MVV-LVA** (Most Valuable Victim, Least Valuable Attacker): `1000 + (victimValue - attackerValue/10)`. Capturing a queen with a pawn ranks highest; the `/10` makes attacker value a tiebreaker rather than a primary factor.
- **Promotion bonus:** +900.
- **Pawn-attack penalty:** subtract the mover's value if it's moving to a square an enemy pawn attacks (don't hang pieces).

Used both to sort the main move list and, since quiescence landed, to sort `captureMoves` results before the capture loop.

> **Known inefficiency (roadmap A5, still open):** `moveOrder` is called *inside* the sort comparator, so it runs O(n log n) times instead of O(n). Score once into an array, then sort.

#### The search function

```js
function search(board, currentDepth, isMax, target, hashHigh, hashLow, alpha, beta)
```

`currentDepth` counts **down** (remaining depth). `ply = depth - currentDepth` gives distance from the root.

Order of operations at each node:

1. **`verifyHash` assertion** (if enabled) — recompute the hash from scratch and compare against the incrementally-maintained one. Throws on mismatch. This is the permanent net that catches hash desyncs.
2. **TT probe** — if a stored entry exists at sufficient depth, use it. `EXACT` returns immediately; `LOWERBOUND`/`UPPERBOUND` narrow the alpha-beta window.
3. **Leaf: `currentDepth === 0`** — instead of returning a static eval directly, this now enters **quiescence** (see below) and returns its result.
4. **Generate moves.** If none: checkmate (if in check) or stalemate (score 0).
5. **Sort** by `moveOrder`.
6. **Recurse** over moves, maintaining alpha/beta, with make/unmake around each.
7. **TT store** with the appropriate bound flag.

#### Quiescence search (roadmap A2)

Lives inline inside `search`'s `currentDepth === 0` branch (not yet its own function — see refactor note below). Exists to fix the horizon effect: a plain leaf eval mid-capture-sequence would score the position as if the sequence had already ended, so the engine could walk into losing a piece one ply past the search horizon.

1. **In-check gate.** If the side to move is in check, it can't "do nothing" — standing pat isn't legal. So instead of the capture-only logic below, it generates *every* legal move (evasions) via `getAllMoves` and searches all of them, recursing with `currentDepth` held at `0`. No evasions + in check = checkmate, scored the same way as the main search.
2. **Stand-pat cutoff.** Otherwise, computes `boardEvaluate(board)` as a baseline — the side to move can always decline to capture further. Mirrored by `isMax`: the maximizer cuts off if the stand-pat score already meets `beta`; the minimizer cuts off if it already falls to `alpha`. Otherwise tightens `alpha`/`beta` toward the stand-pat value.
3. **Capture loop.** `captureMoves` for the side to move, sorted by `moveOrder` (MVV-LVA). For each:
   - **Delta pruning:** if even the best case (stand-pat + captured piece's value + a 200cp margin) can't reach `alpha`/`beta`, skip the capture without recursing. Promotions are exempted — the promoted piece's value isn't captured material, so the bound doesn't hold.
   - Otherwise make the move, recurse via `search(board, 0, !isMax, ...)` (staying at `currentDepth = 0`, which re-enters this same quiescence branch for the reply), unmake, and fold the result into `bestScore`/`alpha`/`beta` — starting `bestScore` at the stand-pat value, not `±Infinity`, since standing pat is always a legal fallback.
4. Returns `{score: bestScore, move: null}` — quiescence never proposes a move, only a score.

> **A known limitation, not yet hit in practice:** because the recursive calls hold `currentDepth` at `0`, `ply = depth - currentDepth` stops advancing once quiescence is entered. A mate discovered *inside* quiescence would get a slightly wrong ply-distance for mate scoring. Rare in practice (mates rarely resolve purely through forced captures), but worth knowing if a mate score ever looks off.

> **Test-suite implication:** `useAlphaBeta: false` (plain, fully unpruned minimax, used only in a couple of invariant tests) leaves `alpha`/`beta` at `±Infinity` all the way down — which disables stand-pat and delta pruning too, since both are gated on those same bounds. Combined with quiescence turning every leaf into a real subtree instead of an O(1) eval, the two "alpha-beta and plain minimax agree on score" tests for `startpos` and `kiwipete` became impractically slow (`kiwipete` exceeds 45s unpruned at just depth 3) and were removed from [minimax.test.js](src/ai/__tests__/minimax.test.js) rather than fixed — this is inherent to disabling all pruning, not a quiescence bug.

#### Alpha-beta in one paragraph

`alpha` is the best score the maximizer has guaranteed so far; `beta` is the best the minimizer has guaranteed. When `beta <= alpha`, the current node can be abandoned — the opponent already has a better option elsewhere and will never let you reach this position. That's the cutoff, and it's what makes deep search feasible.

**Fail-soft** means the returned score can fall outside the `[alpha, beta]` window (it returns the actual best found, not a clamped bound), which gives the TT more precise information.

#### Mate scoring — the subtle part

```js
const score = isMax ? -MATE + ply : MATE - ply
```

Scored by **ply from root**, so a faster mate scores higher (`MATE - 1` beats `MATE - 3`). The mating side prefers the fastest mate; the losing side prefers the slowest.

The previous version used `99999 ± currentDepth` (*remaining* depth), which is equivalent to `(99999 + depth) - ply` — meaning the effective mate constant shifted with search depth. The identical mate scored 100000 at depth 2, 100002 at depth 4, and 100004 at depth 6. A mate score must describe the *position*, not the search that found it.

**The TT adjustment (`toTTScore` / `fromTTScore`):**

A mate score is inherently relative to where you are in the tree, but the TT is keyed by **position** — and the same position can be reached at different plies via different move orders. Storing a root-relative score and reading it back at a different ply gives the wrong mate distance.

- **On store:** `score + ply` → converts "mate at absolute ply N" into "mate N plies *from this position*", which is a genuine property of the position.
- **On probe:** `score - ply` → converts back to root-relative for the current node.

Non-mate scores pass through untouched (gated on `isMateScore`).

#### The transposition table

Currently a plain `Map` keyed by the template string `` `${hashHigh}|${hashLow}` ``, allocated fresh per top-level call. Each entry: `{depth, score, bestMove, flag}` where `flag` is `'EXACT' | 'LOWERBOUND' | 'UPPERBOUND'`.

> **Roadmap O3:** should become fixed-size typed arrays indexed by `hashLow & (SIZE-1)` and verified against `hashHigh`, persisted across moves with an aging scheme. Also, `bestMove` is stored but **never used for move ordering** — the single biggest ordering win currently available.

---

## Layer 7 — Game state

### `src/engine/gameState.js` (211 lines)

Pure functions (no React) that own the *rules of a game*, as opposed to the rules of chess.

| Function | Purpose |
|---|---|
| `createInitialGameState(FEN)` | Parses a full FEN into the game-state object. |
| `makeMove(state, from, to)` | The main transition. Returns `{nextState, soundToPlay, illegal}`. |
| `resolvePromotion(state, chosenPiece)` | Applies a promotion choice after the UI picker. |
| `pushToHistory(history, historyIndex, newState)` | Appends state, truncating any redo branch. |
| `undo(historyIndex)` | Returns `historyIndex - 1`, floored at 0. |

#### The game state shape

```js
{
  board,              // 8×8 array
  currentTurn,        // 'White' | 'Black'
  status,             // 'PLAYING' | 'CHECKMATE' | 'STALEMATE' | 'DRAW_FIFTY_MOVE' | 'DRAW_REPETITION'
  enPassantTarget,    // {row, col} | null
  halfMoveClock,      // for the fifty-move rule
  fullMoveNumber,
  positionCounts,     // Map<positionKey, count> for threefold repetition
  pendingPromotion,   // {row, col} | null — blocks input while the picker is open
  lastMove            // {from, to} for board highlighting
}
```

#### What `makeMove` does, in order

1. Reject if the square is empty or holds an enemy piece.
2. Validate against `findLegalMoves` — reject if `to` isn't in the list.
3. Classify the move (`wasPawnMove`, `wasCapture`, `wasCastle`) for sound and clock purposes.
4. `applyMove` → new board.
5. Compute the next ep target (double pawn push only).
6. Update `halfMoveClock` (reset on capture or pawn move) and `fullMoveNumber` (increments after Black).
7. Check for a pending promotion → if so, return early with `pendingPromotion` set; the UI must resolve it.
8. Pick a sound: check > castle > capture > move.
9. `hasNoLegalMoves` → checkmate/stalemate.
10. Serialize the position key, bump its count, and check for threefold repetition and the fifty-move rule.

> **Note on repetition:** `positionCounts` is copied (`new Map(positionCounts)`) on every move to preserve immutability. The code comments flag this as expensive. It's also *only* used for the real game — the search has no draw detection at all (roadmap A3).

### `src/engine/fen.js` (96 lines)

| Function | Purpose |
|---|---|
| `serializePositionKey(board, currTurn, enPassantTarget, ...)` | Builds the string used as the repetition key. |
| `castlingRights(board)` | Derives a FEN-style castling string (duplicate logic from `zobrist.js`). |
| `piecePlacement(board)` | Board → FEN placement field. |

> Two known quirks: the ep field emits raw `row`/`col` digits rather than algebraic notation, and the `halfMoveClock`/`fullMoveClock` parameters are accepted but never used.

---

## Layer 8 — React UI

### `src/main.jsx` → `src/App.jsx` → `src/board.jsx`

`main.jsx` mounts `<App />` in StrictMode. `App.jsx` renders `<CreateBoard />`. All actual logic lives in `board.jsx`.

### `src/board.jsx` (264 lines) — `CreateBoard()`

The single stateful component. Owns:

| State | Purpose |
|---|---|
| `gameStarted`, `timeControl`, `increment`, `selectedFen` | Setup-modal config |
| `whiteTime`, `blackTime` | Live clocks (seconds) |
| `history`, `historyIndex` | The undo stack — `gameState = history[historyIndex]` |
| `selectedPos` | Currently clicked square |
| `isAiVsAi` | Mode toggle |
| `aiStats` | Last search's stats, fed to `PerformancePanel` |

**Handlers:**
- `handleStartMatch()` — resets history, seeds clocks, flips `gameStarted`.
- `tryMove(from, to)` — calls `makeMove`, applies the increment, plays audio, pushes history.
- `handleUndo()` — steps `historyIndex` back.
- `handleSelectedSquare(row, col)` — click logic: select own piece → reselect → deselect → attempt move.
- `handlePromotionChoice(piece)` — resolves the promotion picker.

**Three `useEffect`s:**
1. **Clock countdown** — a 1s `setInterval` decrementing the active side's timer.
2. **AI move** — fires when it's the AI's turn, in a 250ms `setTimeout`, calling `minimaxWithStats(board, 6, isMaximizing, enPassantTarget)`.
3. **AI auto-promotion** — hardcoded to `'queen'`.

**Rendering:** the board is a flat map over `board.map(...).map(...)`, with CSS classes for light/dark squares, the in-check king, and last-move highlights. `bubbles` (legal destination markers) come from calling `findLegalMoves` on the selected piece.

> **⚠️ Two known issues here (roadmap B2):**
> 1. The AI `useEffect` dependency array is `[historyIndex, isAiVsAi, gameStarted]` — missing `board`, `currentTurn`, `status`, and `pendingPromotion`. Fragile now, and a race-condition source once the search becomes async.
> 2. The search runs **synchronously on the render thread**. Clocks freeze and the board can't repaint during an AI turn. This is the structural blocker for time-budgeted iterative deepening.

### `src/components/PerformancePanel.jsx` (76 lines)

Displays search stats. `formatMove` converts `{from, to}` to algebraic (`g1-f3`). `formatEval` converts centipawns to pawn units (`+1.50`), or renders `Mate in N` using the shared `MATE` constant imported from `minimax.js`.

### `src/components/SetupModal.jsx` (88 lines)

Pre-game modal: time-control presets, custom minutes/increment inputs, AI-vs-AI toggle, start button. Purely presentational — all state lives in `board.jsx`.

> `timeControl` and `increment` drive the *display* clocks but **never reach the search** — the AI always searches to fixed depth 6 regardless of time remaining.

### `src/pieces/pieceComponents.jsx` and `src/audio/audio.js`

`pieceComponents.jsx` exports `pieces[color][pieceType]` → a rendered `<Piece>` from `@chessire/pieces`. Note these are pre-instantiated JSX *elements*, not components.

`audio.js` preloads eight `Audio` objects and exports `playAudio(type)`, which rewinds and plays, swallowing browser autoplay-block errors.

---

## Testing & verification infrastructure

### `src/engine/perft.js` (113 lines)

**Perft** ("performance test") counts leaf nodes in the move tree to a fixed depth. Compared against published reference values, it's the gold standard for validating move generation.

| Function | Purpose |
|---|---|
| `perft(board, color, enPassantTarget, depth)` | Recursive node counter. |
| `perftDivide(board, color, enPassantTarget, depth)` | Per-root-move breakdown: `{divide: {"e2e4": 600, ...}, total}`. |
| `runPerft(board, color, enPassantTarget, maxDepth)` | Loops depths 1..maxDepth, logging timings. |
| `squareToAlgebraic`, `moveLabel` | Internal label helpers. |

**Why perft is trustworthy here:** it runs through `makeMoveInPlace`/`unmakeMove` — the *same* code path the search uses — so a green perft validates the search's move generation, not a parallel implementation.

**Why `perftDivide` matters:** when a total doesn't match, the divide breakdown tells you *which root move* is wrong, so you can descend into that branch and repeat. That's how the Position 5 promotion bug was localized (root → `e1d2` → `e7f6` → `d2e3` → `d8e8`, comparing against `python-chess` at each level).

> Note: `moveLabel` writes knight promotions as `=k`; standard UCI uses `n` (since `k` means king).

### `src/engine/__tests__/perft.test.js` — fast suite

Depth 1-4 across all six standard positions (startpos, Kiwipete, Position 3/4/4-mirrored/5/6), plus a `perftDivide` consistency test. Runs in ~1s.

### `src/engine/__tests__/perft.deep.test.js` — deep suite

Depth 5 across the same six positions. ~50s, so it's excluded from `npm test` and run via `npm run test:deep`.

Reference values were verified against **both** the chessprogramming wiki and Stockfish's own `tests/perft.sh`, cross-checked to agree.

### `src/ai/__tests__/minimax.test.js` — search invariants

Two classes of test:

1. **Equivalence invariants** — at fixed depth, alpha-beta must return the same score as plain minimax, and TT-on must equal TT-off. Run across startpos, Kiwipete, and a K+P endgame. If these diverge, you have a pruning or hashing bug.
2. **Mate scoring** — verified mate-in-1 and mate-in-3-ply positions must score `MATE - 1` and `MATE - 3` respectively, *identically at depths 4, 5, and 6* and with TT on and off.

All of these run with `verifyHash: true`, so every node of every test search also cross-checks its incremental hash against a from-scratch recompute.

### `src/engine/testZobrist.js` — standalone script (`node src/engine/testZobrist.js`)

Replays four move sequences and asserts two things: that transpositions (same position, different move order) produce identical hashes, and that the incremental hash matches a from-scratch recompute.

Sequences A/B end on a quiet move; **C/D deliberately end on a double pawn push** so an en-passant key is live in the final hash — that's the case that would otherwise pass by accident while an ep-hash bug was present.

### npm scripts

```
npm test        → vitest run --exclude "**/perft.deep.test.js"   (~11s, 18 tests)
npm run test:deep → vitest run perft.deep.test.js                (~50s, 6 tests)
npm run dev / build / preview / lint
```

---

## End-to-end flows

### A human clicks a square

```
board.jsx  handleSelectedSquare(row, col)
   ├─ no selection yet → setSelectedPos
   └─ have selection → tryMove(selectedPos, {row, col})
         └─ gameState.js  makeMove(state, from, to)
               ├─ legalMoves.js  findLegalMoves()      ← validate
               │     └─ moveGen.js validMoves()        ← pseudo-legal
               │     └─ check.js isKingInCheck()       ← legality sim
               ├─ applyMove.js  applyMove()            ← immutable new board
               ├─ promotion.js  pawnPromotion()        ← promotion pending?
               ├─ legalMoves.js hasNoLegalMoves()      ← checkmate/stalemate
               └─ fen.js serializePositionKey()        ← repetition tracking
         └─ pushToHistory() → setHistory / setHistoryIndex
         └─ audio.js playAudio(soundToPlay)
```

### The AI moves

```
board.jsx  useEffect (AI turn detected)
   └─ setTimeout 250ms
        └─ minimax.js  minimaxWithStats(board, 6, isMaximizing, enPassantTarget)
              ├─ zobrist.js computeInitialHash()       ← root hash
              └─ search() recursively:
                    ├─ zobrist.js computeInitialHash() ← verifyHash assert (if on)
                    ├─ TT probe (fromTTScore)
                    ├─ pst.js boardEvaluate()          ← at leaves
                    ├─ getAllMoves → legalMoves.js → moveGen.js / check.js
                    ├─ moveOrder() sort
                    ├─ moveMutation.js makeMoveInPlace()
                    ├─ zobrist.js updateHashForMove() + updateCastlingHash()
                    ├─ …recurse…
                    ├─ moveMutation.js unmakeMove()
                    └─ TT store (toTTScore)
        └─ setAiStats(stats)  → PerformancePanel
        └─ tryMove(result.move.from, result.move.to)   ← same path as a human move
```

### Perft runs

```
perft.test.js
   └─ boardSetup.js createInitialBoard(FEN, castling)
   └─ perft.js perft(board, color, ep, depth)
         ├─ check.js findKing / isKingInCheck / getPinnedSquares  ← precomputed once
         ├─ legalMoves.js findLegalMoves(..., precomputed)
         ├─ moveMutation.js makeMoveInPlace(..., move.promotion)
         ├─ …recurse…
         └─ moveMutation.js unmakeMove()
```

---

## Dead code and loose ends

| Item | Status |
|---|---|
| `src/ai/randomAI.js` | **Unused.** Nothing imports it. (The root-level `src/randomAI.js` was already deleted; this is a separate copy.) |
| `src/test.js` | **Broken legacy script.** Calls `runPerft(board, 'White', 'null', 7)` — passes the *string* `'null'` as the ep target, and depth 7 would run for hours. Superseded by the vitest suites. |
| `App.jsx` imports | `reactLogo`, `viteLogo`, `heroImg` are imported but never rendered. |
| `legalMoves.js` imports `applyMove` | Imported but unused (it uses `makeMoveInPlace` instead). |
| `gameState.js` `inititalBoard` | Assigned but unused (typo'd name too); `createInitialBoard` re-parses the FEN itself. |
| `fen.js` unused params | `halfMoveClock` / `fullMoveClock` accepted but ignored. |
| Duplicate castling-rights logic | `zobrist.js zobristCastlingRights` and `fen.js castlingRights` implement the same derivation separately. |
| `PerformancePanel.jsx:9` | Stale comment: `// Placeholder until TT is implemented` — the TT exists. |
| `src/README.md:33` | Describes a `moveOrder` NaN bug that was already fixed. |
