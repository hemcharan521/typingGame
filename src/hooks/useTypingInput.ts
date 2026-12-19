import { useEffect, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'

/**
 * Handles keyboard input for the typing game.
 * - Alphanumeric keys: type characters
 * - Backspace: delete last typed character
 * - Enter: submit current word
 * - Escape: pause game
 * - 'O' key: activate Overdrive (Ascension power)
 */
export function useTypingInput() {
  const {
    gamePhase,
    typeChar,
    backspace,
    submitWord,
    pause,
    resume,
    activateOverdrive,
    powersUnlocked,
  } = useGameStore()

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Don't handle input if typing in an input field
      const target = event.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return
      }

      // Global pause with Escape
      if (event.key === 'Escape') {
        event.preventDefault()
        if (gamePhase === 'playing' || gamePhase === 'upgradePick' || gamePhase === 'bossIntro') {
          pause()
        } else if (gamePhase === 'paused') {
          resume()
        }
        return
      }

      // Only handle typing during active gameplay
      if (gamePhase !== 'playing' && gamePhase !== 'bossIntro') {
        return
      }

      // Overdrive activation (O key) - Ascension power pack
      if (event.key.toLowerCase() === 'o' && powersUnlocked.includes('ascension')) {
        event.preventDefault()
        activateOverdrive()
        return
      }

      // Ignore modifier keys alone
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return
      }

      // Handle printable characters
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // Only alphanumeric characters
        if (/^[a-zA-Z0-9]$/.test(event.key)) {
          event.preventDefault()
          typeChar(event.key)
        }
        return
      }

      // Special keys
      switch (event.key) {
        case 'Backspace':
          event.preventDefault()
          backspace()
          break
        case 'Enter':
          event.preventDefault()
          submitWord()
          break
        default:
          break
      }
    },
    [gamePhase, typeChar, backspace, submitWord, pause, resume, activateOverdrive, powersUnlocked]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Prevent context menu on right click (optional, for game feel)
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      if (gamePhase === 'playing' || gamePhase === 'bossIntro') {
        e.preventDefault()
      }
    }
    window.addEventListener('contextmenu', handleContextMenu)
    return () => window.removeEventListener('contextmenu', handleContextMenu)
  }, [gamePhase])
}