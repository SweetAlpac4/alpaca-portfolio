import { memo } from 'react'
import { DRAGON_BODY, DRAGON_WING } from '../lib/dragonArt'
import { FLIGHT_LENGTH, passagesFor, PILLAR_WIDTH, type Flight } from '../lib/endFlight'

const NightSky = memo(function NightSky() {
  return <>
    <defs>
      <linearGradient id="flight-dusk" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#17132e" /><stop offset=".55" stopColor="#42305b" /><stop offset="1" stopColor="#a6778e" />
      </linearGradient>
      <pattern id="flight-basalt" width="14" height="18" patternUnits="userSpaceOnUse">
        <rect width="14" height="18" fill="#251a38" />
        <path d="M1 2h6v2H1zm7 9h4v3H8z" fill="#372743" /><path d="M3 14h3v1H3z" fill="#52405d" />
      </pattern>
    </defs>
    <rect width="400" height="200" fill="url(#flight-dusk)" />
    {Array.from({ length: 53 }, (_, i) =>
      <rect key={i} x={(i * 137 + i * i) % 400} y={(i * 53 + 5) % 131} width={i % 7 ? 1 : 2} height="1" fill={i % 3 ? '#b6a3cb' : '#fff1d6'} />
    )}
    <path fill="#d5a9ba" d="M313 28h12v3h4v12h-4v3h-12v-3h-3V31h3z" />
    <path fill="#ba8ea8" d="M313 39h4v3h8v2h-12z" />
  </>
})

const Dragon = memo(function Dragon({ flap }: { flap: boolean }) {
  return <g>
    {DRAGON_BODY.map(path => <path key={path.d} {...path} />)}
    <g transform={flap ? 'translate(0 2) scale(1 -.56)' : undefined}>
      {DRAGON_WING.map(path => <path key={path.d} {...path} />)}
    </g>
  </g>
})

export function EndFlightScene({ flight, crystal = false }: { flight: Flight, crystal?: boolean }) {
  const { x, y, vy } = flight
  const islandOffset = x * .18 % 304
  return <svg className="end-flight__scene" viewBox="0 0 400 200" aria-hidden="true" shapeRendering="crispEdges">
    <NightSky />
    {[0, 1, 2, 3, 4].map(i => <g key={i} transform={`translate(${i * 152 - islandOffset} ${92 + i % 2 * 18})`}>
      <path fill="#66516e" d="M0 15h7v-4h13V9h18V-7h4V9h14V-18h5V8h14v4h14v5H73v5H61v6H48v7H36v-6H23v-6H12v-4H0z" />
      <path fill="#90748c" d="M4 14h16v-3h53v2H39v3H4z" />
    </g>)}
    {(crystal || x < 160) && <g transform={`translate(${130 - x} 99)`}>
      {!crystal && <path fill="#f8d8fd" d="M-2-99h4v87h-4z" opacity=".8" />}
      <path fill="#b993ce" d="M-1 13h2v68h-2z" opacity=".5" />
      <path d="m0-13 10 13L0 13-10 0z" fill="#55335e" stroke="#efbbf6" />
      <path d="m0-8 5 8-5 7-5-7z" fill="#ee9de1" /><path d="m0-8 5 8H0z" fill="#ffe8d7" />
      <path fill="#292037" d="M-12 78h24v23h-24z" />
    </g>}
    {passagesFor(flight).filter(p => p.x > x - 110 && p.x < x + 360).map(p =>
      <g key={p.x} transform={`translate(${68 + p.x - x} 0)`}>
        <rect y={p.floor} width={PILLAR_WIDTH} height={200 - p.floor} fill="url(#flight-basalt)" />
        <path fill="#785986" d={`M0 ${p.floor}h28v3H3v${197-p.floor}H0z`} />
        {p.top > 0 && <><rect width="28" height={p.top} fill="url(#flight-basalt)" /><rect y={p.top-3} width="28" height="3" fill="#91698d" /></>}
        <path d={`M14 ${p.floor - 28}l7 8-7 8-7-8z`} fill="none" stroke="#ffd797" strokeWidth="2" />
      </g>
    )}
    {flight.mode === 'journey' && x > FLIGHT_LENGTH - 340 && <g transform={`translate(${68 + FLIGHT_LENGTH - x} 0)`}>
      <rect width="6" height="200" fill="#f8d9bc" /><rect x="6" width="20" height="200" fill="#deabbb" opacity=".65" />
    </g>}
    <g transform={`translate(68 ${y}) rotate(${vy * .095})`}>
      {flight.boost > 0 && <path fill="#ffe0a0" d="M-58 0h19v1h-19zm13 6h15v1h-15zm2-10h12v1h-12z" />}
      <Dragon flap={Math.floor(x / 20) % 2 === 1} />
    </g>
  </svg>
}

export function DragonFarewell() {
  return <svg className="end-flight__farewell" viewBox="0 0 400 200" aria-hidden="true" shapeRendering="crispEdges">
    <g className="end-flight__departing"><Dragon flap={false} /></g>
  </svg>
}
