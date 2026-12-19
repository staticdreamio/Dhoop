import type {City} from './model.ts'

interface WalkLink {
  from: number
  to: number
  budget: number
  step: number
  active: 'sunny' | 'shortest'
  replay?: boolean
}

export function readLink(city:City, hash = window.location.hash): WalkLink | null {
  const match = /^#walk=(\d{1,3})-(\d{1,3})-(\d{1,3})-([01235])-(sunny|shortest)(-replay)?$/.exec(hash)
  if (!match) return null
  const [from,to,step,budget] = match.slice(1,5).map(Number)
  if (from === to || !city.places[from] || !city.places[to] || !city.times[step]) return null
  const active = budget && match[5] === 'sunny' ? 'sunny' : 'shortest'
  return match[6] ? {from,to,step,budget,active,replay:true} : {from,to,step,budget,active}
}

export function walkHash({from,to,step,budget,active,replay}: WalkLink) {
  return '#walk=' + [from,to,step,budget,active].join('-') + (replay ? '-replay' : '')
}

export function writeLink(value: WalkLink): void {
  const hash = walkHash(value)
  if (window.location.hash !== hash) {
    try {
      window.history.replaceState(null, '', hash)
    } catch {
      // A local file or a sandboxed preview may forbid rewriting the URL.
      window.location.hash = hash
    }
  }
}
