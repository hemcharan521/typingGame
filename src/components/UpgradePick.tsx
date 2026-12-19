import React from 'react'
import { useGameStore, Upgrade, MinorPower } from '../store/gameStore'

export const UpgradePick: React.FC = () => {
  const gamePhase = useGameStore((state) => state.gamePhase)
  const getUpgradeChoices = useGameStore((state) => state.getUpgradeChoices)
  const pickUpgrade = useGameStore((state) => state.pickUpgrade)
  const pickMinorPower = useGameStore((state) => state.pickMinorPower)
  const majorPower = useGameStore((state) => state.majorPower)

  const choices = getUpgradeChoices(3)

  if (gamePhase !== 'upgradePick') return null

  const isMinorPowerPhase = majorPower && gamePhase === 'upgradePick'

  return (
    <div className="upgrade-overlay" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
      <div className="upgrade-modal">
        <h2 id="upgrade-title" className="upgrade-title">
          {isMinorPowerPhase ? 'Choose a Minor Power' : 'Choose an Upgrade'}
        </h2>
        <p className="upgrade-subtitle">
          {isMinorPowerPhase
            ? 'Boss defeated! Pick a minor power to enhance your path.'
            : 'Wave complete! Pick one to strengthen your run.'}
        </p>

        <div className="upgrade-cards">
          {choices.map((choice: Upgrade | MinorPower) => {
            // MinorPower doesn't have category, Upgrade does
            const isUpgrade = 'category' in choice

            if (isUpgrade) {
              const upgrade = choice as Upgrade
              return (
                <button
                  key={upgrade.id}
                  className={`upgrade-card ${upgrade.category}`}
                  onClick={() => pickUpgrade(upgrade.id)}
                  type="button"
                >
                  <div className="upgrade-category">{upgrade.category.toUpperCase()}</div>
                  <h3 className="upgrade-name">{upgrade.name}</h3>
                  <p className="upgrade-description">{upgrade.description}</p>
                </button>
              )
            } else {
              const minor = choice as MinorPower
              return (
                <button
                  key={minor.id}
                  className="upgrade-card minor"
                  onClick={() => pickMinorPower(minor.id)}
                  type="button"
                >
                  <div className="upgrade-category">MINOR</div>
                  <h3 className="upgrade-name">{minor.name}</h3>
                  <p className="upgrade-description">{minor.description}</p>
                </button>
              )
            }
          })}
        </div>
      </div>
    </div>
  )
}