import { CaveGame } from './CaveGame'
import { DeepDarkGame } from './DeepDarkGame'
import { EndFlightGame } from './EndFlightGame'
import { FishingGame } from './FishingGame'
import { NetherGame } from './NetherGame'
import type { GameWorldId } from './GameWorlds'

type Props = {
  id: GameWorldId
  onClose: () => void
  onTravel: (id: GameWorldId) => void
  onFlightHome: () => void
}

export default function Minigame({ id, onClose, onTravel, onFlightHome }: Props) {
  switch (id) {
    case 'fishing': return <FishingGame onClose={onClose} onGoToNether={() => onTravel('nether')} />
    case 'cave': return <CaveGame onClose={onClose} />
    case 'silent-steps':
    case 'furnace': return <DeepDarkGame entry={id} onClose={onClose} onTravel={onTravel} />
    case 'nether': return <NetherGame onClose={onClose} onGoToFishing={() => onTravel('fishing')} />
    case 'flight': return <EndFlightGame onClose={onClose} onHome={onFlightHome} />
  }
}
