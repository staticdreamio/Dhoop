import type {WeatherState} from './weather.ts'

export interface Area {
  id: string
  name: string
  city: string
  asset: string
  center: [number, number]
}

export const areas: Area[] = [
  {id:'delhi',name:'Connaught Place',city:'New Delhi',asset:'city',center:[28.63281,77.219708]},
  {id:'church',name:'Church Street',city:'Bengaluru',asset:'church',center:[12.9748,77.6043]},
  {id:'fort',name:'Fort',city:'Mumbai',asset:'fort',center:[18.93195,72.8318]},
]
export const demoDate = '2026-12-21'

export interface PlannerContext {
  area: Area
  selectArea: (id:string)=>void
  plan: (date:string,hash:string,bench?:number)=>void
  initialBench?:number
  pending: boolean
  offline: boolean
  demo: boolean
  sky: WeatherState
  refresh: ()=>void
  now: number
}

const label = new Intl.DateTimeFormat('en-GB',{day:'numeric', month:'short',year:'numeric',timeZone:'UTC'})
export function displayDate(iso:string) { return label.format(new Date(iso+'T00:00:00Z')) }

export function validDate(iso:string | null):iso is string {
  if (!iso || !/^20\d\d-\d\d-\d\d$/.test(iso)) return false
  const instant = Date.parse(iso+'T00:00:00Z')
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0,10)===iso
}

export function readArea(search:string) {
  const query = new URLSearchParams(search)
  const date = query.get('day')
  return {
    area:areas.find(a=>a.id===query.get('area')) ?? areas[0],
    date:validDate(date) ? date : demoDate,
  }
}

export function areaSearch(area:Area,date:string) {
  const params = new URLSearchParams()
  if (area.id!==areas[0].id) params.set('area',area.id)
  if (date!==demoDate) params.set('day',date)
  return params.size ? '?'+params.toString() : ''
}
