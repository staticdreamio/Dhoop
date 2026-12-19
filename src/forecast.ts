import type { City,Comparison } from './model.ts'
import type { WeatherHour } from './weather.ts'
import {compare} from './route.ts'
import {journey} from './journey.ts'

export interface ForecastHour extends WeatherHour {
  sunnySeconds?:number
  energy?:number // direct normal Wh/m² proxy, never a personal exposure estimate
}

export function rankHours(hours:WeatherHour[],city:City|undefined,from:number,to:number,
                          budget:number,active:keyof Comparison) {
  const slots:ForecastHour[]=hours.map(hour=>{
    if(!city) return hour
    const step=city.times.findIndex(t=>t.minute===hour.minute)
    if(step<0 || city.date!==hour.date) throw new RangeError('Wrong date or time for weather')
    const walk=compare(city,from,to,step,budget)[active]
    // Recompute the active alternative at each start time. The entire walk
    // fits inside the hour. Treat the mean beam strength as constant within it.
    const {sunnySeconds}=journey(city,walk,step)
    return {...hour,sunnySeconds,energy:hour.sun*sunnySeconds/3600}
  })
  const score=(h:ForecastHour)=>h.energy??h.sun
  const best=slots.filter(h=>score(h)>0).sort((a,b)=>
    score(b)-score(a) || (a.rain??101)-(b.rain??101) || a.cloud-b.cloud || a.minute-b.minute)[0]
  return {slots,best:best as ForecastHour|undefined}
}
