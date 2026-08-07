import moveSound from '../assets/audio/chessMove.mp3'
import castleSound from '../assets/audio/castle.mp3'
import checkSound from '../assets/audio/check.mp3'
import captureSound from '../assets/audio/chessCapture.mp3'
import startSound from '../assets/audio/game-start.mp3'
import endSound from '../assets/audio/game-end.mp3'
import promotionSound from '../assets/audio/promotion.mp3'
import invalidSound from '../assets/audio/illegalMove.mp3'



const sounds = {
   move: new Audio(moveSound),
   castle: new Audio(castleSound),
   check: new Audio(checkSound),
   capture: new Audio(captureSound),
   start: new Audio(startSound),
   end: new Audio(endSound),
   promotion: new Audio(promotionSound),
   invalid: new Audio(invalidSound)
}



export function playAudio(type){
   if (sounds[type]) {
      sounds[type].currentTime = 0 // Rewind to start if clicked rapidly
      sounds[type].volume = 1
      sounds[type].play().catch(err => console.log("Audio play blocked by browser:", err))
   }
}

