/** Coordinates use metres east and south of the selected neighbourhood centre. */
export type Point = [number,number]
export type Polygon = Point[][] // exterior followed by zero or more holes
export interface City {
  area: string
  covered: number[]
  buildings: {rings:Polygon,h:number,estimated:boolean,levels:number|null}[]
  roads: {points:Point[],width:number,kind:'major'|'local'|'walk'}[]
  parks: Polygon[]
  trees: Point[]
  labels: {point:Point,name:string}[]
  nodes: Point[]
  edges: [number,number,number][] // node indices and length in metres
  places: {name:string,node:number}[]
  benches: Point[]
  center: [number,number] // latitude, longitude
  date: string // ISO date in India
  replay: {
    start:number
    sun:[number,number,number][]
    changes:number[][][] // edge, sample, minutes from start at which visibility toggles
  }
  times: {
    minute:number
    sun:[number,number,number]
    shade:number[]
    lit:number[]
    lower: Record<number,number>
    higher: Record<number,number>
  }[]
  // minute after midnight IST. sun unit vector towards sun east, south, up.
  // shade in metres per edge. lit per bench (1 sun, 0 shade).
  defaults: {from:number,to:number,step:number}
}
export interface Walk {
  points:Point[]
  edgeIds:number[]
  meters:number
  shaded:number
  seconds:number
  sunnySeconds:number
}
export interface Comparison {
  shortest:Walk
  sunny:Walk
}
export interface MapProps {
  city:City
  step:number
  routes:Comparison
  from:number
  to:number
  active:'shortest'|'sunny'
  onPlace:(index:number)=>void
  showBenches:boolean
  bench:number|null
  onBench:(index:number)=>void
}
