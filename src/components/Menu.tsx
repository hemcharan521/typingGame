import React, { useState } from 'react'
import { useGameStore } from '../store/gameStore'

export const Menu: React.FC = () => {
  const gamePhase = useGameStore((state) => state.gamePhase)
  const playerName = useGameStore((state) => state.playerName)
  const lastRunScore = useGameStore((state) => state.lastRunScore)
  const startRun = useGameStore((state) => state.startRun)
  const resetGame = useGameStore((state) => state.resetGame)
  const savePlayerName = useGameStore((state) => state.setPlayerName)
  const powersUnlocked = useGameStore((state) => state.powersUnlocked)
  const highScores = useGameStore((state) => state.highScores)
  const totalRuns = useGameStore((state) => state.totalRuns)
  const bestWave = useGameStore((state) => state.bestWave)
  const soundEnabled = useGameStore((state) => state.soundEnabled)
  const reducedMotion = useGameStore((state) => state.reducedMotion)
  const toggleSound = useGameStore((state) => state.toggleSound)
  const setReducedMotion = useGameStore((state) => state.setReducedMotion)

  // Only show when in menu or gameover phase
  if (gamePhase !== 'menu' && gamePhase !== 'gameover') return null

  // First time ever on this device: Show name prompt (when playerName is empty in menu phase)
  const isFirstTime = gamePhase === 'menu' && !playerName
  const [nameInput, setNameInput] = useState('')

  const handleNameSubmit = () => {
    if (nameInput.trim()) {
      savePlayerName(nameInput.trim())
      startRun()
    }
  }

  // End screen: Show after game completion
  const isGameOver = gamePhase === 'gameover'

  // Show last run score on start screen, current score on end screen
  // On gameover screen, the current run's score is in lastRunScore (set by gameOver())
  // On menu screen (between runs), show lastRunScore (previous run's score)
  const displayScore = lastRunScore > 0 ? lastRunScore : null

  return (
    <div className="menu-overlay" role="dialog" aria-modal="true" aria-labelledby="menu-title">
      <div className="menu-modal">
        <h1 id="menu-title" className="game-title">TypeWave</h1>
        <p className="game-subtitle">A wave-survival typing game</p>

        {isFirstTime ? (
          // First time ever: Name prompt
          <div className="name-prompt">
            <p className="name-instruction">Enter your name to begin</p>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="name-input"
              placeholder="Your name"
              onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
              maxLength={20}
            />
            <button
              className="btn btn-primary btn-large"
              onClick={handleNameSubmit}
              disabled={!nameInput.trim()}
              type="button"
            >
              Start
            </button>
          </div>
        ) : (
          // Normal menu or end screen
          <>
            <div className="menu-buttons">
              {isGameOver ? (
                <button className="btn btn-secondary btn-large" onClick={resetGame} type="button">
                  Play Again
                </button>
              ) : (
                <button className="btn btn-primary btn-large" onClick={startRun} type="button">
                  Start Run
                </button>
              )}
            </div>

            <div className="menu-stats">
              <div className="stat">
                <span className="stat-value">{totalRuns}</span>
                <span className="stat-label">Runs</span>
              </div>
              <div className="stat">
                <span className="stat-value">{highScores[0] || 0}</span>
                <span className="stat-label">Best Score</span>
              </div>
              <div className="stat">
                <span className="stat-value">Wave {bestWave}</span>
                <span className="stat-label">Best Wave</span>
              </div>
              <div className="stat">
                <span className="stat-value">{displayScore?.toLocaleString() ?? '0'}</span>
                <span className="stat-label">{isGameOver ? 'Current Score' : 'Last Run'}</span>
              </div>
            </div>
          </>
        )}

        <div className="menu-powers">
          <h3>Unlocked Powers</h3>
          <div className="powers-list">
            {['momentum', 'control', 'ascension'].map((power) => (
              <span
                key={power}
                className={`power-badge ${powersUnlocked.includes(power) ? 'unlocked' : 'locked'}`}
              >
                {power.charAt(0).toUpperCase() + power.slice(1)}
              </span>
            ))}
          </div>
        </div>

        <div className="menu-settings">
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={toggleSound}
            />
            <span>Sound</span>
          </label>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
            />
            <span>Reduced Motion</span>
          </label>
        </div>
      </div>
    </div>
  )
}