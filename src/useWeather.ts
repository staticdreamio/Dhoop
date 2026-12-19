import { useEffect, useState } from 'react'
import type {Area} from './area'
import {currentWeather,isStale,refreshEvery} from './weather'
import type {Weather,WeatherState} from './weather'

const reports=new Map<string,{data:Weather,loaded:number}>()
const offlineMessage='Offline copy. Open the online map to check the weather. Date planning still works here.'

export function useWeather(area:Area,offline:boolean) {
  const [now,setNow]=useState(()=>Date.now())
  const [attempt,setAttempt]=useState(0)
  const [status,setStatus]=useState<{id:string,loading:boolean,error?:string}>({id:area.id,loading:true})
  useEffect(()=>{
    const tick=()=>setNow(Date.now())
    const interval=setInterval(tick,15000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',tick)}
  },[])
  useEffect(()=>{
    if(offline) return
    let active=true
    let controller:AbortController | undefined
    let lastAttempt=reports.get(area.id)?.loaded??0
    let pending=false
    let recovery:number|undefined
    async function check(force=false, retryOnce=true) {
      if(!active || pending || (!force && Date.now()-lastAttempt<refreshEvery)) {
        if(active && !pending && reports.has(area.id)) {
          setStatus(old=>old.id===area.id ? old : {id:area.id,loading:false})
        }
        return
      }
      clearTimeout(recovery)
      lastAttempt=Date.now()
      pending=true
      const request=new AbortController()
      controller=request
      const timeout=setTimeout(()=>request.abort(),12000)
      setStatus({id:area.id,loading:true})
      try {
        const data=await currentWeather(area,request.signal)
        if(!active) return
        if(data.timestamp >= (reports.get(area.id)?.data.timestamp??0))
          reports.set(area.id,{data,loaded:Date.now()})
        setStatus({id:area.id,loading:false})
      } catch (error) {
        if(!active) return
        setStatus({id:area.id,loading:false,error:'Couldn’t update weather. You can still plan with the building shadows.'})
        // One recovery for transient connection errors, never loop on HTTP refusals.
        if(retryOnce && navigator.onLine && (error instanceof TypeError || request.signal.aborted))
          recovery=window.setTimeout(()=>check(true,false),4000)
      } finally {
        clearTimeout(timeout)
        if(active) setNow(Date.now())
        pending=false
      }
    }
    // Defer the first fetch through Strict Mode's initial setup and cleanup.
    const init=setTimeout(()=>check(),0)
    const retry=()=>{ if(!document.hidden) void check() }
    const reconnect=()=>check(true)
    const timer=setInterval(retry,30000)
    document.addEventListener('visibilitychange',retry)
    window.addEventListener('online',reconnect)
    return ()=>{
      active=false
      controller?.abort()
      clearTimeout(recovery)
      clearTimeout(init)
      clearInterval(timer)
      document.removeEventListener('visibilitychange',retry)
      window.removeEventListener('online',reconnect)
    }
  },[area,attempt,offline])
  const data=reports.get(area.id)?.data
  const error=status.id===area.id ? status.error : undefined
  const sky:WeatherState=offline ? {stale:false,loading:false,error:offlineMessage} : {
    data,stale:!!data && (!!error || isStale(data,now)),
    loading:status.id===area.id ? status.loading : !data,error,
  }
  function refresh(){
    if(offline) return
    const item=reports.get(area.id)
    if(item) item.loaded=0
    setAttempt(i=>i+1)
  }
  return {now,sky,refresh}
}
