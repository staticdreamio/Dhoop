/// <reference types="vite/client" />
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { City } from './model'
import { areas, areaSearch, demoDate, readArea, validDate } from './area'
import type { Area, PlannerContext } from './area'
import { readLink, walkHash } from './link'
import { useWeather } from './useWeather'
import { calculate } from './calendar'
import { App, Brand } from './App'
import './styles.css'
import './map.css'

const embedded=document.getElementById('city-data')?.textContent?.trim()
const offline=!!embedded || location.protocol==='file:'
const savedMaps=new Map<string,City>()

async function loadMap(area:Area, signal:AbortSignal) {
  if(embedded && !savedMaps.size) {
    const cityData=JSON.parse(embedded)
    for(const item of areas) savedMaps.set(item.id,{...cityData[item.id],area:item.id})
  }
  let city=savedMaps.get(area.id)
  if(!city) {
    const response=await fetch('./'+area.asset+'.json',{signal})
    if(!response.ok) throw new Error('Map unavailable')
    const raw:City=await response.json()
    city={...raw,area:area.id}
  }
  if(!city.times[city.defaults.step] || !city.places[city.defaults.from] ||
    !city.places[city.defaults.to] || !city.edges.length ||
    !city.center.every((value,i)=>value===area.center[i])) throw new Error('Map incomplete')
  savedMaps.set(area.id,city)
  return city
}

type RequestPlan = {area:Area,date:string,hash?:string,step?:number,bench?:number}
type Loaded = {city:City,area:Area,request:RequestPlan}

function Start() {
  const [request,plan]=useState<RequestPlan>(()=>({...readArea(location.search),hash:location.hash}))
  const [shown,show]=useState<Loaded>()
  const [failed,fail]=useState(false)
  const [version,increment]=useState(0)
  const area=shown?.area ?? request.area
  const current=useWeather(area,offline)

  useEffect(()=>{
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),45000)
    let active=true
    async function update() {
      const base=await loadMap(request.area,controller.signal)
      if(!active) return
      const city=await calculate(base,request.date)
      if(!active) return
      const hash=request.hash ?? (request.step===undefined ? '' :
        walkHash({...city.defaults,step:request.step,budget:2,active:'sunny'}))
      const url=location.pathname+areaSearch(request.area,city.date)+hash
      try {
        history.replaceState(null,'',url)
      } catch {
        // A local file may require a reload when its query string changes.
        if(location.search!==areaSearch(request.area,city.date)) {
          location.replace(url)
          return
        }
        location.hash=hash
      }
      document.title='Dhoop · '+request.area.name+' · '+request.area.city
      show({city,area:request.area,request})
      increment(i=>i+1)
    }
    update().catch(()=>{if(active) fail(true)}).finally(()=>clearTimeout(timeout))
    return ()=>{active=false;clearTimeout(timeout);controller.abort()}
  },[request])

  if(shown && !failed) {
    const context:PlannerContext={
      ...current,area,offline,pending:shown.request!==request,demo:shown.city.date===demoDate,
      initialBench:shown.request.bench,
      selectArea(id) {
        const next=areas.find(a=>a.id===id)
        if(!next || next===area) return
        const step=shown.city.date===demoDate ? undefined : readLink(shown.city)?.step
        plan({area:next,date:shown.city.date,step})
      },
      plan(date,hash,bench) { if(validDate(date)) plan({area,date,hash,bench}) },
    }
    return <App key={version} city={shown.city} context={context} />
  }
  return <main className="start">
    <Brand />
    {failed ? <>
      <p role="alert">Couldn’t prepare {request.area.name} for this date.</p>
      <button className="action" onClick={()=>{fail(false);plan({...request})}}>Try again</button>
      <button onClick={()=>{fail(false);plan({area,date:demoDate})}}>Open winter demo</button>
    </> : <p role="status">{request.date===demoDate ? 'Loading the map' : 'Calculating shadows'} for {request.area.name}…</p>}
  </main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Start /></StrictMode>)
