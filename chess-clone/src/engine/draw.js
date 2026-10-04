export function isInsufficientMaterial(board) {
  const minors = { White: 0, Black: 0 }
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c]
      if (!sq || sq.piece === 'king') continue
      if (sq.piece === 'pawn' || sq.piece === 'rook' || sq.piece === 'queen') return false
      minors[sq.color]++                     // bishop or knight
    }
  }
  // K vs K, K+B vs K, K+N vs K
  return minors.White + minors.Black <= 1
}