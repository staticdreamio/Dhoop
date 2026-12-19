import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowDownUp, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp,
  Footprints, Info, Link2, LoaderCircle, MapPin, Pause, Play, Sun, X,
} from 'lucide-react'
import type { City, Comparison, Walk } from './model'
import { compare, explain, stressTest } from './route'
import { duration, time } from './format'
import { readLink, walkHash, writeLink } from './link'
import { MapView } from './MapView'
import { Replay } from './Replay'
import symbol from '../sun.svg?url'
import './styles.css'
import './map.css'
import './replay.css'
import { demoDate, displayDate } from './area'
import type { PlannerContext } from './area'
import { AreaPicker, SkyButton, WeatherDialog } from './Sky'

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

function Gain({ routes, budget, active, open }: { routes: Comparison, budget: number, active: Choice, open?: () => void }) {
  const { gain, extra } = explain(routes)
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
    {open && <small>At departure</small>}
    <strong>{title}</strong>
    <span>{detail}</span>
    {open && <button className="explain" aria-label="How is the sunlight difference calculated?"
      title="How is the sunlight difference calculated?" onClick={open}><Info size={18} /></button>}
  </div>
}

function RouteOption({ type, walk, shade, active, onClick }: {
  type: Choice, walk: Walk, shade: number, active: boolean, onClick: () => void
}) {
  const isSunny = type === 'sunny'
  return <button className={'option ' + type} onClick={onClick} aria-pressed={active}>
    <span className="route-line" />
    <span className="details">
      <b>{isSunny ? 'Sunniest' : 'Shortest'} <small>{Math.round(walk.meters)} m</small></b>
      <strong>{duration(walk.seconds)}</strong>
      <span><Sun size={15} aria-hidden="true" />{duration(walk.sunnySeconds)} sun</span>
      <span><i className="shade-glyph" />{duration(shade)} shade</span>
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
    {benches.length > 1 && <div className="bench-nav">
      <button onClick={() => choose((bench + benches.length - 1) % benches.length)} aria-label="Previous bench"><ChevronLeft /></button>
      <label>
        <select aria-label="Choose a bench" value={bench} onChange={e => choose(Number(e.target.value))}>
          {benches.map((_, i) => <option key={i} value={i}>Bench {i + 1} · {lit[i] ? 'Sun' : 'Shade'}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <button onClick={() => choose((bench + 1) % benches.length)} aria-label="Next bench"><ChevronRight /></button>
    </div>}
    <BenchReading city={city} step={step} bench={bench} />
    <div className="bench-graph">
      <div><b>Bench {bench + 1}</b><span className="lit-dot">Sun</span><span className="dark-dot">Shade</span></div>
      <BenchStrip city={city} step={step} bench={bench} jump={jump} />
      <div className="hours"><span>08:00</span><span>11:00</span><span>14:00</span><span>17:00</span></div>
    </div>
    {benches.length === 1 ? <p>This neighbourhood has one mapped bench. Move the clock to check when it catches the sun.</p> : <>
    <p><b>{count} of {benches.length} benches</b> are in direct sun at {time(minute)}. Pick a dot on the map or browse by number.</p>
    <button className="action" disabled={!count || (count === 1 && !!lit[bench])}
      onClick={() => choose((bench + nextSun + 1) % benches.length)}>
      Next sunny bench <ArrowRight size={18} />
    </button>
    </>}
  </section>
}

function Clock({ city, step, playing, toggle, jump, open }: {
  city: City, step: number, playing: boolean, toggle: () => void, jump: (step: number) => void, open: () => void
}) {
  const value = time(city.times[step].minute)
  const fraction = step / (city.times.length - 1)
  return <section className="clock surface" aria-label="Sunlight simulation">
    <button className="play" onClick={toggle} title={playing ? 'Pause' : 'Play the day'} aria-label={playing ? 'Pause' : 'Play the day'}>
      {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
    </button>
    <div className="clock-time">
      <div>{value} <span>IST</span></div>
      <button className="date-button" aria-haspopup="dialog" title="Change map date" onClick={open}>
        <time dateTime={city.date}>{displayDate(city.date)}</time><ChevronDown />
      </button>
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
  const measured = city.buildings.filter(b => !b.estimated).length
  const levels = city.buildings.filter(b => b.estimated && b.levels != null).length
  const assumed = city.buildings.length - levels - measured
  const difference = (seconds: number) => (seconds > 0 ? '+' : seconds < 0 ? '−' : '') + duration(Math.abs(seconds))
  return <dialog ref={ref} aria-labelledby="model-title" onClose={close} onClick={e => {
    if (e.target === ref.current) ref.current.close()
  }}>
    <article>
      <button className="info" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
      <h2 id="model-title">How Dhoop works</h2>
      <Breakdown routes={routes} minute={city.times[step].minute} />
      <h3>Two ways to measure sun</h3>
      <p>The planner uses shadows at departure for the whole walk. At 1.25 m/s, Sunniest spends the least time in building shade within your detour limit. Ties go to the shorter path. The detour is a maximum, so the walk can use less.</p>
      <p>Replay follows the same paths as shadows move. Each sample up to 1.25 m apart uses the nearest minute as you pass it. Replay totals can differ from the planner. Each later departure gets its own route and replay total.</p>
      <h3>How much do estimates matter?</h3>
      <p>Of {city.buildings.length} buildings, {measured} {measured === 1 ? 'has a mapped height' : 'have mapped heights'}. We estimate heights for {levels} from mapped floor counts and assume floor counts for {assumed} others. Here’s the difference in sunlight between your paths at {time(city.times[step].minute)} when we change estimated heights.</p>
      <div className="scenarios">
        <span>20% shorter<b>{difference(lower)}</b></span>
        <span>Default<b>{difference(routes.sunny.sunnySeconds - routes.shortest.sunnySeconds)}</b></span>
        <span>20% taller<b>{difference(higher)}</b></span>
      </div>
      <h3>Daylight on {displayDate(city.date)}</h3>
      <p>{city.date === demoDate ? 'The winter demo uses our Java engine on Amazon Corretto 21.' :
        'Your browser recalculates shadows for this date using the geometry of our Java engine.'} We trace sunlight every minute from {time(city.replay.start)} to {time(city.replay.start + city.replay.sun.length - 1)} IST. Departures and benches use five-minute steps. {city.covered.length > 0 && 'Covered segments stay shaded all day (' + city.covered.length + ' on this map).'}</p>
      <p>The map assumes clear skies. Open-Meteo provides area weather and hourly forecasts separately. Clouds, tree shade, awnings, haze and elevation changes can affect actual sunlight. Tree symbols are illustrative.</p>
      <h3>Map coverage</h3>
      <p>This area includes {city.places.length} landmarks, {city.edges.length} walking links and {city.benches.length} mapped {city.benches.length === 1 ? 'bench' : 'benches'}. Bench numbers are local to Dhoop. Paths, crossings and access can differ on the ground. Check conditions before you walk.</p>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Map data © OpenStreetMap contributors · ODbL</a>
    </article>
  </dialog>
}

function Breakdown({ routes, minute }: { routes: Comparison, minute: number }) {
  const { gain, savedShade, extra, shortestShade, sunnyShade } = explain(routes)
  return <>
    <h3>Planner totals at {time(minute)} IST</h3>
    <div className="arithmetic">
      {([routes.sunny, routes.shortest]).map((walk, i) =>
        <div key={i}><b>{i ? 'Shortest' : 'Sunniest'}</b>
          <span>{duration(walk.sunnySeconds)} sun + {duration(i ? shortestShade : sunnyShade)} shade = {duration(walk.seconds)}</span>
        </div>)}
      <strong>{!gain ? 'Both walks have the same sunlight to the nearest second.'
        : savedShade < 0 ? duration(routes.sunny.sunnySeconds) + ' − ' + duration(routes.shortest.sunnySeconds) + ' = ' + duration(gain) + ' more sun'
        : duration(savedShade) + ' less shade + ' + duration(extra) + ' extra walking = ' + duration(gain) + ' more sun'}</strong>
    </div>
    <p>We round the walk and sunlight to the nearest second. Shade is the remaining time.</p>
  </>
}

function Share({ hash, pause, replay = false }: { hash: string, pause?: () => void, replay?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const embedded = useMemo(() => !!document.getElementById('city-data')?.textContent?.trim(), [])
  const url = (embedded || window.location.protocol === 'file:'
    ? 'https://parth171106.github.io/Dhoop/'
    : window.location.origin + window.location.pathname) + window.location.search + hash
  useEffect(() => { setCopied(false); setShowLink(false) }, [hash])
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(id)
  }, [copied])
  async function copy() {
    pause?.()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setShowLink(true)
    }
  }
  const label = replay ? 'Copy replay link' : 'Copy walk link'
  return <div className="share-wrap">
    <button onClick={copy} className="share" title={label} aria-label={label}>
      {copied ? <Check size={19} /> : <Link2 size={19} />}
    </button>
    <span role="status">{copied && 'Link copied'}</span>
    {showLink && <input className="walk-url" readOnly autoFocus onFocus={e => e.target.select()}
      onClick={e => e.currentTarget.select()} onBlur={() => setShowLink(false)}
      aria-label={label} value={url} />}
  </div>
}

export function App({ city, context }: { city: City, context: PlannerContext }) {
  const initial = useMemo(() => readLink(city), [city])
  const [step, setStep] = useState(initial?.step ?? city.defaults.step)
  const [playing, setPlaying] = useState(false)
  const [[from, to], setPair] = useState([initial?.from ?? city.defaults.from, initial?.to ?? city.defaults.to])
  const [budget, setBudget] = useState(initial?.budget ?? 2)
  const [active, setActive] = useState<Choice>(initial?.active ?? 'sunny')
  const initialBench = context.initialBench != null && city.benches[context.initialBench] ? context.initialBench : undefined
  const [mode, setMode] = useState<Mode>(initialBench == null ? 'walk' : 'benches')
  const [bench, setBench] = useState(initialBench ?? 0)
  const [expanded, setExpanded] = useState(false)
  const [info, setInfo] = useState(false)
  const [weather, setWeather] = useState(false)
  const [replay, setReplay] = useState(!!initial?.replay)
  const [autoPlay, setAutoPlay] = useState(false)
  const routes = useMemo(() => compare(city, from, to, step, budget), [city, from, to, step, budget])
  const { shortestShade, sunnyShade } = explain(routes)
  const benches = mode === 'benches'
  const single = !budget || routes.sunny.edgeIds.join(',') === routes.shortest.edgeIds.join(',')
  const hash = walkHash({ from, to, step, budget, active, replay: replay || undefined })
  function showMath() {
    setPlaying(false)
    setInfo(true)
  }
  function showWeather() {
    setPlaying(false)
    setWeather(true)
  }
  function plan(date: string, minute: number) {
    setWeather(false)
    const next = (minute - city.times[0].minute) / 5
    context.plan(date, walkHash({ from, to, step: next, budget, active }), benches ? bench : undefined)
  }
  const replayButton = <button className="start-replay" onClick={() => {
    setPlaying(false)
    setExpanded(false)
    setAutoPlay(true)
    setReplay(true)
  }}><Play size={16} fill="currentColor" />{single ? 'Replay walk' : 'Replay both walks'}</button>

  useEffect(() => {
    if (!playing) writeLink({ from, to, step, budget, active, replay: replay || undefined })
  }, [from, to, step, budget, active, playing, replay])

  useEffect(() => {
    function openSharedWalk() {
      // replaceState does not emit hashchange. Ignore the same value from its file fallback.
      if (window.location.hash === hash) return
      const link = readLink(city)
      if (!link) return
      setPlaying(false)
      setAutoPlay(false)
      setInfo(false)
      setWeather(false)
      setExpanded(false)
      setMode('walk')
      setPair([link.from, link.to])
      setStep(link.step)
      setActive(link.active)
      setBudget(link.budget)
      setReplay(!!link.replay)
    }
    window.addEventListener('hashchange', openSharedWalk)
    return () => window.removeEventListener('hashchange', openSharedWalk)
  }, [city, hash])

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

  return <main className={'shell' + (expanded ? ' expanded' : '') + (replay ? ' replaying' : benches ? '' : ' walking')}>
    <header className="masthead surface">
      <Brand />
      <AreaPicker context={context} pause={() => setPlaying(false)} />
      <SkyButton context={context} open={showWeather} />
      <button className="info" title="How Dhoop works" aria-label="How Dhoop works"
        onClick={() => { setPlaying(false); setInfo(true) }}><CircleHelp size={22} /></button>
    </header>
    {replay ? <Replay key={hash} city={city} routes={routes} step={step} single={single} autoPlay={autoPlay}
      from={from} to={to} budget={budget} info={info || weather || context.pending} close={() => setReplay(false)}
      choose={t => { setAutoPlay(true); setStep(t) }}
      share={<Share replay hash={hash} />} />
      : <>
    <aside aria-label="Plan your visit" className="planner surface">
      <div className="modes">
        <button aria-pressed={!benches} onClick={() => switchMode('walk')}><Footprints size={18} />Walk</button>
        {!!city.benches.length && <button aria-pressed={benches} onClick={() => switchMode('benches')}><BenchIcon />Benches</button>}
        <button className="mobile toggle" aria-expanded={expanded} aria-controls="planner-body"
          aria-label={expanded ? 'Collapse planner' : 'Expand planner'} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      {benches ?
        <button className="mobile summary" onClick={() => setExpanded(true)} aria-expanded={expanded} aria-controls="planner-body">
          <BenchReading city={city} step={step} bench={bench} />
          <BenchStrip city={city} step={step} bench={bench} />
          <span>{city.benches.length === 1 ? 'One mapped bench' :
            city.times[step].lit.filter(Boolean).length + ' of ' + city.benches.length + ' in sun'}
            <b>{city.benches.length === 1 ? 'Show timeline' : 'Explore benches'} <ChevronUp size={15} /></b></span>
        </button> :
        <div className="mobile summary">
          <button className="summary-pair" onClick={() => setExpanded(true)} aria-expanded={expanded} aria-controls="planner-body">
            <span>{city.places[from].name} → {city.places[to].name}</span><small>At departure</small>
          </button>
          <Gain routes={routes} budget={budget} active={active} open={showMath} />
          <button className="compare" onClick={() => setExpanded(true)} aria-expanded={expanded} aria-controls="planner-body">
            {active === 'sunny' ? 'Sunniest' : 'Shortest'} · {duration(routes[active].seconds)} walk <b>Compare <ChevronUp size={15} /></b>
          </button>
        </div>}
      {!benches && <div className="mobile launch">{replayButton}</div>}
      <div className="planner-body" id="planner-body">
        {benches ? <BenchData city={city} step={step} bench={bench} choose={setBench} jump={jump} /> : <>
          <Endpoints city={city} from={from} to={to} change={change} />
          <fieldset className="budget">
            <legend>Maximum detour</legend>
            <div>
              {[0, 1, 2, 3, 5].map(n =>
                <button key={n} aria-pressed={budget === n} onClick={() => {
                  setBudget(n)
                  setActive(n ? 'sunny' : 'shortest')
                }}>{n} min</button>)}
            </div>
          </fieldset>
          <section className="results" aria-label="Compare walks" aria-live={playing ? 'off' : 'polite'}>
            <Gain routes={routes} budget={budget} active={active} open={showMath} />
            {!!budget && <RouteOption type="sunny" active={active === 'sunny'} walk={routes.sunny} shade={sunnyShade} onClick={() => select('sunny')} />}
            <RouteOption type="shortest" active={active === 'shortest'} walk={routes.shortest} shade={shortestShade} onClick={() => select('shortest')} />
          </section>
          <div className="launch">
            {replayButton}
            <Share hash={hash} pause={() => setPlaying(false)} />
          </div>
        </>}
      </div>
    </aside>
    <Clock city={city} step={step} jump={jump} playing={playing} toggle={() => setPlaying(p => !p)} open={showWeather} />
    <MapView city={city} step={step} routes={routes} from={from} to={to} active={active}
      onPlace={id => id !== from && change(from, id)}
      showBenches={benches} bench={bench} onBench={setBench} />
    </>}
    <footer>
      <button onClick={() => { setPlaying(false); setInfo(true) }}>Clear sky · Estimated heights</button>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </footer>
    {info && <Model city={city} step={step} routes={routes} close={() => setInfo(false)} />}
    {weather && <WeatherDialog context={context} city={city} minute={city.times[step].minute}
      from={from} to={to} budget={budget} active={active} plan={plan} close={() => setWeather(false)} />}
    {context.pending && <div className="loading-map" role="status">
      <span className="surface"><LoaderCircle size={20} className="turning" /> Preparing the map…</span>
    </div>}
  </main>
}
