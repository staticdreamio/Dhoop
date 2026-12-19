import { traceDay } from './sun'
import type {City} from './model'

self.onmessage=({data}:{data:{city:City,date:string}})=>{
  self.postMessage(traceDay(data.city,data.date))
}
