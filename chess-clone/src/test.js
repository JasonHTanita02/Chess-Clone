import { createInitialBoard } from './engine/boardSetup.js'
import {runPerft} from './engine/perft.js'
const board = createInitialBoard()


const result = runPerft(board, 'White', 'null', 7)
// console.log(perftDivide(board, 'White', null, 4))  