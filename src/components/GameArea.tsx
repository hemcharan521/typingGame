import React from 'react'
import { useGameStore } from '../store/gameStore'
import { WordComponent } from './Word'

export const GameArea: React.FC = () => {
  const words = useGameStore((state) => state.words)
  const lockedWordId = useGameStore((state) => state.lockedWordId)
  const boss = useGameStore((state) => state.boss)
  const overdriveActive = useGameStore((state) => state.overdriveActive)

  const obscured = boss?.id === 'inkBlot' && !useGameStore.getState().activeUpgrades.includes('ink-solvent')

  return (
    <div
      id="game-area"
      className="game-area"
      tabIndex={0}
      role="application"
      aria-label="Typing game area"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Visual cue line showing where words disappear and cost a life (95% Y position) */}
      <div
        className="life-line"
        aria-hidden="true"
      />

      {words.map((word) => (
        <WordComponent
          key={word.id}
          word={word}
          isCurrentTarget={lockedWordId === word.id}
          obscured={obscured && word.isBossMinion}
        />
      ))}

      {overdriveActive && (
        <div className="overdrive-overlay" aria-hidden="true">
          OVERDRIVE
        </div>
      )}
    </div>
  )
}