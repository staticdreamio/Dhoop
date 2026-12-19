import type {Area} from './area.ts'

export type WeatherHour = {date:string,minute:number,sun:number,cloud:number,rain:number|null}
export interface Weather {
  timestamp:number
  temp:number
  cloud:number
  rain:number
  day:boolean
  code:number
  days:{date:string,sunrise:number,sunset:number}[]
  hours:WeatherHour[]
}
export interface WeatherState { data?:Weather, loading:boolean, stale:boolean, error?:string }
const HOUR = 3600000
export const refreshEvery = HOUR/4
export function isStale(data:Weather, now:number) {
  return now-data.timestamp > 3*refreshEvery || data.timestamp-now > refreshEvery
}

// All three neighbourhoods use IST. Epoch timestamps avoid the viewer's time zone.
export function ist(ms:number) {
  const local = new Date(ms+330*60000)
  return {date:local.toISOString().slice(0,10),minute:local.getUTCHours()*60+local.getUTCMinutes()}
}

export function firstSlot(now:number) {
  const {date,minute}=ist(now)
  if(minute>1020) return {date:ist(now+24*HOUR).date,minute:480}
  return {date,minute:Math.max(480,Math.floor(minute/5)*5)}
}

export function condition(code:number) {
  if(code===0) return 'Clear'
  if(code===1) return 'Mainly clear'
  if(code===2) return 'Partly cloudy'
  if(code===3) return 'Overcast'
  if(code===45 || code===48) return 'Fog'
  if(code>=51 && code<=57) return 'Drizzle'
  if(code>=61 && code<=67) return 'Rain'
  if((code>=71 && code<=77) || code===85 || code===86) return 'Snow'
  if(code>=80 && code<=82) return 'Showers'
  if(code>=95 && code<=99) return 'Thunderstorms'
  return 'Conditions'
}

/** Compare only whole hours that still lie ahead on the planning clock. */
export function walkWindows(weather:Weather,now:number) {
  const {date,minute}=ist(now)
  const tomorrow=ist(now+24*HOUR).date
  const day = weather.hours.filter(h=>h.minute>=480 && h.minute<=960)
  let slots=day.filter(h=>h.date===date && h.minute>=minute)
  if(!slots.length) slots=day.filter(h=>h.date===tomorrow)
  return slots
}

export function weatherURL(area:Area) {
  return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
    latitude:String(area.center[0]),longitude:String(area.center[1]),
    current:'temperature_2m,cloud_cover,precipitation,is_day,weather_code',
    hourly:'direct_normal_irradiance,cloud_cover,precipitation_probability',
    daily:'sunrise,sunset',timezone:'Asia/Kolkata',forecast_days:'2',timeformat:'unixtime',
  })
}

function valid(n:unknown,lo:number,hi:number):n is number {
  return typeof n==='number' && Number.isFinite(n) && n>=lo && n<=hi
}
function epoch(v:unknown):v is number {return valid(v,946684800,4102444800)}
function record(v:unknown): Record<string,unknown> {
  return v && typeof v==='object' ? v as Record<string,unknown> : {}
}
function list(v:unknown):unknown[] {return Array.isArray(v) ? v : []}

export function parseWeather(payload:unknown):Weather {
  const root=record(payload), c=record(root.current), h=record(root.hourly), d=record(root.daily)
  if(!epoch(c.time) || !valid(c.temperature_2m,-90,65) || !valid(c.cloud_cover,0,100)
    || !valid(c.precipitation,0,1000) || !valid(c.weather_code,0,99)
    || (c.is_day!==0 && c.is_day!==1)) throw new Error('Missing current conditions')
  const days: Weather['days']=[]
  list(d.sunrise).forEach((rise,i)=>{
    const set=list(d.sunset)[i]
    if(!epoch(rise) || !epoch(set) || set<=rise) return
    const start=ist(rise*1000),end=ist(set*1000)
    if(start.date===end.date) days.push({date:start.date,sunrise:start.minute,sunset:end.minute})
  })
  // Open-Meteo timestamps averaged/accumulated data at the END of the hour.
  // Cloud cover is a point reading at its start. Direct normal irradiance is W/m².
  const hours:WeatherHour[]=[]
  const times=list(h.time)
  times.forEach((v,i)=>{
    if(!epoch(v) || times[i+1]!==v+3600) return
    const rain=list(h.precipitation_probability)[i+1], sun=list(h.direct_normal_irradiance)[i+1]
    const cloud=list(h.cloud_cover)[i]
    if(!valid(sun,0,1600) || !valid(cloud,0,100)) return
    const slot=ist(v*1000)
    if(slot.minute%5!==0) return
    hours.push({...slot,sun:Math.round(sun),cloud,rain:valid(rain,0,100) ? rain:null})
  })
  return {timestamp:c.time*1000,temp:c.temperature_2m,cloud:c.cloud_cover,
          rain:c.precipitation,day:c.is_day===1,code:c.weather_code,days,hours}
}

export async function currentWeather(area:Area,signal:AbortSignal) {
  const response=await fetch(weatherURL(area),{signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'})
  if(!response.ok) throw new Error('Weather unavailable')
  return parseWeather(await response.json())
}
