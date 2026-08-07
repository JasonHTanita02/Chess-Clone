import { createInitialBoard } from './engine/boardSetup.js'
import {perft, perftDivide} from './engine/perft.js'
const board = createInitialBoard()


for (let x = 1; x < 9; x++){
    let val = perft(board, 'White', null, x)
    console.log(`Depth${x}: ${val}`)
}

// console.log(perftDivide(board, 'White', null, 4))  