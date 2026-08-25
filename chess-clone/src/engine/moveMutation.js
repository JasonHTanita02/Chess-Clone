export function makeMoveInPlace(board, fromRow, fromCol, toRow, toCol, promotionPiece = 'queen'){
    const movedPiece = board[fromRow][fromCol]

    const undo = {
        fromRow, fromCol, toRow, toCol, movedPiece,
        movedPieceHadMoved: movedPiece.hasMoved, //captures pieces original hasMoved value
        isCastle: false,
        kingToCol: null,
        rook: null,
        rookFromCol: null,
        rookToCol: null,
        rookHadMoved: null,
        capturedPiece: null,
        capturedRow: null,
        capturedCol: null
    }


    //Check to see if castling occured

    if (movedPiece.piece === 'king' && Math.abs(fromCol - toCol) >= 2){
        undo.isCastle = true
        board[fromRow][fromCol] = null
        movedPiece.hasMoved = true

        if (toCol >= 6){
            const rook = board[fromRow][7]
            undo.rook = rook
            undo.rookFromCol = 7
            undo.rookToCol = 5
            undo.rookHadMoved = rook.hasMoved
            undo.kingToCol = 6
 
            board[fromRow][7] = null
            board[fromRow][6] = movedPiece
            board[fromRow][5] = rook
        }else{
            const rook = board[fromRow][0]
            undo.rook = rook
            undo.rookFromCol = 0
            undo.rookToCol = 3
            undo.rookHadMoved = rook.hasMoved
            undo.kingToCol = 2

            board[fromRow][0] = null
            board[fromRow][2] = movedPiece
            board[fromRow][3] = rook
            rook.hasMoved = true
        }

        return undo
    }

    //Handling enPassant scenarios

    if (movedPiece.piece === 'pawn' && fromCol !== toCol && !board[toRow][toCol]){
        const capturedRow = movedPiece.color === 'White' ? toRow + 1 : toRow - 1
        undo.capturedPiece = board[capturedRow][toCol]
        undo.capturedRow = capturedRow
        undo.capturedCol = toCol
        board[capturedRow][toCol] = null
    }else if (board[toRow][toCol]){
        //Normal Capture
        undo.capturedPiece = board[toRow][toCol]
        undo.capturedRow = toRow
        undo.capturedCol = toCol
    }

    board[fromRow][fromCol] = null
    board[toRow][toCol] = movedPiece
    movedPiece.hasMoved = true //Returned undo object will mutate hasMoved in movedPiece object


    if (movedPiece.piece === 'pawn' && (toRow === 0 || toRow === 7)){
        movedPiece.piece = promotionPiece
        undo.promoted = true
    }
    return undo

}


export function unmakeMove(board, undo){
    const {fromRow, fromCol, movedPiece, movedPieceHadMoved} = undo

    movedPiece.hasMoved = movedPieceHadMoved //Reverts original hadMoved field

    // FIX: Revert pawn promotion back to pawn
    if (undo.promoted) {
        movedPiece.piece = 'pawn'
    }
    if (undo.isCastle){
        board[fromRow][undo.kingToCol] = null
        board[fromRow][fromCol] = movedPiece

        const {rook, rookFromCol, rookToCol, rookHadMoved} = undo
        board[fromRow][rookToCol] = null
        board[fromRow][rookFromCol] = rook
        rook.hasMoved = rookHadMoved
        return
    }

    const {toRow, toCol} = undo 

    board[toRow][toCol] = null
    board[fromRow][fromCol] = movedPiece

    if(undo.capturedPiece) {
        board[undo.capturedRow][undo.capturedCol] = undo.capturedPiece
    }

}