import {createInitialBoard, newBoard, validMoves, selectedSquare, findLegalMoves, hasNoLegalMoves, pawnPromotion, applyPromotion, playAudio, isKingInCheck, findKing, serializePositionKey} from './board.js'
import './board.css'
import React, {useState} from 'react'
import { Piece } from "@chessire/pieces"; // Default import also works



const BlackKnight = () => <Piece color="black" piece="N" width={48}></Piece>
const BlackRook = () => <Piece color="black" piece="R" width={48}></Piece>
const BlackQueen = () => <Piece color="black" piece="Q" width={48}></Piece>
const BlackKing = () => <Piece color="black" piece="K" width={48}></Piece>
const BlackBishop = () => <Piece color="black" piece="B" width={48}></Piece>
const BlackPawn = () => <Piece color="black" piece="P" width={48}></Piece>

const WhiteKnight = () => <Piece color="white" piece="N" width={48}></Piece>
const WhiteRook = () => <Piece color="white" piece="R" width={48}></Piece>
const WhiteQueen = () => <Piece color="white" piece="Q" width={48}></Piece>
const WhiteKing = () => <Piece color="white" piece="K" width={48}></Piece>
const WhiteBishop = () => <Piece color="white" piece="B" width={48}></Piece>
const WhitePawn = () => <Piece color="white" piece="P" width={48}></Piece>


const pieces = {
    Black: {
        rook: <BlackRook/>,
        queen: <BlackQueen/>,
        king: <BlackKing/>,
        knight: <BlackKnight/>,
        bishop: <BlackBishop/>,
        pawn: <BlackPawn/>
    },
    White: {
        rook: <WhiteRook/>,
        queen: <WhiteQueen/>,
        king: <WhiteKing/>,
        knight: <WhiteKnight/>,
        bishop: <WhiteBishop/>,
        pawn: <WhitePawn/>
    }
}



export function CreateBoard(){
    const [board ,setBoard] = useState(createInitialBoard())
    const [selectedPos, setSelectedPos] = useState(null)
    const [currentTurn, setCurrentTurn] = useState('White')
    const [gameState, setGameState] = useState('PLAYING')
    const [promotionSquare, setPromotionSquare] = useState(null)
    const [enPassantTarget, setEnPassantTarget] = useState(null)
    const [halfMoveClock, setHalfMoveClock] = useState(0)
    const [fullMoveNumber, setFullMoveNumber] = useState(1)
    const [positionCounts, setPositionCounts] = useState(new Map())


    const gameOverMessages = {
        CHECKMATE: `Checkmate! ${currentTurn === 'White' ? 'Black' : 'White'} Wins!`,
        STALEMATE: 'Stalemate! The game ends in a Draw.',
        DRAW_FIFTY_MOVE: 'Fifty-move rule reached — the game ends in a Draw.',
        DRAW_REPETITION: 'Position repeated 3 times — the game ends in a Draw.'
    }
        
    const selectedPiece = selectedPos ? board[selectedPos.row]?.[selectedPos.col] : null
    const bubbles = (selectedPiece && selectedPiece.color === currentTurn) ? findLegalMoves(board, currentTurn, selectedPos.row, selectedPos.col, enPassantTarget): []

    const kingInCheck = isKingInCheck(board, currentTurn)
    const kingsPos = kingInCheck ? findKing(board, currentTurn) : null

    const gameHistory = {

    }

    function handlePromotionChoice(chosenPiece){
        const {boardCopy, nextTurn, nextGameState} = applyPromotion(board, promotionSquare, currentTurn, chosenPiece)
        playAudio('promotion')


        const nextHalfMoveClock = 0
        setHalfMoveClock(nextHalfMoveClock)

        let nextFullMoveNumber = fullMoveNumber
        if (currentTurn === 'Black'){
            nextFullMoveNumber = fullMoveNumber + 1
            setFullMoveNumber(nextFullMoveNumber)
        }

        setEnPassantTarget(null)
        setBoard(boardCopy)
        setCurrentTurn(nextTurn)
        setPromotionSquare(null)

        if (nextGameState === 'CHECKMATE' || nextGameState === 'STALEMATE'){
            playAudio('end')
            setGameState(nextGameState)
            return
        }

        // nextHalfMoveClock is always 0 right after a promotion, so the 50-move
        // check can never fire here — but repetition absolutely can, so it still needs checking
        const key = serializePositionKey(boardCopy, nextTurn, null)
        const newMap = new Map(positionCounts)
        const newCount = (newMap.get(key) ?? 0) + 1
        newMap.set(key, newCount)
        setPositionCounts(newMap)
        if (newCount >= 3){
            setGameState('DRAW_REPETITION')
            return
        }

        setGameState(nextGameState)
    }

    function handleSelectedSquare(row, col){
        if (gameState !== 'PLAYING' || promotionSquare !== null){
            return;
        }

        const movingPiece = selectedPos ? board[selectedPos.row][selectedPos.col] : null
        
        const result = selectedSquare(board, currentTurn, selectedPos, row, col, enPassantTarget)
        
        const {newPos, newBoardState, newTurn} = result

        const moveHappened = newTurn !== currentTurn && selectedPos && movingPiece
        
       

        //Illegal move, play noise if user selects piece with no valid moves while in check
        const kingCurrentlyInCheck = isKingInCheck(board, currentTurn)
        const piece = board[row][col]
        if (piece && piece.color === currentTurn && kingCurrentlyInCheck && findLegalMoves(board, piece.color, row, col, enPassantTarget).length === 0){
            playAudio('invalid')
        }



         // Compute this ONCE, use everywhere (sound + halfmove clock)
        const wasCapture = movingPiece && (board[row][col] !== null || (movingPiece.piece === 'pawn' && selectedPos?.col !== col))
        const wasPawnMove = movingPiece && movingPiece.piece === 'pawn'
        //Checks valid moves

        if (moveHappened){
            const isCheck = isKingInCheck(newBoardState, newTurn)
            if (isCheck) {
                playAudio('check');
            }
            else if (movingPiece.piece === 'king' && Math.abs(col - selectedPos.col) >= 2) {
            playAudio('castle');
            } 
            // 2. Check for Capture (destination square had an enemy piece OR was en passant)
            else if (board[row][col] !== null || (movingPiece.piece === 'pawn' && selectedPos.col !== col)) {
                playAudio('capture');
            } 
            // 3. Regular Move
            else {
                playAudio('move');
            }
        }

         // Compute the NEXT en passant target locally — this is the value
        // that reflects the move just made, not the stale closure value
        let nextEnPassantTarget = null
        if (moveHappened){
            if (movingPiece.piece === 'pawn' && Math.abs(row - selectedPos.row) === 2){
                const skippedRow = (selectedPos.row + row) / 2
                nextEnPassantTarget = { row: skippedRow, col: col }
            }
            setEnPassantTarget(nextEnPassantTarget)
        }

    let nextHalfMoveClock = halfMoveClock
    let nextFullMoveNumber = fullMoveNumber
    if (moveHappened){
        nextHalfMoveClock = (wasCapture || wasPawnMove) ? 0 : halfMoveClock + 1
        setHalfMoveClock(nextHalfMoveClock)

        if (currentTurn === 'Black'){
            nextFullMoveNumber = fullMoveNumber + 1
            setFullMoveNumber(nextFullMoveNumber)
        }
    }


        const pendingPromotion = pawnPromotion(newBoardState, currentTurn, row, col)
        // Call promotionSquare on piece, if null continue else suspend board state
        

    
        setSelectedPos(newPos)
        setBoard(newBoardState)

    
        if (pendingPromotion){
            playAudio('promotion')
            setPromotionSquare(pendingPromotion)
            return
        }

        // Doesnt reach here, pending promotion works as intended
        setCurrentTurn(newTurn)



        const status = hasNoLegalMoves(newBoardState, newTurn, nextEnPassantTarget)
        if (status === 'CHECKMATE' || status === 'STALEMATE') {
            playAudio('end');
            setGameState(status)

            return
        }

        if (nextHalfMoveClock >= 100){
            setGameState('DRAW_FIFTY_MOVE')
        return
        }

        if (moveHappened){
            const key = serializePositionKey(newBoardState, newTurn, nextEnPassantTarget)
            const newMap = new Map(positionCounts)
            const newCount = (newMap.get(key) ?? 0) + 1
            newMap.set(key, newCount)
            setPositionCounts(newMap)
            if (newCount >= 3){
                setGameState('DRAW_REPETITION')
                return
            }
        }

        setGameState(status)

    }   



    return(
        <>
        <div className="board-wrapper">

        
        {gameOverMessages[gameState] && (
            <div className="game-over-banner">{gameOverMessages[gameState]}</div>
        )}



        {/* Promotion Modal - Only shows when promotionSquare has a value */}
        {promotionSquare !== null && (
        <div className="promotion-overlay">
            <h3>Choose Promotion:</h3>
            <select defaultValue="" onChange={(e) => e.target.value && handlePromotionChoice(e.target.value)}>
            <option value="" disabled>Select a piece</option>
            <option value="queen">Queen</option>
            <option value="rook">Rook</option>
            <option value="bishop">Bishop</option>
            <option value="knight">Knight</option>
            </select>
        </div>
        )}
            <div className = "Chess-Board">
                {board.map((row, rowIndex) => (
                    <React.Fragment key={rowIndex}>
                        {row.map((col, colIndex) =>(
                        <div className ={`${(rowIndex + colIndex) % 2 === 0 ? 'lightSquare' : 'darkSquare'}${
                                            kingsPos && kingsPos.row === rowIndex && kingsPos.col === colIndex ? ' in-check' : ''
                                        }`}
                        key={colIndex}
                        onClick = {()=>handleSelectedSquare(rowIndex, colIndex)}
                        >{col ? pieces[col.color][col.piece]: null}
                         {bubbles.some(move=> move.row === rowIndex && move.col === colIndex) ? <div className="moveBubble"></div> : null}
                        </div>
                    ))}
                    </React.Fragment>
                ))}

            </div>
        </div>
                
        </>
    )
}