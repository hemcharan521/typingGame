import React from 'react'
import { Word } from '../store/gameStore'

interface WordProps {
  word: Word
  isCurrentTarget?: boolean
  obscured?: boolean
}

export const WordComponent: React.FC<WordProps> = React.memo(({ word, isCurrentTarget, obscured }) => {
  const { text, typed, x, y } = word

  // Split word into typed and untyped parts
  const typedPart = text.slice(0, typed)
  const remainingPart = text.slice(typed)

  return (
    <div
      className={`word ${isCurrentTarget ? 'target' : ''}`}
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        transform: 'translate(-50%, -50%)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: isCurrentTarget ? 10 : 1,
      }}
      aria-label={text}
    >
      <span className="typed-char">{typedPart}</span>
      <span className="untyped-char">
        {obscured
          ? remainingPart.split('').map((char, index) => (index === 0 ? char : '?')).join('')
          : remainingPart}
      </span>
    </div>
  )
})

WordComponent.displayName = 'WordComponent'