import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowDownUp, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp,
  Footprints, Link2, MapPin, Pause, Play, Sun, X,
} from 'lucide-react'
import type { City, Comparison, Walk } from './model'
import { compare, stressTest } from './route'
import { readLink, walkHash, writeLink } from './link'
import { MapView } from './MapView'
import symbol from '../sun.svg?url'

type Mode = 'walk' | 'benches'
type Choice = keyof Comparison

export function Brand() {
  return <h1 className="brand"><img src={symbol} alt="" />dhoop</h1>
}

export function BenchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9">
    <rect x="3.5" y="5" width="17" height="5" rx="1.2" />
    <path d="M6 10v4m12-4v4m-16 0h20v2H2zM6 16l-1 4m13-4 1 4" />
  </svg>
}

function time(minute: number) {
  return [Math.floor(minute / 60), minute % 60].map(v => String(v).padStart(2, '0')).join(':')
}

function duration(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return [mins ? mins + 'm' : '', secs || !mins ? secs + 's' : ''].filter(Boolean).join(' ')
}

function Endpoints({ city, from, to, change }: {
  city: City, from: number, to: number, change: (from: number, to: number) => void
}) {
  return <section className="endpoints" aria-label="Walk endpoints">
    {['Start', 'Destination'].map((label, i) => <label key={label}>
      {i ? <MapPin size={20} strokeWidth={2.6} aria-hidden="true" /> : <span className="origin" />}
      <span className="sr-only">{label}</span>
      <select value={i ? to : from} onChange={e => {
        const stop = Number(e.target.value)
        if (stop === (i ? from : to)) change(to, from)
        else if (i) change(from, stop)
        else change(stop, to)
      }}>
        {city.places.map((place, id) => <option key={id} value={id}>{place.name}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>)}
    <button className="swap" title="Swap start and destination" aria-label="Swap start and destination"
      onClick={() => change(to, from)}><ArrowDownUp size={17} /></button>
  </section>
}

function Gain({ routes, budget, active }: { routes: Comparison, budget: number, active: Choice }) {
  const gain = Math.round(routes.sunny.sunnySeconds) - Math.round(routes.shortest.sunnySeconds)
  const extra = Math.round(routes.sunny.seconds) - Math.round(routes.shortest.seconds)
  let title = duration(gain) + ' more sun'
  let detail = extra ? 'for ' + duration(extra) + ' of extra walking' : 'with no extra walking time'
  if (!budget) {
    title = 'Shortest walk'
    detail = 'Raise the limit to look for more sun.'
  } else if (!gain) {
    title = 'Same sunlight'
    detail = 'Both walks get ' + duration(routes.shortest.sunnySeconds) + ' in sun.'
  } else if (active === 'shortest') {
    title = extra ? duration(extra) + ' faster' : 'Same walk time'
    detail = duration(gain) + ' less sun than Sunniest'
  }
  return <div className="gain">
    <div className="sunburst" aria-hidden="true" />
    <strong>{title}</strong>
    <span>{detail}</span>
  </div>
}

function RouteOption({ type, walk, active, onClick }: {
  type: Choice, walk: Walk, active: boolean, onClick: () => void
}) {
  const isSunny = type === 'sunny'
  return <button className={'option ' + type} onClick={onClick} aria-pressed={active}>
    <span className="route-line" />
    <span className="details">
      <b>{isSunny ? 'Sunniest' : 'Shortest'}</b>
      <strong>{duration(Math.round(walk.seconds))}</strong>
      <span><Sun size={15} aria-hidden="true" />{duration(Math.round(walk.sunnySeconds))} in sun</span>
      <span>{Math.round(walk.meters)} m</span>
    </span>
  </button>
}

type BenchProps = { city: City, step: number, bench: number }

function BenchReading({ city: { times }, step, bench }: BenchProps) {
  const { lit, minute } = times[step]
  const sunny = lit[bench]
  const change = times.find((t, i) => i > step && t.lit[bench] !== sunny)
  const end = change?.minute ?? times[times.length - 1].minute
  const hours = Math.floor((end - minute) / 60), mins = (end - minute) % 60
  const remaining = [hours ? hours + 'h' : '', mins ? mins + ' min' : ''].filter(Boolean).join(' ')
  return <div className={'gain' + (sunny ? '' : ' shaded')}>
    <div className="sunburst" aria-hidden="true" />
    <strong><b className="mobile">Bench {bench + 1} · </b>{sunny ? 'In sunlight' : 'In shade'}</strong>
    <span>{minute === end ? 'Last reading of the day' :
      (change ? 'For ' : 'At least ') + remaining + ', until ' + time(end) + ' IST'}</span>
  </div>
}

function BenchStrip({ city: { times }, step, bench, jump }: BenchProps & { jump?: (step: number) => void }) {
  return <div className="bar">
    {times.map((t, i) => <span className={t.lit[bench] ? 'light' : 'dark'} key={i} />)}
    <i style={{ left: (100 * (step + .5) / times.length) + '%' }} />
    {jump && <input type="range" min={0} max={times.length - 1} value={step} onChange={e => jump(+e.target.value)}
      aria-label="Bench time" aria-valuetext={time(times[step].minute) + ' IST'} />}
  </div>
}

function BenchData({ city, step, bench, choose, jump }: BenchProps & {
  choose: (id: number) => void, jump: (step: number) => void
}) {
  const { benches, times } = city
  const { lit, minute } = times[step]
  const count = lit.filter(Boolean).length
  const nextSun = lit.findIndex((_, i) => lit[(bench + i + 1) % lit.length])
  return <section className="bench-panel" aria-label="Explore benches">
    <div className="bench-nav">
      <button onClick={() => choose((bench + benches.length - 1) % benches.length)} aria-label="Previous bench"><ChevronLeft /></button>
      <label>
        <select aria-label="Choose a bench" value={bench} onChange={e => choose(Number(e.target.value))}>
          {benches.map((_, i) => <option key={i} value={i}>Bench {i + 1} · {lit[i] ? 'Sun' : 'Shade'}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <button onClick={() => choose((bench + 1) % benches.length)} aria-label="Next bench"><ChevronRight /></button>
    </div>
    <BenchReading city={city} step={step} bench={bench} />
    <div className="bench-graph">
      <div><b>Bench {bench + 1}</b><span className="lit-dot">Sun</span><span className="dark-dot">Shade</span></div>
      <BenchStrip city={city} step={step} bench={bench} jump={jump} />
      <div className="hours"><span>08:00</span><span>11:00</span><span>14:00</span><span>17:00</span></div>
    </div>
    <p><b>{count} of {benches.length} benches</b> are in direct sun at {time(minute)}. Pick a dot on the map or browse by number.</p>
    <button className="action" disabled={!count || (count === 1 && !!lit[bench])}
      onClick={() => choose((bench + nextSun + 1) % benches.length)}>
      Next sunny bench <ArrowRight size={18} />
    </button>
  </section>
}

function Clock({ city, step, playing, toggle, jump }: {
  city: City, step: number, playing: boolean, toggle: () => void, jump: (step: number) => void
}) {
  const value = time(city.times[step].minute)
  const fraction = step / (city.times.length - 1)
  return <section className="clock surface" aria-label="Winter sun simulation">
    <button className="play" onClick={toggle} title={playing ? 'Pause' : 'Play the day'} aria-label={playing ? 'Pause' : 'Play the day'}>
      {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
    </button>
    <div className="clock-time">
      <div>{value} <span>IST</span></div>
      <time dateTime={city.date}>21 Dec 2026</time>
    </div>
    <div className="sky" style={{ '--fraction': fraction } as CSSProperties}>
      <div className="sun-track">
        {Array.from({ length: 37 }, (_, i) => <i key={i} />)}
        <span className="thumb"><Sun size={19} strokeWidth={2.2} /></span>
      </div>
      <div className="hours"><span>08:00</span><span>11:00</span><span>14:00</span><span>17:00</span></div>
      <input type="range" aria-label="Time of day" min={0} max={city.times.length - 1} value={step}
        aria-valuetext={value + ' IST'} onChange={e => jump(+e.target.value)} />
    </div>
  </section>
}

function Model({ city, step, routes, close }: {
  city: City, step: number, routes: Comparison, close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const { lower, higher } = stressTest(city, routes, step)
  const difference = (seconds: number) => (seconds > 0 ? '+' : seconds < 0 ? '−' : '') + duration(Math.abs(seconds))
  return <dialog ref={ref} aria-labelledby="model-title" onClose={close} onClick={e => {
    if (e.target === ref.current) ref.current.close()
  }}>
    <article>
      <button className="info" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
      <h2 id="model-title">How Dhoop works</h2>
      <p>Pick two stops in Connaught Place, New Delhi. Tap a map stop to set your destination. Play the day or drag the sun to see the shadows move.</p>
      <h3>Walks</h3>
      <p>At 1.25 m/s, the sunniest walk spends the least time in building shade within your detour limit. Ties go to the shorter path. A zero limit shows only the shortest walk.</p>
      <h3>How much do estimates matter?</h3>
      <p>One building has a mapped height. We estimate heights for 116 from mapped floor counts and assume floor counts for 368 others. Here’s the difference in sunlight between your two paths at {time(city.times[step].minute)} if we change the estimated heights.</p>
      <div className="scenarios">
        <span>20% shorter<b>{difference(lower)}</b></span>
        <span>Default<b>{difference(routes.sunny.sunnySeconds - routes.shortest.sunnySeconds)}</b></span>
        <span>20% taller<b>{difference(higher)}</b></span>
      </div>
      <h3>Winter light</h3>
      <p>Using Amazon Corretto 21, we computed the sun’s direction, building shadows, shaded paths and sunlit benches every five minutes for 21 December 2026. We use the shadows at departure for the whole walk and count 255 covered segments as shaded all day.</p>
      <p>The model assumes clear skies. It leaves out tree shade, awnings, haze and changes in elevation. Tree symbols are illustrative.</p>
      <h3>Map coverage</h3>
      <p>Only mapped paths and benches are included. Bench numbers are local to Dhoop. Paths, crossings and access can differ on the ground. Check conditions before you walk.</p>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Map data © OpenStreetMap contributors · ODbL</a>
    </article>
  </dialog>
}

function Share({ hash, pause }: { hash: string, pause: () => void }) {
  const [copied, setCopied] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const embedded = document.getElementById('city-data')?.textContent?.trim()
  const url = (embedded || window.location.protocol === 'file:'
    ? 'https://parth171106.github.io/Dhoop/'
    : window.location.origin + window.location.pathname) + hash
  useEffect(() => { setCopied(false); setShowLink(false) }, [hash])
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(id)
  }, [copied])
  async function copy() {
    pause()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setShowLink(true)
    }
  }
  return showLink
    ? <input className="walk-url" readOnly autoFocus onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()}
        aria-label="Copy this walk link" value={url} />
    : <button onClick={copy} className="share" aria-live="polite"><Link2 size={17} />{copied ? 'Link copied' : 'Copy walk link'}</button>
}

export function App({ city }: { city: City }) {
  const initial = useMemo(() => readLink(city), [city])
  const [step, setStep] = useState(initial?.step ?? city.defaults.step)
  const [playing, setPlaying] = useState(false)
  const [[from, to], setPair] = useState([initial?.from ?? city.defaults.from, initial?.to ?? city.defaults.to])
  const [budget, setBudget] = useState(initial?.budget ?? 2)
  const [active, setActive] = useState<Choice>(initial?.active ?? 'sunny')
  const [mode, setMode] = useState<Mode>('walk')
  const [bench, setBench] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [info, setInfo] = useState(false)
  const routes = useMemo(() => compare(city, from, to, step, budget), [city, from, to, step, budget])
  const benches = mode === 'benches'

  useEffect(() => {
    if (!playing) writeLink({ from, to, step, budget, active })
  }, [from, to, step, budget, active, playing])

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setStep(t => (t + 1) % city.times.length), 280)
    return () => window.clearInterval(id)
  }, [playing, city])

  function change(start: number, end: number) {
    setPair([start, end])
    setActive(budget ? 'sunny' : 'shortest')
  }
  function jump(i: number) {
    setPlaying(false)
    setStep(i)
  }
  function switchMode(next: Mode) {
    if (next === mode) {
      setExpanded(!expanded)
      return
    }
    if (next === 'benches') setBench(Math.max(0, city.times[step].lit.indexOf(1)))
    setMode(next)
    setExpanded(false)
  }
  function select(choice: Choice) {
    setActive(choice)
    setExpanded(false)
  }

  return <main className={'shell' + (expanded ? ' expanded' : '')}>
    <header className="masthead surface">
      <Brand />
      <div className="location"><b>Connaught Place</b><span>New Delhi</span></div>
      <button className="info" title="How Dhoop works" aria-label="How Dhoop works"
        onClick={() => { setPlaying(false); setInfo(true) }}><CircleHelp size={22} /></button>
    </header>
    <aside aria-label="Plan your visit" className="planner surface">
      <div className="modes">
        <button aria-pressed={!benches} onClick={() => switchMode('walk')}><Footprints size={18} />Walk</button>
        {!!city.benches.length && <button aria-pressed={benches} onClick={() => switchMode('benches')}><BenchIcon />Benches</button>}
        <button className="mobile toggle" aria-expanded={expanded} aria-controls="planner-body"
          aria-label={expanded ? 'Collapse planner' : 'Expand planner'} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      <button className="mobile summary" onClick={() => setExpanded(true)} aria-expanded={expanded} aria-controls="planner-body">
        {benches ? <>
          <BenchReading city={city} step={step} bench={bench} />
          <BenchStrip city={city} step={step} bench={bench} />
          <span>{city.times[step].lit.filter(Boolean).length} of {city.benches.length} in sun <b>Explore benches <ChevronUp size={15} /></b></span>
        </> : <>
          <div>{city.places[from].name} → {city.places[to].name}</div>
          <Gain routes={routes} budget={budget} active={active} />
          <span>{active === 'sunny' ? 'Sunniest' : 'Shortest'} · {duration(Math.round(routes[active].seconds))} walk <b>Compare <ChevronUp size={15} /></b></span>
        </>}
      </button>
      <div className="planner-body" id="planner-body">
        {benches ? <BenchData city={city} step={step} bench={bench} choose={setBench} jump={jump} /> : <>
          <Endpoints city={city} from={from} to={to} change={change} />
          <fieldset className="budget">
            <legend>Detour limit</legend>
            <div>
              {[0, 1, 2, 3, 5].map(n =>
                <button key={n} aria-pressed={budget === n} onClick={() => {
                  setBudget(n)
                  setActive(n ? 'sunny' : 'shortest')
                }}>{n} min</button>)}
            </div>
          </fieldset>
          <section className="results" aria-label="Compare walks" aria-live={playing ? 'off' : 'polite'}>
            <Gain routes={routes} budget={budget} active={active} />
            {!!budget && <RouteOption type="sunny" active={active === 'sunny'} walk={routes.sunny} onClick={() => select('sunny')} />}
            <RouteOption type="shortest" active={active === 'shortest'} walk={routes.shortest} onClick={() => select('shortest')} />
          </section>
          <Share hash={walkHash({ from, to, step, budget, active })} pause={() => setPlaying(false)} />
        </>}
      </div>
    </aside>
    <Clock city={city} step={step} jump={jump} playing={playing} toggle={() => setPlaying(p => !p)} />
    <MapView city={city} step={step} routes={routes} from={from} to={to} active={active}
      onPlace={id => id !== from && change(from, id)}
      showBenches={benches} bench={bench} onBench={setBench} />
    <footer>
      <button onClick={() => { setPlaying(false); setInfo(true) }}>Clear sky · Estimated heights</button>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </footer>
    {info && <Model city={city} step={step} routes={routes} close={() => setInfo(false)} />}
  </main>
}
