// import {createInitialBoard, newBoard, validMoves, selectedSquare, findLegalMoves, hasNoLegalMoves, pawnPromotion, applyPromotion, playAudio, isKingInCheck, findKing, serializePositionKey} from './board.js'
import './board.css'
import React, {useState, useEffect} from 'react'
import {pieces} from './pieces/pieceComponents.jsx'
import {randomAI} from './ai/randomAI.js'
import {minimax} from './ai/minimax.js'

import { createInitialGameState, makeMove, resolvePromotion, pushToHistory, undo } from './engine/gameState.js'
import { findLegalMoves } from './engine/legalMoves.js'
import { isKingInCheck, findKing } from './engine/check.js'
import { playAudio } from './audio/audio.js'

import {boardEvaluate} from './engine/pst.js'

export function CreateBoard(){
    const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const [history, setHistory] = useState([createInitialGameState(FEN)])
    const [historyIndex, setHistoryIndex] = useState(0)
    const [selectedPos, setSelectedPos] = useState(null)
    const [isAiVsAi, setIsAiVsAi] = useState(false)


    //Able to index gameStates, maintains its order
    const gameState = history[historyIndex]
    const { board, currentTurn, status, enPassantTarget, pendingPromotion, lastMove} = gameState

    // console.log(boardEvaluate(board))


    const gameOverMessages = {
        CHECKMATE: `Checkmate! ${currentTurn === 'White' ? 'Black' : 'White'} Wins!`,
        STALEMATE: 'Stalemate! The game ends in a Draw.',
        DRAW_FIFTY_MOVE: 'Fifty-move rule reached — the game ends in a Draw.',
        DRAW_REPETITION: 'Position repeated 3 times — the game ends in a Draw.'
    }

    
    function tryMove(from, to){
        const {nextState, soundToPlay, illegal} = makeMove(gameState, from, to)
        if (illegal){
            playAudio('invalid')
            return
        }
        playAudio(soundToPlay)

        const result = pushToHistory(history, historyIndex, nextState)
        setHistory(result.history)
        setHistoryIndex(result.historyIndex)
        setSelectedPos(null)

    }


    function handleUndo(){
        setHistoryIndex(prev => undo(prev))
        setSelectedPos(null)
    }


    function handleSelectedSquare(row,col){
        if (status !== 'PLAYING' || pendingPromotion){
            return
        }

        if (isAiVsAi) return
        //If user selects a piece
        if (!selectedPos){
            const piece = board[row][col]
            if (piece && piece.color === currentTurn){
                setSelectedPos({row, col})
            }
            return
        }   


        //If user selects same piece again
        if (selectedPos.row === row && selectedPos.col === col){
            setSelectedPos(null)
            return
        }

        //If User picks different piece of same color, reselect that one
        const piece = board[row][col]
        if (piece && piece.color === currentTurn){
            setSelectedPos({row, col})
            return
        }

        // only does move when piece is selected and new square is selected  
        tryMove(selectedPos, {row,col})
    }

    function handlePromotionChoice(chosenPiece){
        playAudio('promotion')
        const nextState = resolvePromotion(gameState, chosenPiece)
        const result = pushToHistory(history, historyIndex, nextState)
        setHistory(result.history)
        setHistoryIndex(result.historyIndex)
        if (nextState.status === 'CHECKMATE' || nextState.status === 'STALEMATE'){
            playAudio('end')
        }
    }

    useEffect(() => {
        if (status !== 'PLAYING' || pendingPromotion) return
        const isAiTurn = isAiVsAi || currentTurn === 'Black'
        if (!isAiTurn) return

        const timer = setTimeout(() => {
            const isMaximizing = currentTurn === 'White'
            const aiMove = minimax(board, 4, isMaximizing, enPassantTarget)
            // console.log("hello1: ",aiMove.move.from)
            // console.log("hello2: ", aiMove.move.to)
            if (aiMove){
                tryMove(aiMove.move.from, aiMove.move.to)
            } 
        }, 250)
        return () => clearTimeout(timer)
    }, [historyIndex, isAiVsAi])

    useEffect(() => {
        if (pendingPromotion) {
            const isAiTurn = isAiVsAi || currentTurn === 'Black'
            if (isAiTurn) handlePromotionChoice('queen')
        }
    }, [pendingPromotion])



    const selectedPiece = selectedPos ? board[selectedPos.row]?.[selectedPos.col] : null

    //Should find faster way of doing this
    const bubbles = (selectedPiece && selectedPiece.color === currentTurn)
        ? findLegalMoves(board, currentTurn, selectedPos.row, selectedPos.col, enPassantTarget)
        : []

    const kingInCheck = isKingInCheck(board, currentTurn)
    const kingsPos = kingInCheck ? findKing(board, currentTurn) : null
    return(
    <>
    <div className="board-wrapper">

        {gameOverMessages[status] && (
            <div className="game-over-banner">{gameOverMessages[status]}</div>
        )}

        <div className="controls">
            <button onClick={handleUndo} disabled={historyIndex === 0}>
                Undo
            </button>
        </div>

        {/* Promotion Modal - Only shows when a promotion is pending */}
        

        <div className="Chess-Board">
            {pendingPromotion !== null && (
            <div
                className="promotion-picker"
                style={{
                    gridColumn: pendingPromotion.col + 1,
                    gridRow: currentTurn === 'White' ? '1 / 5' : '5 / 9',
                }}
            >
                {['queen', 'rook', 'bishop', 'knight'].map(pieceType => (
                    <div
                        key={pieceType}
                        className="promotion-option"
                        onClick={() => handlePromotionChoice(pieceType)}
                    >
                        {pieces[currentTurn][pieceType]}
                    </div>
                ))}
            </div>
            )}
            {board.map((row, rowIndex) => (
                <React.Fragment key={rowIndex}>
                    {row.map((col, colIndex) => (
                        <div
                            className={`${(rowIndex + colIndex) % 2 === 0 ? 'lightSquare' : 'darkSquare'}${
                            kingsPos && kingsPos.row === rowIndex && kingsPos.col === colIndex ? ' in-check' : ''
                        }${
                            lastMove && (
                                (lastMove.from.row === rowIndex && lastMove.from.col === colIndex) ||
                                (lastMove.to.row === rowIndex && lastMove.to.col === colIndex)
                            ) ? ' last-move-highlight' : ''
                        }`}
                            key={colIndex}
                            onClick={() => handleSelectedSquare(rowIndex, colIndex)}
                        >
                            {col ? pieces[col.color][col.piece] : null}
                            {bubbles.some(move => move.row === rowIndex && move.col === colIndex) ? (
                                <div className="moveBubble"></div>
                            ) : null}
                        </div>
                    ))}
                </React.Fragment>
            ))}
        </div>

    </div>
    </>
)
}