import './board.css'
import React, { useState, useEffect } from 'react'
import { PerformancePanel } from './components/PerformancePanel.jsx'
import { SetupModal } from './components/SetupModal.jsx' // Don't forget to import SetupModal!
import { pieces } from './pieces/pieceComponents.jsx'
import { minimaxWithStats } from './ai/minimax.js'
import { computeInitialHash } from './engine/zobrist.js'

import { createInitialGameState, makeMove, resolvePromotion, pushToHistory, undo } from './engine/gameState.js'
import { findLegalMoves } from './engine/legalMoves.js'
import { isKingInCheck, findKing } from './engine/check.js'
import { playAudio } from './audio/audio.js'

export function CreateBoard() {
    // --- 1. Move Setup & Timer State INSIDE CreateBoard ---
    const [gameStarted, setGameStarted] = useState(false)
    const [timeControl, setTimeControl] = useState(180) // 3 minutes
    const [increment, setIncrement] = useState(2) // 2 seconds increment
    const [selectedFen, setSelectedFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')

    // Live match timers (in seconds)
    const [whiteTime, setWhiteTime] = useState(180)
    const [blackTime, setBlackTime] = useState(180)

    // Match State
    const [history, setHistory] = useState([createInitialGameState(selectedFen)])
    const [historyIndex, setHistoryIndex] = useState(0)
    const [selectedPos, setSelectedPos] = useState(null)
    const [isAiVsAi, setIsAiVsAi] = useState(false)
    const [aiStats, setAiStats] = useState(null)

    const gameState = history[historyIndex]
    const { board, currentTurn, status, enPassantTarget, pendingPromotion, lastMove, halfMoveClock } = gameState

    const gameOverMessages = {
        CHECKMATE: `Checkmate! ${currentTurn === 'White' ? 'Black' : 'White'} Wins!`,
        STALEMATE: 'Stalemate! The game ends in a Draw.',
        DRAW_FIFTY_MOVE: 'Fifty-move rule reached — the game ends in a Draw.',
        DRAW_REPETITION: 'Position repeated 3 times — the game ends in a Draw.',
        DRAW_INSUFFICIENT: 'Insufficient material — the game ends in a Draw.'
    }

    // Start Match Handler
    function handleStartMatch() {
        setHistory([createInitialGameState(selectedFen)])
        setHistoryIndex(0)
        setWhiteTime(timeControl)
        setBlackTime(timeControl)
        setGameStarted(true)
    }

    // Clock Countdown Effect
    useEffect(() => {
        if (!gameStarted || status !== 'PLAYING' || pendingPromotion) return

        const timer = setInterval(() => {
            if (currentTurn === 'White') {
                setWhiteTime((prev) => {
                    if (prev <= 1) {
                        clearInterval(timer)
                        return 0
                    }
                    return prev - 1
                })
            } else {
                setBlackTime((prev) => {
                    if (prev <= 1) {
                        clearInterval(timer)
                        return 0
                    }
                    return prev - 1
                })
            }
        }, 1000)

        return () => clearInterval(timer)
    }, [gameStarted, currentTurn, status, pendingPromotion])

    function tryMove(from, to) {
        const { nextState, soundToPlay, illegal } = makeMove(gameState, from, to)
        if (illegal) return

        // Add time increment to the player who just moved
        if (currentTurn === 'White') {
            setWhiteTime((prev) => prev + increment)
        } else {
            setBlackTime((prev) => prev + increment)
        }

        playAudio(soundToPlay)
        const result = pushToHistory(history, historyIndex, nextState)
        setHistory(result.history)
        setHistoryIndex(result.historyIndex)
        setSelectedPos(null)
    }

    function handleUndo() {
        setHistoryIndex(prev => undo(prev))
        setSelectedPos(null)
    }

    function handleSelectedSquare(row, col) {
        if (status !== 'PLAYING' || pendingPromotion || isAiVsAi) return

        if (!selectedPos) {
            const piece = board[row][col]
            if (piece && piece.color === currentTurn) {
                setSelectedPos({ row, col })
            }
            return
        }   

        if (selectedPos.row === row && selectedPos.col === col) {
            setSelectedPos(null)
            return
        }

        const piece = board[row][col]
        if (piece && piece.color === currentTurn) {
            setSelectedPos({ row, col })
            return
        }

        tryMove(selectedPos, { row, col })
    }

    function handlePromotionChoice(chosenPiece) {
        playAudio('promotion')
        const nextState = resolvePromotion(gameState, chosenPiece)
        const result = pushToHistory(history, historyIndex, nextState)
        setHistory(result.history)
        setHistoryIndex(result.historyIndex)
        if (nextState.status === 'CHECKMATE' || nextState.status === 'STALEMATE') {
            playAudio('end')
        }
    }

    // AI Move Effect
    useEffect(() => {
    if (!gameStarted || status !== 'PLAYING' || pendingPromotion) return
    if (historyIndex !== history.length - 1) return   // not at the tip — user is browsing history, don't auto-move
    const isAiTurn = isAiVsAi || currentTurn === 'Black'
    if (!isAiTurn) return

    
    
    const timer = setTimeout(() => {
        const gameHashes = []
        for (let i = historyIndex - 1; i >= 0 && historyIndex - i <= halfMoveClock; i--) {
            const s = history[i]
            const { hash_high, hash_low } = computeInitialHash(s.board, s.currentTurn, s.enPassantTarget)
            gameHashes.push(`${hash_high}|${hash_low}`)
        }
        const isMaximizing = currentTurn === 'White'
        const { result, stats } = minimaxWithStats(board, 6, isMaximizing, enPassantTarget, {gameHashes, halfMoveClock})
        setAiStats(stats)
        if (result && result.move) {
            tryMove(result.move.from, result.move.to)
        }
    }, 250)
    return () => clearTimeout(timer)
}, [historyIndex, isAiVsAi, gameStarted])

    //Currently hardcoded to autopromote to a queen.
    useEffect(() => {
        if (pendingPromotion) {
            const isAiTurn = isAiVsAi || currentTurn === 'Black'
            if (isAiTurn) handlePromotionChoice('queen')
        }
    }, [pendingPromotion])

    const selectedPiece = selectedPos ? board[selectedPos.row]?.[selectedPos.col] : null
    const bubbles = (selectedPiece && selectedPiece.color === currentTurn)
        ? findLegalMoves(board, currentTurn, selectedPos.row, selectedPos.col, enPassantTarget)
        : []

    const kingInCheck = isKingInCheck(board, currentTurn)
    const kingsPos = kingInCheck ? findKing(board, currentTurn) : null

    function formatTime(totalSeconds) {
        const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
        const secs = (totalSeconds % 60).toString().padStart(2, '0')
        return `${mins}:${secs}`
    }

    return (
        <div className="main-layout">
            {!gameStarted && (
                <SetupModal
                    timeControl={timeControl}
                    setTimeControl={setTimeControl}
                    increment={increment}
                    setIncrement={setIncrement}
                    isAiVsAi={isAiVsAi}
                    setIsAiVsAi={setIsAiVsAi}
                    onStartMatch={handleStartMatch}
                />
            )}

            {/* LEFT COLUMN: Performance Panel */}
            <div className="layout-column left">
                <PerformancePanel stats={aiStats} />
            </div>

            {/* CENTER COLUMN: Chessboard */}
            <div className="layout-column center">
                <div className="board-wrapper">
                    {gameOverMessages[status] && (
                        <div className="game-over-banner">{gameOverMessages[status]}</div>
                    )}

                    <div className="controls">
                        <button onClick={handleUndo} disabled={historyIndex === 0}>
                            Undo
                        </button>
                    </div>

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
            </div>

            {/* RIGHT COLUMN: Live Timers */}
            <div className="layout-column right">
                <div className="timer-panel">
                    <div className="timer-display black-timer">{formatTime(blackTime)}</div>
                    <div className="timer-divider" />
                    <div className="timer-display white-timer">{formatTime(whiteTime)}</div>
                </div>
            </div>
        </div>
    )
}