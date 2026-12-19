import {useEffect,useMemo,useState} from 'react'
import type {Weather} from './weather'
import type {City,Comparison} from './model'
import {walkWindows} from './weather'
import {rankHours} from './forecast'
import {calculate} from './calendar'
export type {ForecastHour} from './forecast'

export function useWalkForecast(data:Weather,now:number,city:City,from:number,to:number,
                                budget:number,active:keyof Comparison) {
  const hours=useMemo(()=>walkWindows(data,now),[data,now])
  const date=hours[0]?.date
  const [result,setResult]=useState<{base:City,date:string,plan?:City}>()
  useEffect(()=>{
    if(!date || date===city.date) return
    let open=true
    calculate(city,date).then(
      plan=>{if(open) setResult({base:city,date,plan})},
      ()=>{if(open) setResult({base:city,date})},
    )
    return ()=>{open=false}
  },[date,city])
  const match=result?.base===city && result.date===date
  const plan=date===city.date ? city : match ? result?.plan : undefined
  const pending=!!date && !plan && !match
  const failed=match && !plan
  const ranking=useMemo(()=>rankHours(hours,plan,from,to,budget,active),
    [hours,plan,from,to,budget,active])
  return {...ranking,best:pending ? undefined : ranking.best,pending,failed}
}
