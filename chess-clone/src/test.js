import { createInitialBoard } from './engine/boardSetup.js'
import {perft} from './engine/perft.js'
const board = createInitialBoard()


for (let x = 1; x < 7; x++){
    let val = perft(board, 'White', null, x)
    console.log(`Depth${x}: ${val}`)
}

console.log('Depth')

// console.log(perftDivide(board, 'White', null, 4))  