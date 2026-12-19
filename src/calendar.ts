import type {City} from './model'
import SunWorker from './sun.worker.ts?worker&inline'
import {validDate} from './area'

// The weather dialog and main map can request the same date a split second
// apart. Share the in-flight calculation, keeping only six recent days.
const days = new Map<string,Promise<City>>()
export function calculate(base:City,date:string):Promise<City> {
  if(!validDate(date)) return Promise.reject(new RangeError('Invalid date'))
  if(date===base.date) return Promise.resolve(base)
  const key=base.area+date
  const cached=days.get(key)
  if(cached) return cached
  const job=new Promise<City>((resolve,reject)=>{
    const worker=new SunWorker()
    const stop=()=>{clearTimeout(timeout); worker.terminate()}
    const fail=()=>{stop(); reject(new Error('Shadow calculation failed'))}
    const timeout=setTimeout(fail,45000)
    worker.onmessage=({data})=>{stop();resolve({...base,...data})}
    worker.onerror=fail
    worker.onmessageerror=fail
    worker.postMessage({city:base,date})
  })
  if(days.size>=6) days.delete(days.keys().next().value!)
  days.set(key,job)
  job.catch(()=>{if(days.get(key)===job) days.delete(key)})
  return job
}
