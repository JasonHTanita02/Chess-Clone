import { createInitialBoard } from './boardSetup.js'
import { applyMove } from './applyMove.js'
import { findLegalMoves, hasNoLegalMoves } from './legalMoves.js'
import { isKingInCheck } from './check.js'
import { pawnPromotion, applyPromotion } from './promotion.js'
import { serializePositionKey } from './fen.js'

const flipTurn = { White: 'Black', Black: 'White' }

export function createInitialGameState(FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    

    const state = FEN.trim().split(/\s+/)
    
    // console.log(state)
    const inititalBoard = state[0]
    const currTurn = state[1] === 'w' ? 'White': 'Black'
    const castlingRights = state[2]
    const enPassant = state[3]
    const halfMove = state[4]
    const fullMove = state[5]


      return {
        board: createInitialBoard(FEN, castlingRights),
        currentTurn: currTurn,
        status: 'PLAYING',
        enPassantTarget: null,
        halfMoveClock: Number(halfMove),
        fullMoveNumber: Number(fullMove),
        positionCounts: new Map(),
        pendingPromotion: null,
        lastMove: null
    }
}

export function makeMove(state, from, to){
    console.log(state)
    const { board, currentTurn, enPassantTarget, halfMoveClock, fullMoveNumber, positionCounts } = state
    const movingPiece = board[from.row][from.col]
    console.log("from: ",from, "to: ", to)
    //If user selected empty square or enemy piece
    if (!movingPiece || movingPiece.color !== currentTurn){
        return{
            nextState: state,
            soundToPlay: null,
            illegal: true
        }
    }

    const legal = findLegalMoves(board, currentTurn, from.row, from.col, enPassantTarget)
    console.log("legal moves: ", legal)
    let isLegalMove = false
    for (const move of legal){
        if (move.row === to.row && move.col === to.col){
            isLegalMove = true
            break
        }
    }
    //if no legal move is found above, return same state
    if (!isLegalMove){
        return{
            nextState: state,
            soundToPlay: null,
            illegal: true
        }
    }

    //Only reaches here if a valid piece was moved.
    //No changes to board / turn yet
    console.log('valid move detected')

    //Checks if it was a capture/pawn/castling move
    const wasPawnMove = movingPiece.piece === 'pawn'
    const wasCapture = board[to.row][to.col] !== null || (wasPawnMove && from.col !== to.col)
    const wasCastle = movingPiece.piece === 'king' && Math.abs(to.col - from.col) >= 2

    console.log(wasPawnMove, wasCapture, wasCastle)
    //Applies the move and generates the new board, flip turn to other player
    const newBoardState = applyMove(board, from.row, from.col, to.row, to.col)

    const nextTurn = flipTurn[currentTurn]


    //With updated board check if it was a double pawn move.
    let nextEnPassantTarget = null
    if (wasPawnMove && Math.abs(to.row - from.row) === 2){
        nextEnPassantTarget = {
            row: (from.row + to.row) / 2,
            col: to.col
        }
        console.log("row: ",nextEnPassantTarget.row , "col: ", nextEnPassantTarget.col)
    }

    //if a piece was captured or a pawn was pushed reset halfMoveClock to 0 otherwise add 1
    const nextHalfMoveClock = (wasCapture || wasPawnMove) ? 0 : halfMoveClock + 1

    //Only increment fullMove counter if it was blacks turn.
    const nextFullMoveNumber = currentTurn === 'Black' ? fullMoveNumber + 1 : fullMoveNumber

    //Use new board state to see if a pawn promotion occurs.
    const pending = pawnPromotion(newBoardState, currentTurn, to.row, to.col)


    let soundToPlay


    if (isKingInCheck(newBoardState, nextTurn)){
        soundToPlay = 'check'
    }else if (wasCastle){
        soundToPlay = 'castle'
    }else if (wasCapture){
        soundToPlay = 'capture'
    }else{
        soundToPlay = 'move'
    }

    //If pawn promotion
    if (pending){
        return{
            nextState: {
                ...state, // 1. Copies: castlingRights, gameStatus, players, etc.
                board: newBoardState, // 2. Overwrites only what changed
                halfMoveClock: nextHalfMoveClock,
                fullMoveNumber: nextFullMoveNumber,
                enPassantTarget: nextEnPassantTarget,
                pendingPromotion: pending,
                lastMove: { from, to }
            },
            soundToPlay: 'promotion',
            illegal: false
        }
    }

    //Checks if game is over
    const status = hasNoLegalMoves(newBoardState, nextTurn, nextEnPassantTarget)
    //Only does pieces, castling, enPassantTargets TODO: Finish FEN String
    const key = serializePositionKey(newBoardState, nextTurn, nextEnPassantTarget)
    // console.log("key: ", key)

    
    //Adds old map values to new map
    //Very expensive, garbage collection
    //TODO: Refactor this eventually with use of bitboard/ do/undo move
    const newPositionCounts = new Map (positionCounts)

    //If key doesnt exist, fallback to 0 and then add 1
    const newCount = (newPositionCounts.get(key) ?? 0) + 1
    //Hash key into map with newcount
    newPositionCounts.set(key, newCount)

    //Checks to see if game ended in draw or repetition after hasing
    let finalStatus = status
    if (status === 'PLAYING' && nextHalfMoveClock >= 100) {
        finalStatus = 'DRAW_FIFTY_MOVE'
    }
    if (status === 'PLAYING' && newCount >= 3) {
        finalStatus = 'DRAW_REPETITION'
    }

    //Returns new state
    return {
        nextState: {
            board: newBoardState,
            currentTurn: nextTurn,
            status: finalStatus,
            enPassantTarget: nextEnPassantTarget,
            halfMoveClock: nextHalfMoveClock,
            fullMoveNumber: nextFullMoveNumber,
            positionCounts: newPositionCounts,
            pendingPromotion:  null,
            lastMove: {from, to}
        },
        soundToPlay: (finalStatus === 'CHECKMATE' || finalStatus === 'STALEMATE') ? 'end' : soundToPlay,
        illegal: false
    }
}


export function resolvePromotion(state, chosenPiece){
    const {board, pendingPromotion, currentTurn, fullMoveNumber, positionCounts} = state
    //Grab news board, turn and gamestate after applying Promotion
    const {boardCopy, nextTurn, nextGameState} = applyPromotion(board, pendingPromotion, currentTurn, chosenPiece)


    const nextFullMoveNumber = currentTurn === 'Black' ? fullMoveNumber + 1 : fullMoveNumber
    const key = serializePositionKey(boardCopy, nextTurn, null)
    const newPositionCounts = new Map(positionCounts)
    const newCount = (newPositionCounts.get(key) ?? 0) + 1
    newPositionCounts.set(key, newCount)

    //Checks if position occured 3 times already.
    const finalStatus = (nextGameState === 'PLAYING' && newCount >= 3) ? 'DRAW_REPETITION' : nextGameState


    return {
        ...state,
        board: boardCopy,
        currentTurn: nextTurn,
        status: finalStatus,
        enPassantTarget: null,
        halfMoveClock: 0,
        fullMoveNumber: nextFullMoveNumber,
        positionCounts: newPositionCounts,
        pendingPromotion: null
    }
}


// --- Undo history helpers (pure, no React) ---
export function pushToHistory(history, historyIndex, newState) {

    //O(n) when copying over histories and ...truncated but it only copies pointers so its neglible.
    const truncated = history.slice(0, historyIndex + 1) //Grabs all the current states
    const newHistory = [...truncated, newState] // adds extra state
    return { history: newHistory, historyIndex: newHistory.length - 1 } //returns new game state and index
}

export function undo(historyIndex) {
    return Math.max(0, historyIndex - 1)
}