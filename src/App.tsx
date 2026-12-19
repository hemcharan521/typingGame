import React from 'react'
import { GameArea } from './components/GameArea'
import { HUD } from './components/HUD'
import { Menu } from './components/Menu'
import { UpgradePick } from './components/UpgradePick'
import { useGameStore } from './store/gameStore'
import { useTypingInput } from './hooks/useTypingInput'
import { useGameLoop } from './hooks/useGameLoop'

export const App: React.FC = () => {
  // Hook up input handling
  useTypingInput()

  // Hook up game loop
  useGameLoop()

  const gamePhase = useGameStore((state) => state.gamePhase)

  return (
    <div className="app" style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <GameArea />

      {(gamePhase === 'menu' || gamePhase === 'gameover') && <Menu />}
      {gamePhase === 'upgradePick' && <UpgradePick />}
      {(gamePhase === 'playing' || gamePhase === 'bossIntro') && <HUD />}
    </div>
  )
}

export default App