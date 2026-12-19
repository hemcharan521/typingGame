import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { generateWord } from '../data/wordSampler'

// ========================================
// Types
// ========================================

export interface Word {
  id: string
  text: string
  x: number        // % from left (0-100)
  y: number        // % from top (0-100), falls down
  typed: number    // chars correctly typed so far
  hp: number       // for boss minions (default 1)
  isBossMinion?: boolean
  bossId?: string
  minionType?: 'mote' | 'bunny'
  isFirstWord?: boolean // For Quick Draw effect
  hadError?: boolean // For Perfect Pitch effect - track if word had any typing errors
}

export interface Upgrade {
  id: string
  name: string
  description: string
  category: 'offense' | 'control' | 'meta' | 'boss'
  // effect just stores the upgrade ID - actual effects handled in game logic
}

export interface MinorPower {
  id: string
  name: string
  description: string
}

export type MajorPowerId = 'momentum' | 'precision' | 'endurance'

export interface MajorPower {
  id: MajorPowerId
  name: string
  description: string
  minors: MinorPower[]
}

// Major Power definitions with their minor powers
export const majorPowers: MajorPower[] = [
  {
    id: 'momentum',
    name: 'Momentum',
    description: 'Flow and speed — keep the rhythm going',
    minors: [
      { id: 'quick-draw', name: 'Quick Draw', description: 'First word each wave falls 50% slower' },
      { id: 'chain-reaction', name: 'Chain Reaction', description: 'At 5× combo, next word auto-completes' },
      { id: 'flow-state', name: 'Flow State', description: '+50% score after 10 perfect words in a row' },
    ]
  },
  {
    id: 'precision',
    name: 'Precision',
    description: "Backspace doesn't break perfect-word streak",
    minors: [
      { id: 'sharp-keys', name: 'Sharp Keys', description: '+15% score per word' },
      { id: 'perfect-pitch', name: 'Perfect Pitch', description: '+100% bonus for perfect words' },
      { id: 'sniper', name: 'Sniper', description: 'Boss minions take 2× damage' },
    ]
  },
  {
    id: 'endurance',
    name: 'Endurance',
    description: 'Mastery and safety — mistakes are forgiven',
    minors: [
      { id: 'second-wind', name: 'Second Wind', description: 'Regain 1 life when you would lose one, once per run' },
      { id: 'iron-will', name: 'Iron Will', description: '+50% score while above 1 life' },
      { id: 'safety-net', name: 'Safety Net', description: 'First death each wave is negated' },
    ]
  }
]

export interface PowerPack {
  id: 'momentum' | 'control' | 'ascension'
  name: string
  description: string
  abilities: Ability[]
}

export interface Ability {
  id: string
  name: string
  description: string
  type: 'cooldown' | 'onHit' | 'passive' | 'streak'
  config: Record<string, unknown>
}

export interface BossState {
  id: string
  name: string
  maxHp: number
  hp: number
  phase: number
  maxPhases: number
  minions: Word[]
  config: Record<string, unknown>
}

export interface RunRecord {
  id: string
  timestamp: number
  score: number
  wave: number
  act: number
  upgrades: string[]
  powersActive: string[]
  duration: number
}

export type GamePhase = 'menu' | 'playing' | 'upgradePick' | 'minorPick' | 'bossIntro' | 'gameover' | 'paused'

// Full state including dynamic properties from upgrades
export interface GameState {
  // Phase
  gamePhase: GamePhase
  previousPhase: GamePhase | null

  // Core stats
  score: number
  wave: number
  act: 1 | 2 | 3
  lives: number
  maxLives: number
  combo: number
  maxCombo: number

  // Entities
  words: Word[]
  activeUpgrades: string[]
  powersUnlocked: string[]  // power pack IDs

  // Boss
  boss: BossState | null

  // Power cooldowns
  overdriveActive: boolean
  overdriveEndTime: number
  overdriveCooldownUntil: number
  finalFormUsedThisWave: boolean
  finalFormCharges: number

  // Persistence
  highScores: number[]
  runHistory: RunRecord[]
  totalRuns: number
  bestWave: number
  bestAct: number
  playerName: string
  lastRunScore: number

  // Settings
  soundEnabled: boolean
  reducedMotion: boolean

  // Timing
  runStartTime: number
  waveStartTime: number

  // Boss visual effects
  bossBurstIndex: number

  // Word locking - track which word player is currently typing
  lockedWordId: string | null

  // Major Power System
  majorPower: MajorPowerId | null
  pickedMinors: string[]

  // Dynamic properties from upgrades (checked via activeUpgrades.includes)
  // Offense
  scoreMultiplier?: number
  doubleStrikeChance?: number
  perfectBonus?: number
  chainComboEnabled?: boolean
  heavyHitter?: boolean

  // Control
  fallSpeedMult?: number
  wideClearChance?: number
  waveTimerMult?: number
  secondWind?: boolean
  softLanding?: boolean

  // Meta
  upgradeChoices?: number
  rerollChance?: number
  scholarChance?: number
  maxLifeBonus?: number
  overclock?: boolean

  // Boss-specific
  antiDust?: boolean
  inkSolvent?: boolean
  timeLord?: boolean

  // Power-specific dynamic
  secondWindUsed?: boolean
  backspacePreservesStreak?: boolean
  firstWordSpeedMult?: number
  spawnBonusWord?: boolean
  nextWordAutoComplete?: boolean

  // Actions
  // Phase
  setPhase: (phase: GamePhase) => void
  pause: () => void
  resume: () => void

  // Run management
  startRun: () => void
  gameOver: () => void

  // Score & stats
  addScore: (points: number, isPerfectWord?: boolean) => void
  incrementCombo: () => void
  resetCombo: () => void
  loseLife: () => void

  // Words
  spawnWord: (word: Word) => void
  removeWord: (id: string) => void
  typeChar: (char: string) => void
  backspace: () => void
  submitWord: () => void
  clearAllWords: () => void

  // Waves
  nextWave: () => void
  completeAct: () => void

  // Upgrades
  pickUpgrade: (upgradeId: string) => void
  getUpgradeChoices: (count?: number) => (Upgrade | MinorPower)[]

  // Major Power System
  pickMajorPower: (majorId: MajorPowerId) => void
  pickMinorPower: (minorId: string) => void
  getMajorPowerChoices: () => MajorPower[]
  getMinorPowerChoices: (count?: number) => MinorPower[]

  // Powers
  unlockPower: (powerId: string) => void
  hasPower: (powerId: string) => boolean
  activateOverdrive: () => void
  triggerFinalForm: () => void
  updateOverdrive: () => void
  resetGame: () => void

  // Boss
  spawnBoss: (bossId: string) => void
  damageBoss: (amount: number) => void
  spawnBossMinion: (minion: Word) => void
  removeBossMinion: (id: string) => void
  advanceBossPhase: () => void

  // Persistence
  saveHighScore: (score: number) => void
  saveRunRecord: (record: Omit<RunRecord, 'id' | 'timestamp'>) => void
  setPlayerName: (name: string) => void

  // Settings
  toggleSound: () => void
  setReducedMotion: (enabled: boolean) => void
}

// ========================================
// Upgrade Definitions
// ========================================

export const upgrades: Upgrade[] = [
  // Offense
  {
    id: 'sharp-keys',
    name: 'Sharp Keys',
    description: '+15% score per word',
    category: 'offense',
  },
  {
    id: 'double-strike',
    name: 'Double Strike',
    description: '15% chance for words to count double',
    category: 'offense',
  },
  {
    id: 'perfect-memory',
    name: 'Perfect Memory',
    description: 'Perfect words give +50% bonus score',
    category: 'offense',
  },
  {
    id: 'chain-combo',
    name: 'Chain Combo',
    description: '3+ perfect words in a row = escalating bonus',
    category: 'offense',
  },
  {
    id: 'heavy-hitter',
    name: 'Heavy Hitter',
    description: 'Longer words deal more damage',
    category: 'offense',
  },

  // Control
  {
    id: 'slow-fall',
    name: 'Slow Fall',
    description: 'Words fall 20% slower',
    category: 'control',
  },
  {
    id: 'wide-clear',
    name: 'Wide Clear',
    description: '15% chance: clearing a word clears adjacent one too',
    category: 'control',
  },
  {
    id: 'combo-god',
    name: 'Combo God',
    description: 'At 10× combo or higher, words give +100% bonus score',
    category: 'control',
  },
  {
    id: 'second-wind',
    name: 'Second Wind',
    description: 'Once per run, regain 1 life when you would lose one',
    category: 'control',
  },
  {
    id: 'soft-landing',
    name: 'Soft Landing',
    description: 'Words that land only cost 1 HP instead of instant loss',
    category: 'control',
  },

  // Meta
  {
    id: 'coin-purse',
    name: 'Coin Purse',
    description: 'Choose from 4 upgrades instead of 3',
    category: 'meta',
  },
  {
    id: 'lucky-charm',
    name: 'Lucky Charm',
    description: '20% chance to reroll upgrade options once',
    category: 'meta',
  },
  {
    id: 'scholar',
    name: 'Scholar',
    description: 'Perfect words: 10% chance to spawn bonus word',
    category: 'meta',
  },
  {
    id: 'pack-rat',
    name: 'Pack Rat',
    description: '+1 max life (up to 5)',
    category: 'meta',
  },
  {
    id: 'overclock',
    name: 'Overclock',
    description: 'Waves 20% faster but score ×1.5',
    category: 'meta',
  },

  // Boss-specific
  {
    id: 'anti-dust',
    name: 'Anti-Dust',
    description: 'Dust Bunny minions worth double score',
    category: 'boss',
  },
  {
    id: 'ink-solvent',
    name: 'Ink Solvent',
    description: 'Ink Blot obscured letters always visible',
    category: 'boss',
  },
  {
    id: 'time-lord',
    name: 'Time Lord',
    description: 'Silent Alarm countdowns 30% slower',
    category: 'boss',
  },
]

// ========================================
// Power Pack Definitions
// ========================================

export const powerPacks: PowerPack[] = [
  {
    id: 'momentum',
    name: 'Momentum',
    description: 'Flow and speed — keep the rhythm going',
    abilities: [
      {
        id: 'perpetual-motion',
        name: 'Perpetual Motion',
        description: 'After 3 perfect words, next word auto-completes',
        type: 'streak',
        config: { threshold: 3, reward: 'autoComplete' }
      },
      {
        id: 'quick-draw',
        name: 'Quick Draw',
        description: 'First word of each wave falls 50% slower',
        type: 'passive',
        config: { firstWordSpeedMult: 0.5 }
      },
    ]
  },
  {
    id: 'control',
    name: 'Control',
    description: 'Mastery and safety — mistakes are forgiven',
    abilities: [
      {
        id: 'safety-net',
        name: 'Safety Net',
        description: 'Once per wave, a missed word is caught',
        type: 'onHit',
        config: { oncePerWave: true, saveLife: true }
      },
      {
        id: 'precision',
        name: 'Precision',
        description: "Backspace doesn't break perfect-word streak",
        type: 'passive',
        config: { backspacePreservesStreak: true }
      },
    ]
  },
  {
    id: 'ascension',
    name: 'Ascension',
    description: 'Power and risk — turn setbacks into comebacks',
    abilities: [
      {
        id: 'overdrive',
        name: 'Overdrive',
        description: 'Press O: words slow 50% for 5 seconds (30s cooldown)',
        type: 'cooldown',
        config: { duration: 5000, speedMult: 0.5, cooldownMs: 30000 }
      },
      {
        id: 'final-form',
        name: 'Final Form',
        description: 'On hit: next 5 words auto-perfect (once per wave)',
        type: 'onHit',
        config: { autoPerfectCount: 5, oncePerWave: true }
      },
    ]
  },
]

// ========================================
// Boss Configurations
// ========================================

export const bossConfigs = {
  dustBunny: {
    id: 'dustBunny',
    name: "Dragon's Left Head: Speed",
    maxHp: 30,
    maxPhases: 3,
    phases: {
      1: { minionSpawnRate: 2000, minionTypes: ['mote'], minionHp: 1, burstCount: 1 },
      2: { minionSpawnRate: 1800, minionTypes: ['mote', 'bunny'], minionHp: 1, bunnySplits: true, burstPattern: [1, 2] },
      3: { minionSpawnRate: 1200, minionTypes: ['mote', 'bunny'], minionHp: 1, burstPattern: [2, 3] },
    }
  },
  inkBlot: {
    id: 'inkBlot',
    name: 'The Ink Blot',
    maxHp: 45,
    maxPhases: 3,
    phases: {
      1: { obscureChance: 0.3, minionSpawnRate: 2500 },
      2: { split: true, minionSpawnRate: 1800, obscureChance: 0.4 },
      3: { blotStorm: true, topSpawn: true, bottomSpawn: true, safeZoneShrink: true },
    }
  },
  silentAlarm: {
    id: 'silentAlarm',
    name: 'The Silent Alarm',
    maxHp: 60,
    maxPhases: 3,
    phases: {
      1: { timedWords: true, countdownRange: [3000, 1500], perfectOnlyDamage: true },
      2: { phaseCycle: ['dawn', 'noon', 'dusk', 'midnight'], phaseDuration: 8000 },
      3: { finalCountdown: true, duration: 20000, rapidFireWords: true },
    }
  },
}

// ========================================
// Wave / Act Configurations
// ========================================

export const actConfigs = {
  1: {
    waves: 4,
    wordPool: 'top5k',
    fallSpeed: 0.4,  // Reduced from 0.6 - words fall slower
    spawnInterval: 1000,  // Reduced from 1500 - words spawn faster
    maxWords: 8,
    capitalized: false,
    numbers: false,
    bossId: 'dustBunny',
  },
  2: {
    waves: 4,
    wordPool: 'top10k',
    fallSpeed: 0.55,  // Reduced from 0.8
    spawnInterval: 800,  // Reduced from 1200
    maxWords: 10,
    capitalized: true,
    numbers: false,
    bossId: 'inkBlot',
  },
  3: {
    waves: 4,
    wordPool: 'top10k',
    fallSpeed: 0.7,  // Reduced from 1.0
    spawnInterval: 650,  // Reduced from 1000
    maxWords: 12,
    capitalized: true,
    numbers: true,
    bossId: 'silentAlarm',
  },
}

// ========================================
// Helper Functions
// ========================================

const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

// Track perfect words in a row for flow-state
let perfectWordsInARow = 0

function resetPerfectWordsInARow() {
  perfectWordsInARow = 0
}

function incrementPerfectWordsInARow() {
  perfectWordsInARow++
}

const getInitialState = (): Omit<GameState, keyof GameStateActions> => ({
  gamePhase: 'menu',
  previousPhase: null,
  score: 0,
  wave: 1,
  act: 1,
  lives: 3,
  maxLives: 3,
  combo: 0,
  maxCombo: 0,
  words: [],
  activeUpgrades: [],
  powersUnlocked: [],
  boss: null,
  overdriveActive: false,
  overdriveEndTime: 0,
  overdriveCooldownUntil: 0,
  finalFormUsedThisWave: false,
  finalFormCharges: 0,
  highScores: [],
  runHistory: [],
  totalRuns: 0,
  bestWave: 0,
  bestAct: 0,
  playerName: '',
  lastRunScore: 0,
  soundEnabled: true,
  reducedMotion: false,
  runStartTime: 0,
  waveStartTime: 0,
  bossBurstIndex: 0,
  lockedWordId: null,
  majorPower: null,
  pickedMinors: [],
})

type GameStateActions = {
  setPhase: (phase: GamePhase) => void
  pause: () => void
  resume: () => void
  startRun: () => void
  gameOver: () => void
  addScore: (points: number) => void
  incrementCombo: () => void
  resetCombo: () => void
  loseLife: () => void
  spawnWord: (word: Word) => void
  removeWord: (id: string) => void
  typeChar: (char: string) => void
  backspace: () => void
  submitWord: () => void
  clearAllWords: () => void
  nextWave: () => void
  completeAct: () => void
  pickUpgrade: (upgradeId: string) => void
  getUpgradeChoices: (count?: number) => Upgrade[]
  pickMajorPower: (majorId: MajorPowerId) => void
  pickMinorPower: (minorId: string) => void
  getMajorPowerChoices: () => MajorPower[]
  getMinorPowerChoices: (count?: number) => MinorPower[]
  unlockPower: (powerId: string) => void
  hasPower: (powerId: string) => boolean
  activateOverdrive: () => void
  triggerFinalForm: () => void
  updateOverdrive: () => void
  resetGame: () => void
  spawnBoss: (bossId: string) => void
  damageBoss: (amount: number) => void
  spawnBossMinion: (minion: Word) => void
  removeBossMinion: (id: string) => void
  advanceBossPhase: () => void
  saveHighScore: (score: number) => void
  saveRunRecord: (record: Omit<RunRecord, 'id' | 'timestamp'>) => void
  setPlayerName: (name: string) => void
  toggleSound: () => void
  setReducedMotion: (enabled: boolean) => void
}

// ========================================
// Store Creation
// ========================================

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...getInitialState(),

      // Phase
      setPhase: (phase) => set((state) => ({
        gamePhase: phase,
        previousPhase: state.gamePhase,
      })),

      pause: () => set((state) => {
        if (state.gamePhase !== 'playing' && state.gamePhase !== 'upgradePick') return {}
        return { gamePhase: 'paused', previousPhase: state.gamePhase }
      }),

      resume: () => set((state) => {
        if (state.gamePhase !== 'paused') return {}
        return { gamePhase: state.previousPhase ?? 'playing', previousPhase: null }
      }),

      // Run management
      startRun: () => {
        const powersUnlocked = get().powersUnlocked
        const maxLives = 3 + (powersUnlocked.includes('control') ? 0 : 0)
        set({
          gamePhase: 'playing',
          previousPhase: null,
          score: 0,
          wave: 1,
          act: 1,
          lives: maxLives,
          maxLives,
          combo: 0,
          maxCombo: 0,
          words: [],
          activeUpgrades: [],
          powersUnlocked: [],
          boss: null,
          overdriveActive: false,
          overdriveEndTime: 0,
          overdriveCooldownUntil: 0,
          finalFormUsedThisWave: false,
          finalFormCharges: 0,
          runStartTime: Date.now(),
          waveStartTime: Date.now(),
          bossBurstIndex: 0,
          lockedWordId: null,
        })
      },

      gameOver: () => {
        const state = get()
        const record: Omit<RunRecord, 'id' | 'timestamp'> = {
          score: state.score,
          wave: state.wave,
          act: state.act,
          upgrades: state.activeUpgrades,
          powersActive: state.powersUnlocked,
          duration: Date.now() - state.runStartTime,
        }
        get().saveRunRecord(record)
        get().saveHighScore(state.score)
        set({
          gamePhase: 'gameover',
          previousPhase: 'playing',
          lastRunScore: state.score,
        })
      },

      resetGame: () => {
        set({
          gamePhase: 'menu',
          previousPhase: null,
          score: 0,
          wave: 1,
          act: 1,
          lives: 3,
          maxLives: 3,
          combo: 0,
          maxCombo: 0,
          words: [],
          activeUpgrades: [],
          powersUnlocked: get().powersUnlocked,
          boss: null,
          overdriveActive: false,
          overdriveEndTime: 0,
          overdriveCooldownUntil: 0,
          finalFormUsedThisWave: false,
          finalFormCharges: 0,
          runStartTime: Date.now(),
          waveStartTime: Date.now(),
          bossBurstIndex: 0,
          lockedWordId: null,
        })
        get().nextWave()
      },

      // Score & stats
      addScore: (points) => set((state) => {
        const multiplier = state.scoreMultiplier ?? 1
        const overdriveMult = state.overdriveActive ? 1.5 : 1
        const overclockMult = state.overclock ? 1.5 : 1

        const finalScore = Math.floor(points * multiplier * overdriveMult * overclockMult)
        const newScore = state.score + finalScore
        return {
          score: newScore,
          maxCombo: Math.max(state.maxCombo, state.combo + 1),
        }
      }),

      incrementCombo: () => set((state) => ({ combo: state.combo + 1 })),
      resetCombo: () => {
        set({ combo: 0 })
        resetPerfectWordsInARow()
      },

      loseLife: () => set((state) => {
        // Second Wind (Endurance major/minor): regain 1 life when you would lose one, once per run
        const hasSecondWind = (state.majorPower === 'endurance' || state.pickedMinors.includes('second-wind')) && !state.secondWindUsed

        // Safety Net (Endurance minor): first death each wave negated
        const hasSafetyNet = state.pickedMinors.includes('safety-net') && !state.softLanding

        if (hasSecondWind) {
          // Second Wind: regain 1 life (up to maxLives), once per run
          const newLives = Math.min(state.maxLives, state.lives + 1)
          return { lives: newLives, secondWindUsed: true }
        }
        if (hasSafetyNet) {
          // Safety Net: negate this life loss once per wave
          return { softLanding: true, lives: state.lives }
        }
        const newLives = state.lives - 1
        if (newLives <= 0) {
          get().gameOver()
          return { lives: 0 }
        }
        return { lives: newLives }
      }),

      // In useGameLoop.ts, handleWordLand should lose a life instead of immediately gameover
      // This allows the player to have multiple lives and game only ends when lives = 0

      // Words
      spawnWord: (word) => set((state) => ({
        words: [...state.words, word].slice(-20),
      })),

      removeWord: (id) => set((state) => ({
        words: state.words.filter((w) => w.id !== id),
      })),

      typeChar: (char) => set((state) => {
        if (state.gamePhase !== 'playing' && state.gamePhase !== 'bossIntro') return {}
        if (state.words.length === 0) return {}

        // Find the target word and index
        let targetIndex = -1
        let word: typeof state.words[0] | null = null
        let newLockedWordId = state.lockedWordId

        // If we have a locked word, try to continue typing it
        if (state.lockedWordId) {
          targetIndex = state.words.findIndex((w) => w.id === state.lockedWordId)
          if (targetIndex !== -1) {
            word = state.words[targetIndex]
          } else {
            // Locked word is gone (completed or fell), clear lock
            newLockedWordId = null
          }
        }

        // No locked word or lock was cleared - find a word to lock onto
        if (!newLockedWordId) {
          // Find all words whose next character matches the typed char
          const matchingIndices = state.words
            .map((w, i) => ({ index: i, word: w }))
            .filter(({ word }) => word.typed < word.text.length && word.text[word.typed].toLowerCase() === char.toLowerCase())

          if (matchingIndices.length === 0) {
            // No matching word - wrong key, reset combo and perfect streak
            get().resetCombo()
            resetPerfectWordsInARow()
            return { lockedWordId: null }
          }

          // If multiple words match, prioritize:
          // 1. Words already partially typed (more progress = higher priority)
          // 2. Words lower on screen (higher y = more urgent)
          // 3. Earlier spawn order (lower index in array)
          matchingIndices.sort((a, b) => {
            // Prioritize words with more typed characters
            const progressDiff = b.word.typed - a.word.typed
            if (progressDiff !== 0) return progressDiff
            // Then prioritize words closer to bottom (higher y)
            const yDiff = b.word.y - a.word.y
            if (yDiff !== 0) return yDiff
            // Finally by spawn order (earlier index first)
            return a.index - b.index
          })

          targetIndex = matchingIndices[0].index
          word = matchingIndices[0].word
          // Lock onto this word
          newLockedWordId = word.id
        }

        if (!word || targetIndex === -1) {
          return { lockedWordId: newLockedWordId }
        }

        const expectedChar = word.text[word.typed]

        if (char.toLowerCase() === expectedChar.toLowerCase()) {
          const newWords = [...state.words]
          newWords[targetIndex] = { ...word, typed: word.typed + 1 }

          if (newWords[targetIndex].typed >= newWords[targetIndex].text.length) {
            const completedWord = newWords[targetIndex]
            newWords.splice(targetIndex, 1)

            const baseScore = completedWord.text.length * 10
            const comboBonus = Math.floor(state.combo / 3) * 50
            const finalScore = baseScore + comboBonus

            // Check if this was a perfect word (no errors - never had a wrong key press)
            const wasPerfect = !completedWord.hadError

            // Track perfect words in a row for Flow State
            if (wasPerfect) {
              incrementPerfectWordsInARow()
            } else {
              resetPerfectWordsInARow()
            }

            setTimeout(() => get().addScore(finalScore), 0)
            get().incrementCombo()

            // Clear lock on word completion
            const finalLockedWordId = null

            // Chain Reaction (Momentum minor): at 5x combo, next word auto-completes
            if (state.pickedMinors.includes('chain-reaction') && state.combo + 1 >= 5) {
              set({ nextWordAutoComplete: true })
            }

            // Damage boss if this was a boss minion word
            if (completedWord.isBossMinion) {
              const boss = get().boss
              const wasBunny = completedWord.minionType === 'bunny'
              const bossPhase = boss?.phase ?? 1
              const bossConfig = boss ? bossConfigs[boss.id as keyof typeof bossConfigs] : null
              const phaseConfig = bossConfig?.phases?.[bossPhase as keyof typeof bossConfig.phases] as any
              const bunnySplits = phaseConfig?.bunnySplits === true

              // Sniper (Precision minor): boss minions take 2x damage
              const damageAmount = state.pickedMinors.includes('sniper') ? (completedWord.hp ?? 1) * 2 : (completedWord.hp ?? 1)
              get().damageBoss(damageAmount)
              get().removeBossMinion(completedWord.id)

              // Bunny splits: when bunny dies in phase 2+, spawn 2 extra motes
              if (wasBunny && bunnySplits && boss) {
                for (let i = 0; i < 2; i++) {
                  setTimeout(() => {
                    const moteWord = generateWord({ pool: 'top2k', capitalized: false, numbers: false })

                    // Spawn across full 50% width (25% to 75%)
                    const spawnAreaWidth = 50
                    const spawnAreaStart = (100 - spawnAreaWidth) / 2
                    const spawnAreaEnd = spawnAreaStart + spawnAreaWidth

                    // Estimate word width based on character count
                    const estimatedWordWidthPercent = moteWord.text.length * 0.7
                    const wordWidthPercent = estimatedWordWidthPercent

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
                        const yOverlap = Math.max(0, 15 - Math.abs(-10 - existingWord.y))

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

                    get().spawnBossMinion({
                      ...moteWord,
                      id: `boss-minion-split-${Date.now()}-${i}`,
                      isBossMinion: true,
                      bossId: boss.id,
                      minionType: 'mote',
                      hp: 1,
                      x: bestX,
                      y: -10,
                    })
                  }, i * 100)
                }
              }
            }

            if (state.scholarChance && Math.random() < state.scholarChance) {
              set({ spawnBonusWord: true })
            }

            if (state.powersUnlocked.includes('momentum') && state.combo >= 3) {
              set({ nextWordAutoComplete: true })
            }

            return { words: newWords, combo: state.combo + 1, lockedWordId: finalLockedWordId }
          }

          return { words: newWords, lockedWordId: newLockedWordId }
        } else {
          // Wrong character for locked word - mark word as having error, reset combo and perfect streak
          get().resetCombo()
          resetPerfectWordsInARow()
          const newWords = [...state.words]
          if (targetIndex !== -1) {
            newWords[targetIndex] = { ...newWords[targetIndex], hadError: true }
            return { words: newWords, lockedWordId: null }
          }
          return { lockedWordId: null }
        }
      }),

      backspace: () => set((state) => {
        if (state.gamePhase !== 'playing' && state.gamePhase !== 'bossIntro') return {}

        let targetIndex = -1

        // Prefer the locked word if it has typed characters
        if (state.lockedWordId) {
          targetIndex = state.words.findIndex((w) => w.id === state.lockedWordId && w.typed > 0)
        }

        // Fallback: any word with typed characters
        if (targetIndex === -1) {
          targetIndex = state.words.findIndex((w) => w.typed > 0)
        }
        if (targetIndex === -1) return {}

        const preservesStreak = state.powersUnlocked.includes('control') && state.backspacePreservesStreak

        if (!preservesStreak) {
          get().resetCombo()
        }

        const newWords = [...state.words]
        newWords[targetIndex] = { ...newWords[targetIndex], typed: newWords[targetIndex].typed - 1 }
        return { words: newWords }
      }),

      submitWord: () => set((state) => {
        if (state.gamePhase !== 'playing' && state.gamePhase !== 'bossIntro') return {}
        const targetIndex = state.words.findIndex((w) => w.typed > 0 && w.typed < w.text.length)
        if (targetIndex === -1) return {}

        const word = state.words[targetIndex]
        const newWords = [...state.words]
        newWords.splice(targetIndex, 1)

        const partialScore = word.typed * 5
        get().addScore(partialScore)
        get().resetCombo()

        // Clear lock if we submitted the locked word
        const newLockedWordId = state.lockedWordId === word.id ? null : state.lockedWordId

        return { words: newWords, lockedWordId: newLockedWordId }
      }),

      clearAllWords: () => set({ words: [], lockedWordId: null }),

      // Waves
      nextWave: () => set((state) => {
        if (state.wave >= 15) {
          get().gameOver()
          return { gamePhase: 'gameover' }
        }

        // Boss wave at 5, 10, 15
        const isBossWave = (state.wave + 1) % 5 === 0

        if (isBossWave && state.wave > 0) {
          return {
            wave: state.wave + 1,
            gamePhase: 'bossIntro',
            waveStartTime: Date.now(),
            boss: null,
            finalFormUsedThisWave: false,
            softLanding: false,
          }
        }

        // Update act based on wave: waves 1-5 act 1, 6-10 act 2, 11-15 act 3
        const newAct = state.wave + 1 <= 5 ? 1 : state.wave + 1 <= 10 ? 2 : 3

        return {
          wave: state.wave + 1,
          act: newAct,
          waveStartTime: Date.now(),
          finalFormUsedThisWave: false,
          softLanding: false,
        }
      }),

      completeAct: () => set((state) => ({
        act: Math.min(state.act + 1, 3) as 1 | 2 | 3,
        wave: 1,
      })),

      // Upgrades
      pickUpgrade: (upgradeId) => set((state) => {
        const newState: Partial<GameState> = {
          activeUpgrades: [...state.activeUpgrades, upgradeId],
          gamePhase: 'playing',
        }
        // If we just defeated a boss (gamePhase was upgradePick), advance to next normal wave
        // The wave counter is currently at the boss wave number
        if (state.previousPhase === 'upgradePick' || state.gamePhase === 'upgradePick') {
          newState.wave = state.wave + 1
          newState.waveStartTime = Date.now()
          newState.finalFormUsedThisWave = false
        }
        return newState
      }),

      getUpgradeChoices: (count = 3) => {
        const state = get()
        const chosenIds = new Set(state.activeUpgrades)

        // After each boss wave (waves 5, 10, 15), offer 3 minor power choices
      // Waves 5 and 10: choose minor powers for existing major
      // Wave 15: game over, no choices
      const isBossTransitionWave = state.wave > 0 && state.wave % 5 === 0

      if (isBossTransitionWave && state.wave < 15) {
        // After boss wave: offer 3 minor power choices for the active major
        const major = majorPowers.find(m => m.id === state.majorPower)
        if (major) {
          const unpickedMinors = major.minors.filter(m => !state.pickedMinors.includes(m.id))
          const shuffled = [...unpickedMinors].sort(() => Math.random() - 0.5)
          return shuffled.slice(0, count)
        }
      }

      // During normal play (or if no major power selected), limit to 9 total powers concept
      // But still offer upgrade choices from the upgrades array with cap
      const available = upgrades.filter((u) => !chosenIds.has(u.id))
        const actConfig = actConfigs[state.act as keyof typeof actConfigs]
        const isBossWave = state.wave % actConfig.waves === 0
        const filtered = available.filter((u) =>
          isBossWave ? u.category === 'boss' : u.category !== 'boss'
        )

        const shuffled = [...filtered].sort(() => Math.random() - 0.5)
        return shuffled.slice(0, count)
      },

      // Major Power System
      pickMajorPower: (majorId: MajorPowerId) => set(() => {
        const major = majorPowers.find(m => m.id === majorId)
        if (!major) return {}

        // Apply major power's immediate effects
        const effects: Partial<GameState> = {
          majorPower: majorId,
          gamePhase: 'playing',
        }

        // Momentum: first word falls slower (handled in word spawning)
        // Precision: score multiplier
        // Endurance: second wind available
        if (majorId === 'precision') {
          effects.scoreMultiplier = 1.15 // matches Sharp Keys
        }
        if (majorId === 'endurance') {
          effects.secondWind = true
        }

        return effects
      }),

      pickMinorPower: (minorId: string) => set((state) => {
        const major = majorPowers.find(m => m.id === state.majorPower)
        if (!major) return {}

        const minor = major.minors.find(m => m.id === minorId)
        if (!minor) return {}

        // Check if already picked
        if (state.pickedMinors.includes(minorId)) return {}

        // Apply minor power effects based on ID
        const effects: Partial<GameState> = {
          pickedMinors: [...state.pickedMinors, minorId],
          gamePhase: 'playing',
        }

        // Momentum minors
        if (minorId === 'quick-draw') {
          effects.firstWordSpeedMult = 0.5
        }
        if (minorId === 'chain-reaction') {
          effects.chainComboEnabled = true
        }
        if (minorId === 'flow-state') {
          effects.perfectBonus = 0.5
        }

        // Precision minors
        if (minorId === 'sharp-keys') {
          effects.scoreMultiplier = (effects.scoreMultiplier ?? 1) * 1.15
        }
        if (minorId === 'perfect-pitch') {
          effects.perfectBonus = (effects.perfectBonus ?? 0) + 1.0
        }
        if (minorId === 'sniper') {
          effects.heavyHitter = true // reusing for boss damage
        }

        // Endurance minors
        if (minorId === 'second-wind') {
          effects.secondWind = true
        }
        if (minorId === 'iron-will') {
          effects.scoreMultiplier = (effects.scoreMultiplier ?? 1) * 1.5 // conditional in addScore
        }
        if (minorId === 'safety-net') {
          effects.softLanding = true // reusing for negate first death
        }

        return effects
      }),

      getMajorPowerChoices: () => {
        // Return all 3 major powers (could randomize later)
        return majorPowers
      },

      getMinorPowerChoices: (count = 3) => {
        const state = get()
        const major = majorPowers.find(m => m.id === state.majorPower)
        if (!major) return []

        const available = major.minors.filter(m => !state.pickedMinors.includes(m.id))
        const shuffled = [...available].sort(() => Math.random() - 0.5)
        return shuffled.slice(0, count)
      },

      // Powers
      unlockPower: (powerId) => set((state) => ({
        powersUnlocked: [...new Set([...state.powersUnlocked, powerId])],
      })),

      hasPower: (powerId) => get().powersUnlocked.includes(powerId),

      activateOverdrive: () => set((state) => {
        const now = Date.now()
        if (now < state.overdriveCooldownUntil || state.overdriveActive) return {}

        const config = powerPacks.find(p => p.id === 'ascension')?.abilities.find(a => a.id === 'overdrive')?.config
        const duration = (config?.duration as number) ?? 5000
        const cooldown = (config?.cooldownMs as number) ?? 30000

        return {
          overdriveActive: true,
          overdriveEndTime: now + duration,
          overdriveCooldownUntil: now + cooldown,
        }
      }),

      triggerFinalForm: () => set((state) => {
        if (state.finalFormUsedThisWave) return {}
        const config = powerPacks.find(p => p.id === 'ascension')?.abilities.find(a => a.id === 'final-form')?.config
        const count = (config?.autoPerfectCount as number) ?? 5
        return {
          finalFormUsedThisWave: true,
          finalFormCharges: count,
        }
      }),

      updateOverdrive: () => set((state) => {
        if (!state.overdriveActive) return {}
        const now = Date.now()
        if (now >= state.overdriveEndTime) {
          return { overdriveActive: false }
        }
        return {}
      }),

      // Boss
      spawnBoss: (bossId) => {
        const config = bossConfigs[bossId as keyof typeof bossConfigs]
        if (!config) return
        set({
          boss: {
            id: config.id,
            name: config.name,
            maxHp: config.maxHp,
            hp: config.maxHp,
            phase: 1,
            maxPhases: config.maxPhases,
            minions: [],
            config: config.phases[1],
          },
          gamePhase: 'playing',
        })
      },

      damageBoss: (amount) => set((state) => {
        if (!state.boss) return {}
        const newHp = Math.max(0, state.boss.hp - amount)
        const phaseThreshold = state.boss.maxHp / state.boss.maxPhases
        const newPhase = Math.min(state.boss.maxPhases, Math.floor((state.boss.maxHp - newHp) / phaseThreshold) + 1)

        const config = bossConfigs[state.boss.id as keyof typeof bossConfigs]
        const bossDefeated = newHp <= 0

        // If boss defeated, check if this was wave 15 → game over
        // Otherwise, if player has major power with unpicked minors → minorPick
        // Otherwise → upgradePick (legacy)
        let nextPhase: GamePhase = state.gamePhase
        if (bossDefeated) {
          // Check if this was the wave 15 boss → game over
          const nextWave = state.wave + 1
          if (nextWave >= 15) {
            nextPhase = 'gameover'
          } else if (state.majorPower && state.majorPower !== null) {
            const major = majorPowers.find(m => m.id === state.majorPower)
            const hasMinorsLeft = major && major.minors.some(m => !state.pickedMinors.includes(m.id))
            nextPhase = hasMinorsLeft ? 'minorPick' : 'upgradePick'
          } else {
            nextPhase = 'upgradePick'
          }
        }

        return {
          boss: bossDefeated ? null : {
            ...state.boss,
            hp: newHp,
            phase: newPhase,
            config: config?.phases[newPhase as keyof typeof config.phases] ?? state.boss.config,
          },
          gamePhase: nextPhase,
        }
      }),

      spawnBossMinion: (minion) => set((state) => ({
        boss: state.boss ? { ...state.boss, minions: [...state.boss.minions, minion] } : null,
        words: state.boss ? [...state.words, minion] : state.words,
      })),

      removeBossMinion: (id) => set((state) => ({
        boss: state.boss ? { ...state.boss, minions: state.boss.minions.filter(m => m.id !== id) } : null,
        words: state.boss ? state.words.filter(w => w.id !== id) : state.words,
      })),

      advanceBossPhase: () => set((state) => {
        if (!state.boss) return {}
        const newPhase = Math.min(state.boss.maxPhases, state.boss.phase + 1)
        const config = bossConfigs[state.boss.id as keyof typeof bossConfigs]
        return {
          boss: {
            ...state.boss,
            phase: newPhase,
            config: config?.phases[newPhase as keyof typeof config.phases] ?? state.boss.config,
          },
        }
      }),

      // Persistence
      setPlayerName: (name) => set({ playerName: name }),

      saveHighScore: (score) => set((state) => {
        const newScores = [...state.highScores, score].sort((a, b) => b - a).slice(0, 10)
        return { highScores: newScores }
      }),

      saveRunRecord: (record) => set((state) => ({
        runHistory: [{ ...record, id: generateId(), timestamp: Date.now() }, ...state.runHistory].slice(0, 50),
        totalRuns: state.totalRuns + 1,
        bestWave: Math.max(state.bestWave, record.wave),
        bestAct: Math.max(state.bestAct, record.act),
      })),

      // Settings
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      setReducedMotion: (enabled) => set({ reducedMotion: enabled }),
    }),
    {
      name: 'typewave-storage',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        console.log('[Migration] Running migrate, version:', version, 'state:', persistedState);
        // Clear stale game state fields that shouldn't persist across runs
        if (version < 2) {
          const migrated = {
            ...persistedState,
            gamePhase: 'menu',
            score: 0,
            wave: 1,
            act: 1,
            lives: 3,
            maxLives: 3,
            combo: 0,
            maxCombo: 0,
            words: [],
            activeUpgrades: [],
            boss: null,
            overdriveActive: false,
            overdriveEndTime: 0,
            overdriveCooldownUntil: 0,
            finalFormUsedThisWave: false,
            finalFormCharges: 0,
            runStartTime: 0,
            waveStartTime: 0,
            bossBurstIndex: 0,
            // Keep persistence-only fields
            powersUnlocked: persistedState.powersUnlocked ?? [],
            highScores: persistedState.highScores ?? [],
            runHistory: persistedState.runHistory ?? [],
            totalRuns: persistedState.totalRuns ?? 0,
            bestWave: persistedState.bestWave ?? 0,
            bestAct: persistedState.bestAct ?? 0,
            playerName: persistedState.playerName ?? '',
            lastRunScore: persistedState.lastRunScore ?? 0,
            soundEnabled: persistedState.soundEnabled ?? true,
            reducedMotion: persistedState.reducedMotion ?? false,
          };
          console.log('[Migration] Migrated state:', migrated);
          return migrated;
        }
        return persistedState;
      },
      partialize: (state) => ({
        powersUnlocked: state.powersUnlocked,
        highScores: state.highScores,
        runHistory: state.runHistory,
        totalRuns: state.totalRuns,
        bestWave: state.bestWave,
        bestAct: state.bestAct,
        playerName: state.playerName,
        lastRunScore: state.lastRunScore,
        soundEnabled: state.soundEnabled,
        reducedMotion: state.reducedMotion,
      }),
    }
  )
)

// ========================================
// Selectors (for performance)
// ========================================

export const selectWords = (state: GameState) => state.words
export const selectScore = (state: GameState) => state.score
export const selectWave = (state: GameState) => state.wave
export const selectAct = (state: GameState) => state.act
export const selectLives = (state: GameState) => state.lives
export const selectCombo = (state: GameState) => state.combo
export const selectPhase = (state: GameState) => state.gamePhase
export const selectBoss = (state: GameState) => state.boss
export const selectActiveUpgrades = (state: GameState) => state.activeUpgrades
export const selectPowersUnlocked = (state: GameState) => state.powersUnlocked
export const selectHighScores = (state: GameState) => state.highScores
export const selectOverdrive = (state: GameState) => ({
  active: state.overdriveActive,
  endTime: state.overdriveEndTime,
  cooldownUntil: state.overdriveCooldownUntil,
})
export const selectFinalForm = (state: GameState) => ({
  charges: state.finalFormCharges,
  usedThisWave: state.finalFormUsedThisWave,
})