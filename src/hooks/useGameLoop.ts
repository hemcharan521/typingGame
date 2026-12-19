import { useEffect, useRef, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import { actConfigs, bossConfigs } from '../store/gameStore'
import { generateWord } from '../data/wordSampler'

/**
 * Main game loop using requestAnimationFrame.
 * Handles: word spawning, word falling, wave progression, boss mechanics, power updates.
 */
export function useGameLoop() {
  const gamePhase = useGameStore((state) => state.gamePhase)
  const act = useGameStore((state) => state.act)
  const overdriveActive = useGameStore((state) => state.overdriveActive)
  const finalFormCharges = useGameStore((state) => state.finalFormCharges)
  const powersUnlocked = useGameStore((state) => state.powersUnlocked)
  const activeUpgrades = useGameStore((state) => state.activeUpgrades)
  const removeWord = useGameStore((state) => state.removeWord)
  const completeAct = useGameStore((state) => state.completeAct)

  const animationFrameRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const spawnTimerRef = useRef<number>(0)
  const bossMinionTimerRef = useRef<number>(0)
  const waveStartTimeRef = useRef<number>(Date.now())
  const bonusWordPendingRef = useRef<boolean>(false)
  const nextWordAutoCompleteRef = useRef<boolean>(false)
  const waveStartedRef = useRef<boolean>(false) // Track if words have spawned for current wave
  const wordsSpawnedThisWaveRef = useRef<number>(0) // Track total words spawned this wave

  // Get current act config
  const actConfig = actConfigs[act as keyof typeof actConfigs]

  const getFallSpeed = useCallback(() => {
    let speed = actConfig.fallSpeed

    if (activeUpgrades.includes('slow-fall')) {
      speed *= 0.8
    }

    if (overdriveActive) {
      speed *= 0.5
    }

    const words = useGameStore.getState().words
    if (powersUnlocked.includes('momentum') && words.length === 0) {
      speed *= 0.5
    }

    return speed
  }, [actConfig.fallSpeed, activeUpgrades, overdriveActive, powersUnlocked])

  // Get fall speed for a specific word (handles Quick Draw)
  const getWordFallSpeed = useCallback((word: { isFirstWord?: boolean }) => {
    const baseSpeed = getFallSpeed()
    // Quick Draw (Momentum minor): first word each wave falls 50% slower
    if (word.isFirstWord && useGameStore.getState().pickedMinors.includes('quick-draw')) {
      return baseSpeed * 0.5
    }
    return baseSpeed
  }, [getFallSpeed])

  const getSpawnInterval = useCallback(() => {
    let interval = actConfig.spawnInterval

    if (activeUpgrades.includes('overclock')) {
      interval *= 0.8
    }

    return interval
  }, [actConfig.spawnInterval, activeUpgrades])

  const handleWordLand = useCallback((word: { id: string }) => {
    removeWord(word.id)
    // Clean up boss minion reference so it doesn't linger in boss.minions
    const state = useGameStore.getState()
    if (state.boss) {
      const minion = state.boss.minions.find(m => m.id === word.id)
      if (minion) {
        state.removeBossMinion(word.id)
      }
    }
    state.loseLife()
  }, [removeWord])

  // Track if first word of wave has been spawned
  const firstWordSpawnedRef = useRef<boolean>(false)

  const gameLoop = useCallback((currentTime: number) => {
    const deltaTime = currentTime - lastTimeRef.current
    lastTimeRef.current = currentTime

    // Read fresh state each frame
    const state = useGameStore.getState()
    const currentGamePhase = state.gamePhase
    const currentBoss = state.boss
    const currentOverdriveActive = state.overdriveActive

    if (currentGamePhase !== 'playing' && currentGamePhase !== 'bossIntro') {
      animationFrameRef.current = requestAnimationFrame(gameLoop)
      return
    }

    if (currentOverdriveActive) {
      state.updateOverdrive()
    }

    // ==================== BOSS MECHANICS ====================
    if (currentGamePhase === 'bossIntro') {
      if (!currentBoss) {
        // Spawn boss for this wave
        const actConfig = actConfigs[act as keyof typeof actConfigs]
        state.spawnBoss(actConfig.bossId)
      } else {
        state.setPhase('playing')
      }
    }

    if (currentBoss && currentGamePhase === 'playing') {
      // --- Phase advancement check ---
      const bossConfig = bossConfigs[currentBoss.id as keyof typeof bossConfigs]
      if (bossConfig) {
        const phaseThreshold = currentBoss.maxHp / currentBoss.maxPhases
        const expectedPhase = Math.min(currentBoss.maxPhases, Math.floor((currentBoss.maxHp - currentBoss.hp) / phaseThreshold) + 1)
        if (expectedPhase > currentBoss.phase) {
          state.advanceBossPhase()
        }
      }

      // --- Boss special mechanics per phase ---
      const currentPhaseConfig = currentBoss.config as any

      // Phase 2: Bunny splits - when a bunny minion is killed, spawn extra motes
      // (handled in damageBoss/store, but we track phase here)

      // No vignette/shake in phase 3 - removed per feedback

      // --- Minion spawning with burst patterns ---
      bossMinionTimerRef.current += deltaTime
      const minionRate = currentPhaseConfig.minionSpawnRate ?? 2000
      const burstPattern = currentPhaseConfig.burstPattern ?? [1]
      const burstCount = currentPhaseConfig.burstCount ?? 1

      // Track which burst index we're on for alternating patterns
      if (!state.bossBurstIndex) {
        useGameStore.setState(() => ({ bossBurstIndex: 0 }))
      }
      const burstIndex = state.bossBurstIndex ?? 0
      const currentBurstCount = Array.isArray(burstPattern) ? burstPattern[burstIndex % burstPattern.length] : burstCount

      if (bossMinionTimerRef.current >= minionRate) {
        bossMinionTimerRef.current = 0

        // Spawn currentBurstCount words at once
        for (let i = 0; i < currentBurstCount; i++) {
          const minionTypes = currentPhaseConfig.minionTypes ?? ['mote']
          const minionType = minionTypes[Math.floor(Math.random() * minionTypes.length)]

          const minionWord = generateWord({
            pool: minionType === 'bunny' ? 'top5k' : 'top2k',
            capitalized: false,
            numbers: false,
          })

          // Spawn across full 50% width (25% to 75%)
          const spawnAreaWidth = 50
          const spawnAreaStart = (100 - spawnAreaWidth) / 2 // 25%
          const spawnAreaEnd = spawnAreaStart + spawnAreaWidth // 75%

          // Estimate word width based on character count
          const estimatedWordWidthPercent = minionWord.text.length * 0.7
          const wordWidthPercent = estimatedWordWidthPercent

          // Stagger Y position for burst spawns to prevent vertical overlap
          // Each burst word starts far enough above to avoid yOverlap with existing words
          const spawnY = -10 - (i * 25) // -10, -35, -60, -85 for clean vertical spacing

          // Try positions across full spawn range (not lane-by-lane)
          let bestX = -1
          let minOverlap = Infinity

          for (let attempt = 0; attempt < 10; attempt++) {
            // Pick random x from full spawn area
            const x = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)

            // Calculate overlap with existing words (both regular and boss minions)
            let totalOverlap = 0
            for (const existingWord of state.words) {
              const existingWidth = existingWord.text.length * 0.7
              const xOverlap = Math.max(0, (estimatedWordWidthPercent + existingWidth) / 2 - Math.abs(x - existingWord.x))

              // Stricter vertical overlap check - words must be at least 20% apart
              const yDiff = Math.abs(spawnY - existingWord.y)
              const yOverlap = yDiff < 20 ? (20 - yDiff) : 0

              if (xOverlap > 0 && yOverlap > 0) {
                totalOverlap += xOverlap * yOverlap
              }
            }

            if (totalOverlap < minOverlap) {
              minOverlap = totalOverlap
              bestX = x
            }

            if (minOverlap === 0) break
          }

          // Fallback: pick random position in spawn area if all attempts overlap
          if (bestX < 0) {
            bestX = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)
          }

          state.spawnBossMinion({
            ...minionWord,
            id: `boss-minion-${Date.now()}-${minionType}-${i}`,
            isBossMinion: true,
            bossId: currentBoss.id,
            minionType,
            hp: currentPhaseConfig.minionHp ?? 1,
            x: bestX,
            y: spawnY,
          })
        }

        // Advance burst index for next spawn
        useGameStore.setState(() => ({ bossBurstIndex: (burstIndex + 1) % (Array.isArray(burstPattern) ? burstPattern.length : 1) }))
      }
    }

    // ==================== WORD SPAWNING ====================
    spawnTimerRef.current += deltaTime
    const spawnInterval = getSpawnInterval()
    const maxWords = actConfig.maxWords ?? 10

    if (currentGamePhase === 'playing' && !currentBoss && spawnTimerRef.current >= spawnInterval && wordsSpawnedThisWaveRef.current < maxWords) {
      spawnTimerRef.current = 0
      const word = generateWord({
        pool: actConfig.wordPool as 'top2k' | 'top5k' | 'top10k',
        capitalized: actConfig.capitalized,
        numbers: actConfig.numbers,
      })

      // Find a horizontal position that doesn't overlap with existing words
      // Spawn across full 50% width (25% to 75%)
      const spawnAreaWidth = 50 // 50% of screen width (centered)
      const spawnAreaStart = (100 - spawnAreaWidth) / 2 // 25% from left
      const spawnAreaEnd = spawnAreaStart + spawnAreaWidth // 75%

      // Estimate word width based on character count (monospace font ~0.6rem per char)
      const estimatedWordWidthPercent = word.text.length * 0.7 // ~0.7% per character
      const wordWidthPercent = estimatedWordWidthPercent

      // Pick random position from full spawn range
      let bestX = -1
      let minOverlap = Infinity

      // Try positions across full spawn range (not lane-by-lane)
      for (let attempt = 0; attempt < 10; attempt++) {
        // Pick random x from full spawn area
        const x = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)

        // Calculate overlap with existing words (including vertical check)
        let totalOverlap = 0
        for (const existingWord of state.words) {
          const existingWidth = existingWord.text.length * 0.7
          const xOverlap = Math.max(0, (estimatedWordWidthPercent + existingWidth) / 2 - Math.abs(x - existingWord.x))

          // Stricter vertical overlap check - words must be at least 20% apart
          const spawnY = -5
          const yDiff = Math.abs(spawnY - existingWord.y)
          const yOverlap = yDiff < 20 ? (20 - yDiff) : 0

          if (xOverlap > 0 && yOverlap > 0) {
            totalOverlap += xOverlap * yOverlap
          }
        }

        if (totalOverlap < minOverlap) {
          minOverlap = totalOverlap
          bestX = x
        }

        // If we found a spot with zero overlap, use it immediately
        if (minOverlap === 0) break
      }

      // Fallback: pick random position in spawn area if all attempts overlap
      if (bestX < 0) {
        bestX = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)
      }

      // Check if this is the first word of the wave (for Quick Draw)
      const isFirstWord = wordsSpawnedThisWaveRef.current === 0

      state.spawnWord({
        ...word,
        x: bestX,
        y: -5,
        isFirstWord, // Mark first word for Quick Draw effect
      })
      wordsSpawnedThisWaveRef.current++
      // Mark wave as started once first word spawns
      waveStartedRef.current = true
    }

    // ==================== WORD FALLING ====================
    const words = state.words
    const updatedWords = words.map((word) => {
      const fallSpeed = getWordFallSpeed(word)
      const fallDistance = (fallSpeed * deltaTime) / 16 // Normalize to ~60fps

      const newY = word.y + fallDistance

      if (newY >= 95) {
        handleWordLand(word)
        return null
      }

      return { ...word, y: newY }
    }).filter(Boolean) as typeof words

    if (updatedWords.length !== words.length || updatedWords.some((w, i) => w.y !== words[i]?.y)) {
      useGameStore.setState({ words: updatedWords })
    }

    // ==================== WAVE PROGRESSION ====================
    // Word-limit based wave progression:
    // Wave ends when maxWords per wave are spawned (controlled by actConfig)
    // New wave starts when all words are cleared (words.length === 0)
    // No time limit - wave naturally progresses as player clears words
    if (currentGamePhase === 'playing' && !currentBoss) {
      const maxWords = actConfig.maxWords ?? 10
      // Check if all words cleared AND max words have been spawned
      // Only progress if wave has actually started (words have spawned)
      if (waveStartedRef.current && wordsSpawnedThisWaveRef.current >= maxWords && words.length === 0) {
        // Only start next wave if we're not already in a wave transition
        // This allows the wave to progress naturally as words are cleared
        waveStartTimeRef.current = currentTime
        waveStartedRef.current = false // Reset for next wave
        wordsSpawnedThisWaveRef.current = 0 // Reset spawned count for next wave
        firstWordSpawnedRef.current = false // Reset first word flag for next wave
        state.nextWave()
      }
    }

    // ==================== POWER EFFECTS ====================
    // Perpetual Motion (Momentum): after 3 perfect, next auto-completes
    if (nextWordAutoCompleteRef.current && words.length > 0) {
      const target = words.find(w => w.typed < w.text.length)
      if (target) {
        const completedWord = { ...target, typed: target.text.length }
        state.removeWord(target.id)
        const baseScore = completedWord.text.length * 10
        state.addScore(baseScore)
        state.incrementCombo()
      }
      nextWordAutoCompleteRef.current = false
    }

    // Scholar (upgrade): spawn bonus word after perfect
    if (bonusWordPendingRef.current && words.length < (actConfig.maxWords ?? 10)) {
      bonusWordPendingRef.current = false
      const word = generateWord({
        pool: actConfig.wordPool as 'top2k' | 'top5k' | 'top10k',
        capitalized: actConfig.capitalized,
        numbers: actConfig.numbers,
      })

      // Spawn across full 50% width (25% to 75%)
      const spawnAreaWidth = 50
      const spawnAreaStart = (100 - spawnAreaWidth) / 2 // 25%
      const spawnAreaEnd = spawnAreaStart + spawnAreaWidth // 75%

      // Estimate word width based on character count
      const estimatedWordWidthPercent = word.text.length * 0.7
      const wordWidthPercent = estimatedWordWidthPercent

      // Minimum vertical gap between words to prevent overlap during descent
      const spawnY = -5 // Words start just above the top

      // Try positions across full spawn range (not lane-by-lane)
      let bestX = -1
      let minOverlap = Infinity

      for (let attempt = 0; attempt < 10; attempt++) {
        // Pick random x from full spawn area
        const x = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)

        // Calculate overlap with existing words
        let totalOverlap = 0
        for (const existingWord of state.words) {
          const existingWidth = existingWord.text.length * 0.7
          const xOverlap = Math.max(0, (estimatedWordWidthPercent + existingWidth) / 2 - Math.abs(x - existingWord.x))
          // Stricter vertical overlap check - words must be at least 20% apart
          const yDiff = Math.abs(spawnY - existingWord.y)
          const yOverlap = yDiff < 20 ? (20 - yDiff) : 0

          if (xOverlap > 0 && yOverlap > 0) {
            totalOverlap += xOverlap * yOverlap
          }
        }

        if (totalOverlap < minOverlap) {
          minOverlap = totalOverlap
          bestX = x
        }

        if (minOverlap === 0) break
      }

      // Fallback: pick random position in spawn area if all attempts overlap
      if (bestX < 0) {
        bestX = spawnAreaStart + Math.random() * (spawnAreaEnd - spawnAreaStart - wordWidthPercent)
      }

      state.spawnWord({
        ...word,
        x: bestX,
        y: spawnY,
      })
    }

    // Final Form (Ascension): auto-perfect next N words
    if (finalFormCharges > 0 && words.length > 0) {
      const target = words.find(w => w.typed < w.text.length)
      if (target) {
        const completedWord = { ...target, typed: target.text.length }
        state.removeWord(target.id)
        const baseScore = completedWord.text.length * 10
        state.addScore(baseScore)
        state.incrementCombo()
        useGameStore.setState((s: any) => ({ finalFormCharges: s.finalFormCharges - 1 }))
      }
    }

    // Continue loop
    animationFrameRef.current = requestAnimationFrame(gameLoop)
  }, [
    act,
    getFallSpeed,
    getSpawnInterval,
    handleWordLand,
    completeAct,
  ])

  // Start/stop loop based on phase
  useEffect(() => {
    if (gamePhase === 'playing' || gamePhase === 'bossIntro') {
      lastTimeRef.current = performance.now()
      waveStartTimeRef.current = Date.now()
      waveStartedRef.current = false // Reset wave started flag for new run/wave
      wordsSpawnedThisWaveRef.current = 0 // Reset spawned count for new run/wave
      firstWordSpawnedRef.current = false // Reset first word flag for new run/wave
      animationFrameRef.current = requestAnimationFrame(gameLoop)
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [gamePhase]) // Only depend on gamePhase - gameLoop is stable via useCallback

  // Expose trigger functions for other hooks/components
  return {
    triggerBonusWord: () => { bonusWordPendingRef.current = true },
    triggerAutoComplete: () => { nextWordAutoCompleteRef.current = true },
  }
}