import React, { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'

// Animated score component that rolls from previous to current value
const AnimatedScore: React.FC<{ score: number }> = ({ score }) => {
  const [displayScore, setDisplayScore] = useState(score)
  const [scoreDelta, setScoreDelta] = useState<number | null>(null)
  const [showDelta, setShowDelta] = useState(false)
  const animationRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)
  const startScoreRef = useRef<number>(0)
  const targetScoreRef = useRef<number>(score)

  // Animate score changes
  useEffect(() => {
    if (score !== targetScoreRef.current) {
      // Cancel any ongoing animation
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }

      const delta = score - displayScore
      if (delta > 0) {
        setScoreDelta(delta)
        setShowDelta(true)
      }

      startScoreRef.current = displayScore
      targetScoreRef.current = score
      startTimeRef.current = performance.now()

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTimeRef.current
        const duration = 400 // ms
        const progress = Math.min(elapsed / duration, 1)

        // Ease-out cubic for smooth deceleration
        const eased = 1 - Math.pow(1 - progress, 3)

        const currentScore = Math.floor(startScoreRef.current + (targetScoreRef.current - startScoreRef.current) * eased)
        setDisplayScore(currentScore)

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate)
        } else {
          setDisplayScore(score)
          // Keep delta visible briefly after animation completes, then fade
          setTimeout(() => setShowDelta(false), 600)
        }
      }

      animationRef.current = requestAnimationFrame(animate)
    }
  }, [score])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])

  // Format with commas - pad to fixed width to prevent layout shift
  const formattedScore = displayScore.toLocaleString().padStart(8, '\u00A0')

  return (
    <span className="hud-value animated-score" style={{ fontVariant: 'tabular-nums' }}>
      {formattedScore}
      {showDelta && scoreDelta !== null && (
        <span className="score-delta">+{scoreDelta}</span>
      )}
    </span>
  )
}

export const HUD: React.FC = () => {
  const score = useGameStore((state) => state.score)
  const wave = useGameStore((state) => state.wave)
  const act = useGameStore((state) => state.act)
  const lives = useGameStore((state) => state.lives)
  const maxLives = useGameStore((state) => state.maxLives)
  const combo = useGameStore((state) => state.combo)
  const boss = useGameStore((state) => state.boss)

  return (
    <div className="hud">
      <div className="hud-left">
        <div className="hud-stat">
          <span className="hud-label">Score</span>
          <AnimatedScore score={score} />
        </div>
        <div className="hud-stat">
          <span className="hud-label">Combo</span>
          <span className="hud-value combo-value">{combo}×</span>
        </div>
      </div>

      <div className="hud-center">
        <div className="hud-stat">
          <span className="hud-label">Act {act}</span>
          <span className="hud-value">Wave {wave}</span>
        </div>
        {boss && (
          <div className="boss-hp">
            <span className="hud-label">{boss.name}</span>
            <div className="boss-hp-bar">
              <div
                className="boss-hp-fill"
                style={{ width: `${(boss.hp / boss.maxHp) * 100}%` }}
              />
            </div>
            <span className="boss-phase">Phase {boss.phase}/{boss.maxPhases}</span>
          </div>
        )}
      </div>

      <div className="hud-right">
        <div className="lives" aria-label={`${lives} lives remaining`}>
          {Array.from({ length: maxLives }, (_, i) => (
            <span key={i} className={i < lives ? 'life-full' : 'life-empty'}>♥</span>
          ))}
        </div>
      </div>
    </div>
  )
}