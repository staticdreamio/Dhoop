import type { City, Point, Walk } from './model.ts'
import { compare, SPEED } from './route.ts'

interface Run { start: number; end: number; lit: boolean }
export interface Journey {
  seconds: number
  sunnySeconds: number
  runs: Run[]
  points: Point[]
  // The visual clock uses whole seconds at arrival. Preserve physical time
  // for visibility tests at points along the path.
  trueSeconds: number
  cumulative: number[]
}
export interface Reading {
  point:Point
  lit:boolean
  arrived:boolean
  sunnySeconds:number
}
export interface Departure { step:number; sunnySeconds:number; seconds:number }

/** Count toggles up through the closest simulated minute. Initially shaded. */
export function litAt(changes:number[], minute:number):boolean {
  let i=0
  while (i<changes.length && changes[i]<=minute) i++
  return i%2 === 1
}

export function sunAt(city:City,step:number,elapsed:number):[number,number,number] {
  const offset = city.times[step].minute - city.replay.start + Math.round(elapsed/60)
  const vector = city.replay.sun[offset]
  if (!vector) throw new RangeError('Time outside the simulated window')
  return vector
}

/** Keep the chosen path fixed. At each spatial sample use the light for
 * the minute closest to when the walker actually passes its midpoint. */
export function journey(city:City,walk:Walk,step:number):Journey {
  const origin = city.times[step].minute - city.replay.start
  const trueSeconds = walk.meters / SPEED
  if (origin<0 || origin+Math.round(trueSeconds/60)>=city.replay.sun.length) {
    throw new RangeError('Walk extends past the simulated window')
  }
  const runs: Run[]=[]
  const cumulative=[0]
  let distance=0, inSun=0
  for (let i=0;i<walk.edgeIds.length;i++) {
    const edge = walk.edgeIds[i]
    const [a,b,meters]=city.edges[edge]
    const samples=city.replay.changes[edge]
    // The same undirected link can be traversed in either direction.
    const p=walk.points[i], q=walk.points[i+1]
    const at=(u:Point,v:number)=>u[0]===city.nodes[v][0] && u[1]===city.nodes[v][1]
    const forward=at(p,a) && at(q,b)
    if (!forward && !(at(p,b) && at(q,a))) throw new Error('Disconnected itinerary')
    const span=meters/samples.length
    for(let s=0;s<samples.length;s++) {
      const offset=origin+Math.round((distance+(s+.5)*span)/(60*SPEED))
      const lit=litAt(samples[forward?s:samples.length-1-s],offset)
      const last=runs.at(-1)
      const end=(distance+(s+1)*span)/SPEED
      if (last && last.lit===lit) last.end=end
      else runs.push({start:last?.end??0,end,lit})
      if(lit)inSun+=span
    }
    distance+=meters
    cumulative.push(distance/SPEED)
  }
  // The timeline ends exactly at the displayed whole second. Its uniform
  // scale changes no physical sampling times or integrated sunlight totals.
  if (walk.seconds && trueSeconds) {
    const ratio = walk.seconds / trueSeconds
    for(const run of runs) {
      run.start *= ratio
      run.end *= ratio
    }
    if(runs.length) runs[runs.length-1].end=walk.seconds
  }
  return {points:walk.points,cumulative,trueSeconds,runs,
          seconds:walk.seconds,sunnySeconds:Math.round(inSun/SPEED)}
}

export function positionAt(trip:Journey,elapsed:number):Reading {
  const t=Math.max(0,Math.min(trip.seconds,elapsed))
  if (t>=trip.seconds) return {point:trip.points.at(-1)!,lit:trip.runs.at(-1)?.lit??false,
    arrived:true,sunnySeconds:trip.sunnySeconds}
  const real=trip.trueSeconds/trip.seconds
  const passing=t*real
  let i=1
  while (i<trip.cumulative.length-1 && trip.cumulative[i]<=passing) i++
  const a=trip.points[i-1], b=trip.points[i]
  const f=(passing-trip.cumulative[i-1])/(trip.cumulative[i]-trip.cumulative[i-1])
  let sun=0,lit=false
  for(const r of trip.runs) {
    if (r.start>t) break
    lit=r.lit
    if(lit)sun+=Math.min(t,r.end)-r.start
  }
  return {point:[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])],lit,arrived:false,
          sunnySeconds:Math.min(Math.round(sun*real),trip.sunnySeconds,Math.round(t))}
}

/** Compare the proposed walk at each allowed departure. Replan before
 * replaying, since a different route may become preferable later. */
export function departures(city:City,from:number,to:number,step:number,budget:number):Departure[] {
  const latest=city.times[step].minute+60
  const entries:Departure[]=[]
  for(let i=step;i<city.times.length && city.times[i].minute<=latest;i++) {
    const plan=compare(city,from,to,i,budget)
    const {seconds,sunnySeconds}=journey(city,plan.sunny,i)
    entries.push({step:i,seconds,sunnySeconds})
  }
  return entries
}
