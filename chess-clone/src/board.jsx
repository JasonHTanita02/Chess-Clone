import {createInitialBoard, newBoard, validMoves, selectedSquare, findLegalMoves, hasNoLegalMoves} from './board.js'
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
    
    const selectedPiece = selectedPos ? board[selectedPos.row]?.[selectedPos.col] : null
    const bubbles = (selectedPiece && selectedPiece.color === currentTurn) ? findLegalMoves(board, currentTurn, selectedPos.row, selectedPos.col): []

    function handleSelectedSquare(row, col){
        if (gameState !== 'PLAYING'){
            return;
        }
        const result = selectedSquare(board, currentTurn, selectedPos, row, col);
        
        const {newPos, newBoardState, newTurn} = result

        setSelectedPos(newPos)
        setBoard(newBoardState)
        setCurrentTurn(newTurn)
        const status = hasNoLegalMoves(newBoardState, newTurn)

        if (status !== 'PLAYING'){
            setGameState(status)
        }

    }   



    return(
        <>
        {gameState === 'CHECKMATE' && (
        <div className="game-over-banner">
            Checkmate! {currentTurn === 'White' ? 'Black' : 'White'} Wins!
        </div>
        )}
        {gameState === 'STALEMATE' && (
        <div className="game-over-banner">
            Stalemate! The game ends in a Draw.
        </div>
        )}
            <div className = "Chess-Board">
                {board.map((row, rowIndex) => (
                    <React.Fragment key={rowIndex}>
                        {row.map((col, colIndex) =>(
                        <div className="chessSquare"
                        key={colIndex}
                        onClick = {()=>handleSelectedSquare(rowIndex, colIndex)}
                        >{col ? pieces[col.color][col.piece]: null}
                         {bubbles.some(move=> move.row === rowIndex && move.col === colIndex) ? <div className="moveBubble"></div> : null}
                        </div>
                    ))}
                    </React.Fragment>
                ))}

            </div>
                
        </>
    )
}