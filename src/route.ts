import type { City, Walk, Comparison } from './model.ts'

export const SPEED = 1.25 // metres per second

/** Display walk and sunlight rounded to seconds. Derive shade as the
 * remainder so that sun + shade = total, even near half-second boundaries. */
export function explain({shortest, sunny}: Comparison) {
  const shortestShade = shortest.seconds - shortest.sunnySeconds
  const sunnyShade = sunny.seconds - sunny.sunnySeconds
  return {
    gain: sunny.sunnySeconds - shortest.sunnySeconds,
    extra: sunny.seconds - shortest.seconds,
    savedShade: shortestShade - sunnyShade,
    shortestShade,
    sunnyShade,
  }
}

const MM = 1000
interface Arc { to: number; mm: number; edge: number }
interface Cost { node: number; cost: number; tie: number }
interface State extends Cost { prev?: State }
interface DistanceTree { dist: Float64Array; next: Array<Arc | undefined> }
interface Network { adj: Arc[][]; trees: Map<number, DistanceTree> }
const cache = new WeakMap<City, Network>()

function graph(city: City): Network {
  let net = cache.get(city)
  if (!net) {
    const adj: Arc[][] = city.nodes.map(() => [])
    city.edges.forEach(([a,b,length], edge) => {
      const mm = Math.round(length * MM)
      adj[a].push({to:b,mm,edge})
      adj[b].push({to:a,mm,edge})
    })
    net = {adj, trees:new Map()}
    cache.set(city,net)
  }
  return net
}

function before(a: Cost, b: Cost) {
  return a.cost < b.cost || (a.cost === b.cost && a.tie < b.tie)
}

class Heap<T extends Cost> {
  items: T[] = []
  add(x:T) {
    const a = this.items
    let i = a.length
    while (i > 0) {
      const parent = (i-1) >> 1
      if (!before(x,a[parent])) break
      a[i] = a[parent]
      i = parent
    }
    a[i] = x
  }
  pop(): T {
    const a = this.items, top = a[0], last = a.pop()!
    let i = 0
    while (i*2 + 1 < a.length) {
      let child = i*2 + 1
      if (child+1 < a.length && before(a[child+1],a[child])) child++
      if (!before(a[child],last)) break
      a[i] = a[child]
      i = child
    }
    if (a.length) a[i] = last
    return top
  }
}

// One shortest-distance tree per destination. Also supplies an exact lower
// bound on remaining length for the constrained search, regardless of time.
function shortestTo(net:Network, end:number): DistanceTree {
  const cached = net.trees.get(end)
  if (cached) return cached
  const dist = new Float64Array(net.adj.length).fill(Infinity)
  const next: DistanceTree['next'] = []
  const heap = new Heap<Cost>()
  heap.add({node:end,cost:0,tie:0})
  dist[end] = 0
  while (heap.items.length) {
    const {node,cost} = heap.pop()
    if (cost !== dist[node]) continue
    for (const arc of net.adj[node]) {
      const newCost = cost + arc.mm
      if (newCost >= dist[arc.to]) continue
      dist[arc.to] = newCost
      next[arc.to] = {...arc,to:node}
      heap.add({node:arc.to,cost:newCost,tie:arc.to})
    }
  }
  net.trees.set(end,{dist,next})
  return {dist,next}
}

function walk(city:City, nodes:number[], length:number, shade:number): Walk {
  const {adj} = graph(city)
  return {
    edgeIds:nodes.slice(1).map((id,i)=>adj[nodes[i]].find(arc=>arc.to===id)!.edge),
    points:nodes.map(i=>city.nodes[i]), meters:length/MM, shaded:shade/MM,
    seconds:Math.round(length / (MM*SPEED)),
    sunnySeconds:Math.round((length - shade) / (MM*SPEED)),
  }
}

/** Minimize shaded millimetres, breaking ties by length. On each vertex keep
 * all nondominated (shade, length) pairs. A prefix that costs more in both
 * dimensions can never improve a suffix. Positive lengths rule out loops. */
export function compare(city:City, from:number, to:number, step:number, budgetMinutes:number): Comparison {
  if (!city.places[from] || !city.places[to] || !city.times[step] ||
      !Number.isFinite(budgetMinutes) || budgetMinutes < 0) throw new RangeError('Invalid walk')
  // Canonical ordering makes swapping endpoints exactly reversible.
  if (from > to) {
    const routes = compare(city,to,from,step,budgetMinutes)
    for (const route of new Set([routes.shortest,routes.sunny])) {
      route.points.reverse()
      route.edgeIds.reverse()
    }
    return routes
  }
  const net = graph(city), start = city.places[from].node, end = city.places[to].node
  const {dist,next} = shortestTo(net,end)
  if (!Number.isFinite(dist[start])) throw new Error('No connected walking path')
  const shadow = city.times[step].shade
  const shaded = (arc:Arc) => Math.round(shadow[arc.edge] * MM)
  const direct = [start]
  let cost = 0
  for (let i=start; i!==end;) {
    const arc = next[i]!
    direct.push(arc.to)
    cost += shaded(arc)
    i = arc.to
  }
  const shortest = walk(city,direct,dist[start],cost)
  const cap = dist[start] + Math.floor(budgetMinutes * 60 * SPEED * MM)
  const labels: (State[] | undefined)[] = []
  const heap = new Heap<State>()
  const first = {node:start,cost:0,tie:0}
  heap.add(first)
  labels[start] = [first]
  while (heap.items.length) {
    const cur = heap.pop()
    if (!labels[cur.node]!.includes(cur)) continue
    if (cur.node === end) {
      const ids: number[] = []
      for (let p:State|undefined=cur; p; p=p.prev) ids.push(p.node)
      return {shortest, sunny:walk(city,ids.reverse(),cur.tie,cur.cost)}
    }
    for (const arc of net.adj[cur.node]) {
      const length = cur.tie + arc.mm
      if (length + dist[arc.to] > cap) continue
      const shade = cur.cost + shaded(arc)
      // A strictly better solution must beat the baseline in shade.
      if (shade >= cost) continue
      const prior = labels[arc.to] ?? []
      if (prior.some(p=>p.cost<=shade && p.tie<=length)) continue
      const state = {node:arc.to,cost:shade,tie:length,prev:cur}
      labels[arc.to] = prior.filter(p=>p.cost<shade || p.tie<length)
      labels[arc.to]!.push(state)
      heap.add(state)
    }
  }
  return {shortest,sunny:shortest}
}

/** Change heights on the same two walks. These scenarios do not establish
 * confidence bounds or account for missing geometry and tree shade. */
export function stressTest(city:City, routes:Comparison, step:number) {
  const sample = city.times[step]
  function gain(variant:Record<number,number>) {
    function seconds(route:Walk) {
      const shaded = route.edgeIds.reduce((sum,i)=>sum+(variant[i] ?? sample.shade[i]),0)
      return Math.round((route.meters - shaded) / SPEED)
    }
    return seconds(routes.sunny) - seconds(routes.shortest)
  }
  return {lower:gain(sample.lower), higher:gain(sample.higher)}
}
