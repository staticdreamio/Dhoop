/// <reference types="vite/client" />
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { City } from './model'
import { App, Brand } from './App'
import './styles.css'
import './map.css'

function Start() {
  const [city, setCity] = useState<City | undefined>(() => {
    const embedded = document.getElementById('city-data')?.textContent?.trim()
    if (!embedded) return
    try { return JSON.parse(embedded) as City } catch { return }
  })
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)

  useEffect(() => {
    if (city) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 30000)
    let current = true
    fetch('./city.json', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Map unavailable')
        const loaded: City = await response.json()
        if (!loaded.times[loaded.defaults.step] || !loaded.places[loaded.defaults.from] ||
            !loaded.places[loaded.defaults.to] || !loaded.edges.length) throw new Error('Map incomplete')
        if (current) setCity(loaded)
      })
      .catch(() => { if (current) setFailed(true) })
      .finally(() => clearTimeout(timer))
    return () => {
      current = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [attempt, city])

  if (city) return <App city={city} />
  return <main className="start">
    <Brand />
    {failed ? <>
      <p role="alert">Couldn’t load the Connaught Place map. Check your connection and try again.</p>
      <button className="action" onClick={() => { setFailed(false); retry(a => a + 1) }}>Try again</button>
    </> : <p role="status">Loading the Connaught Place map…</p>}
  </main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Start /></StrictMode>)
