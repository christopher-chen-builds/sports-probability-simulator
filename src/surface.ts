import type { State } from './engine.ts'
import { breaker } from './tennis.ts'
import { other } from './core.ts'
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const ring = (x: number, y: number, r: number, fill: string, stroke = 'none', w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const colors = ['#c1fa60', '#ab9cff']
function player(x: number, y: number, p: number, active = false, r = 11) {
  const c = colors[p]
  return `<g filter="url(#shadow)">${active ? ring(x, y, r + 8, '#11141daf', '#ffffff', 2) : ''}${ring(x, y, r, c, '#141824', 2.4)}${ring(x, y, r * 0.73, 'none', '#ffffff99', 1)}</g>`
}
const arrow = (d: string) =>
  `<path class="route" d="${d}" stroke="#fff" stroke-dasharray="5 7" stroke-linecap="round" stroke-width="3.2" fill="none" marker-end="url(#arrow)" filter="url(#shadow)"/>`
function hoops(s: Extract<State, { sport: 'basketball' }>) {
  const three = s.play === 'three',
    mix = s.play === 'mix',
    x = three ? 444 : mix ? 406 : 505,
    y = three ? 225 : mix ? 152 : 211
  const side = `<rect x="60" y="105" width="110" height="90" fill="url(#paint)" fill-opacity=".98"/>
  <path d="M60 28H142A138 138 0 0 1 142 272H60M60 105H170V195H60M60 115H170V185H60"/>
  <path d="M170 116a34 34 0 0 1 0 68"/><path stroke-dasharray="6 5" d="M170 116a34 34 0 0 0 0 68"/>
  <path d="M91 126a24 24 0 0 1 0 48M82 133v34" stroke-width="3"/>
  <circle cx="90" cy="150" r="6" stroke="#ff7044" stroke-width="3"/>
  ${repeat(4, (i) => `<path d="M${104 + i * 15} 100v5m0 90v5"/>`)}`
  return `<rect x="39" y="-4" width="582" height="308" fill="#293343"/>
  <rect x="40" y="0" width="580" height="300" fill="url(#sideline)"/>
  <rect x="60" y="10" width="540" height="280" fill="url(#wood)"/>
  <rect x="60" y="10" width="540" height="280" fill="url(#planks)"/>
  <g fill="none" stroke="#fff6e2" stroke-opacity=".98" stroke-width="1.8">
  <path d="M60 10H600V290H60ZM330 10V290"/>
  <circle cx="330" cy="150" r="36" fill="#202937"/>
  <circle cx="330" cy="150" r="31" stroke-width="1" stroke-opacity=".5"/>
  <path d="M308 165l7-16h8l-7 16zm12 0 13-29h8l-13 29zm12 0 10-22h8l-10 22z" stroke="none" fill="#f4e7d1"/>
  ${side}<g transform="translate(660 0) scale(-1 1)">${side}</g></g>
  <g fill="#fff" opacity=".65">${repeat(2, (i) => `<g transform="translate(${i ? 610 : 50} 150) rotate(${i ? 90 : -90})">${repeat(15, (j) => `<path d="M${j * 9 - 68} 4l5-8h4l-5 8z"/>`)}</g>`)}</g>
  <g transform="${s.turn ? 'translate(660 0) scale(-1 1)' : ''}">
  ${[
    [405, 83],
    [547, 40],
    [486, 75],
    [557, 255],
    [x, y],
  ]
    .map(([a, b], i) => player(a, b, s.turn, i === 4))
    .join('')}
  ${[
    [443, 104],
    [538, 72],
    [530, 163],
    [539, 232],
    [three ? 486 : mix ? 446 : 510, three ? 212 : mix ? 164 : 172],
  ]
    .map(([a, b]) => player(a, b, other(s.turn)))
    .join('')}
  ${s.result === -1 ? arrow(`M${x + 18} ${y - 16} Q${(x + 590) / 2} ${three ? y - 135 : y - 101} 565 138`) : ''}
  <g transform="translate(${x + 13},${y - 10}) rotate(-25)">${ring(0, 0, 8, '#ff8635', '#1b293e', 1.4)}
  <path d="M0-8V8M-8 0H8M-5-6Q0 0-5 6M5-6Q0 0 5 6" fill="none" stroke="#512e1e" stroke-width="1.2"/></g></g>`
}
function racket(s: Extract<State, { sport: 'tennis' }>) {
  const top = (s.points[0] + s.points[1]) % 2 === 0
  return `<rect x="27" y="1" width="606" height="298" rx="6" fill="#136559"/>
  <rect x="81" y="34" width="498" height="232" fill="url(#floor)" stroke="#fff" stroke-width="2.8"/>
  <path d="M81 63H579M81 237H579M196 63V237M464 63V237M196 150H464M81 150h7M579 150h-7" fill="none" stroke="#fff" stroke-width="2.5"/>
  <path d="M196 63H330V150H196ZM330 150H464V237H330Z" fill="#fff" opacity=".045"/>
  <path d="M330 20V280" stroke="#0b2a48" stroke-width="9"/><path d="M330 20V280" stroke="white" stroke-width="2.5"/>
  <g transform="${s.turn ? 'rotate(180 330 150)' : ''}">
  ${player(70, top ? 200 : 100, s.turn, true, 13)}${player(587, top ? 88 : 212, other(s.turn), false, 13)}
  ${s.result === -1 ? arrow(`M94 ${top ? 190 : 110} Q235 ${top ? 142 : 158} 438 ${top ? 97 : 203}`) : ''}
  ${ring(97, top ? 170 : 130, 6, '#d8ff45', 'white', 1.4)}</g>
  <text x="330" y="289" fill="white" font-size="12" text-anchor="middle" font-weight="800" letter-spacing="2">${breaker(s) ? 'TIEBREAK' : 'SINGLES'}</text>`
}
function gridiron(s: Extract<State, { sport: 'football' }>) {
  const x = 70 + s.yard * 5.2,
    goal = x + s.distance * 5.2
  return `<g transform="${s.turn ? 'rotate(180 330 150)' : ''}"><rect x="18" y="12" width="624" height="276" fill="#11513f"/>
  ${repeat(10, (i) => `<rect x="${70 + 52 * i}" y="12" width="26" height="276" fill="#19674e"/>`)}
  <rect x="18" y="12" width="52" height="276" fill="${colors[s.turn]}" opacity=".55"/><rect x="590" y="12" width="52" height="276" fill="${colors[other(s.turn)]}" opacity=".55"/>
  <g stroke="#fff" fill="none"><rect x="18" y="12" width="624" height="276" stroke-width="2.6"/>
  ${repeat(21, (i) => `<path opacity=".7" stroke-width="${i % 2 ? 1 : 2}" d="M${70 + i * 26} 12V288"/>`)}
  ${repeat(99, (i) => `<path opacity=".68" d="M${75.2 + i * 5.2} 129v6m0 30v6M${75.2 + i * 5.2} 16v6m0 256v6"/>`)}
  </g>${repeat(9, (i) => `<g fill="white" text-anchor="middle" font-size="22" font-family="Barlow"><text x="${122 + 52 * i}" y="260">${50 - Math.abs(4 - i) * 10}</text><text x="${122 + 52 * i}" y="260" transform="rotate(180 330 150)">${50 - Math.abs(4 - i) * 10}</text></g>`)}
  <path d="M${x} 12V288" stroke="#4498ff" stroke-width="4"/>${s.fourth ? `<path d="M${goal} 12V288" stroke="#ffdc52" stroke-width="3"/>` : ''}
  ${repeat(5, (i) => player(x - 10, 112 + i * 19, s.turn, false, 6) + player(x + 12, 112 + i * 19, other(s.turn), false, 6))}
  ${player(x - 32, 150, s.turn, true, 8)}
  ${s.result === -1 ? arrow(`M${x - 24} 135 Q${x - 23} 75 ${s.fourth && s.play === 'kick' ? 606 : Math.min(590, x + (s.play === 'punt' && s.fourth ? 205 : 74))} 78`) : ''}
  </g>`
}
function park(s: Extract<State, { sport: 'baseball' }>) {
  return `<path fill="#a56542" d="M330 288 62 116Q330-112 598 116Z"/>
  <path fill="#19664e" d="M330 277 77 116Q330-90 583 116Z"/>
  ${repeat(6, (i) => `<path d="M330 267L${114 + 72 * i} ${99 - Math.sin(i * 0.56) * 65}L${149 + 72 * i} ${99 - Math.sin((i + 0.5) * 0.56) * 65}Z" fill="#2e8864" opacity=".37"/>`)}

  <path d="M330 268 168 163Q196 76 330 76Q464 76 492 163Z" fill="#bb7e56"/>
  <path d="M330 247 213 172 330 97 447 172Z" fill="#217555" stroke="#bd8766" stroke-width="25"/>
  <path d="M70 104L330 268 590 104M195 182 330 95 465 182" fill="none" stroke="white" stroke-width="2"/>
  ${repeat(7, (i) => {
    const [x, y] = [
      [135, 99],
      [330, 42],
      [525, 99],
      [174, 147],
      [258, 108],
      [398, 109],
      [476, 144],
    ][i]
    return player(x, y, other(s.turn), false, 7)
  })}
  <ellipse cx="330" cy="180" rx="29" ry="17" fill="#c39369"/><path d="M323 180h14" stroke="white" stroke-width="3"/>
  ${[
    [465, 182],
    [330, 95],
    [195, 182],
  ]
    .map(
      ([x, y], i) =>
        `<path d="M${x} ${y - 9}l13 9-13 9-13-9Z" fill="white"/>${s.bases & (1 << i) ? player(x, y - 10, s.turn, true, 11) : ''}`,
    )
    .join('')}
  <path d="M321 260h18v9l-9 6-9-6z" fill="white"/>${player(306, 263, s.turn, false, 9)}${player(330, 173, other(s.turn), false, 9)}
  ${s.result === -1 && s.bases & 2 ? arrow(s.aggressive ? 'M308 86Q109 154 289 245' : 'M308 86Q246 99 196 157') : ''}`
}
export function surface(s: State, description: string) {
  const art =
    s.sport === 'basketball'
      ? hoops(s)
      : s.sport === 'football'
        ? gridiron(s)
        : s.sport === 'tennis'
          ? racket(s)
          : park(s)
  return `<svg role="img" aria-label="${description} · illustrative positions" class="surface" viewBox="0 0 660 300">
  <defs>
  <linearGradient id="wood" x2="0" y2="1"><stop stop-color="#cc9156"/><stop offset=".43" stop-color="#e9b778"/><stop offset="1" stop-color="#bf814c"/></linearGradient>
  <linearGradient id="paint"><stop stop-color="#1c2637"/><stop offset="1" stop-color="#384557"/></linearGradient>
  <pattern id="sideline" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 6 0" stroke="white" opacity=".05"/></pattern>
  <pattern id="planks" width="103" height="28" patternUnits="userSpaceOnUse"><path d="M0 0H103M0 7H103M0 14H103M0 21H103M13 0v7M67 7v7M24 14v7M89 21v7" stroke="#5e350e" stroke-opacity=".25"/><path d="M0 11H103M0 25H103" stroke="white" stroke-opacity=".12" stroke-width="6"/><path d="M13 3.5h90M0 18h24M67 10h36M89 25h14" stroke-width="6.4" stroke="#592908" opacity=".12"/><path d="M9 2h31m27 7h46M7 19h64M27 23h23" stroke="#fff" opacity=".18" stroke-width=".6"/></pattern>
  <linearGradient id="floor" x1="0" y1="0" x2="0.8" y2="1"><stop stop-color="#2479bd"/><stop offset=".52" stop-color="#2266a5"/><stop offset="1" stop-color="#194978"/></linearGradient>
  <filter id="shadow" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#00122a" flood-opacity=".6"/></filter>
  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="white"/></marker>
  </defs>${art}</svg>`
}
