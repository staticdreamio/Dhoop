import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Check, Pause, Play, RotateCcw, X } from 'lucide-react'
import { journey, positionAt, sunAt, departures } from './journey'
import type { Departure, Journey } from './journey'
import type { City, Comparison } from './model'
import { MapView, WalkerIcon } from './MapView'
import type { Walker } from './MapView'
import { duration, time } from './format'
import { displayDate } from './area'

interface Props {
  city: City
  routes: Comparison
  from: number
  to: number
  step: number
  budget: number
  single: boolean
  autoPlay: boolean
  info: boolean
  close: () => void
  choose: (step: number) => void
  share: ReactNode
}

type Lane = { kind: Walker['kind'], trip: Journey }
const SPEED = 30
const ignore = () => {}
const two = (n: number) => String(n).padStart(2, '0')
const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + two(seconds % 60)

function bestOf(options: Departure[]) {
  // Input is chronological, so exact ties keep the earliest departure.
  return options.reduce((a, b) => (b.sunnySeconds > a.sunnySeconds ||
    (b.sunnySeconds === a.sunnySeconds && b.seconds < a.seconds)) ? b : a)
}

interface DeparturesProps {
  city: City, options: Departure[], choose: (step: number) => void
}

const DepartureChart = memo(function DepartureChart({ city, options, choose }: DeparturesProps) {
  const best = bestOf(options)
  const [selected, setSelected] = useState(best)
  const first = options[0]
  const last = options.at(-1)!
  const high = best.sunnySeconds
  const low = Math.min(...options.map(o => o.sunnySeconds))
  const label = (option: Departure) => time(city.times[option.step].minute)
  if (first === last) return <section className="departures">
    <h3>Last departure</h3>
    <p>{time(city.times.at(-1)!.minute)} IST is the final start time. Move the planner clock back to compare departures.</p>
  </section>
  const tied = options.filter(o => o.sunnySeconds === high).length > 1
  const difference = selected.sunnySeconds - first.sunnySeconds
  const x = (i: number) => 100 * i / (options.length - 1)
  const y = (d: Departure) => high === low ? 50 : 100 * (high - d.sunnySeconds) / (high - low)
  const points = options.map((o, i) => x(i) + ',' + y(o)).join(' ')
  return <section className="departures" aria-label="Compare departure times">
    <h3>When should I leave?</h3>
    <p>{tied ? 'Joint best' : 'Most sun'} at <b>{label(best)}</b> · {duration(high)} in sun</p>
    <div className="curve">
      <div className="limits">{high === low ? <span>{duration(high)}</span> :
        <><span>{duration(high)}</span><span>{duration(low)}</span></>}</div>
      <div className="plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={'0,100 ' + points + ' 100,100'} fill="#ffdd845a" />
          <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.3"
            strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {options.map((item, i) => {
          const description = label(item) + ' IST · ' + duration(item.sunnySeconds) + ' in sun'
          return <button key={item.step} style={{ left: x(i) + '%', width: Math.min(21, 98 / (options.length - 1)) + '%' }}
            aria-pressed={selected === item} aria-label={description} title={description}
            onClick={() => setSelected(item)}>
            <i style={{ top: y(item) + '%' }} />
          </button>
        })}
        <div className="hours">
          <span>{label(first)}</span>
          {options.length > 4 && <span>{label(options[Math.floor(options.length / 2)])}</span>}
          <span>{label(last)}</span>
        </div>
      </div>
    </div>
    <div className="candidate" aria-live="polite">
      <b>{label(selected)} · {duration(selected.sunnySeconds)} sun</b>
      <span>{selected === first ? 'Current start' : !difference ? 'Same sun' :
        (difference > 0 ? '+' : '−') + duration(Math.abs(difference)) + ' vs ' + label(first)}</span>
    </div>
    <button className="start-replay" onClick={() => choose(selected.step)}>
      Replay at {label(selected)} <ArrowRight size={17} />
    </button>
  </section>
})

function ChartDialog({ close, ...props }: DeparturesProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog className="chart-dialog" ref={dialog} onClose={close} aria-label="Compare departure times"
    onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>
    <div>
      <button className="info" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19} /></button>
      <DepartureChart {...props} />
    </div>
  </dialog>
}

const Exposure = memo(function Exposure({ trip, total }: { trip: Journey, total: number }) {
  return <div className="exposure" aria-hidden="true" style={{ width: 100 * trip.seconds / total + '%' }}>
    {trip.runs.map((run, i) => <i key={i} className={run.lit ? 'light' : 'dark'}
      style={{ width: 100 * (run.end - run.start) / trip.seconds + '%' }} />)}
  </div>
})

interface PlayerProps {
  lanes: Lane[]
  walkers: Walker[]
  elapsed: number
  total: number
  departure: number
  running: boolean
  toggle: () => void
  restart: () => void
  scrub: (seconds: number) => void
}

function Player({ lanes, walkers, elapsed, total, departure, running, toggle, restart, scrub }: PlayerProps) {
  const seconds = Math.floor(elapsed)
  const ended = elapsed >= total
  const action = ended ? 'Replay from start' : running ? 'Pause replay' : 'Play replay'
  return <section className="console surface" aria-label="Walk replay">
    <div className="transport">
      <button className="play" aria-label={action} title={action} onClick={toggle}>
        {running ? <Pause fill="currentColor" size={16} /> : <Play fill="currentColor" size={16} />}
      </button>
      <button className="restart" title="Restart replay" aria-label="Restart replay" onClick={restart}><RotateCcw size={18} /></button>
      <span className="elapsed">{clock(seconds)} <small>/ {clock(total)}</small></span>
      <span className="speed">{ended ? <><Check size={14} /> Finished</> : SPEED + '×'}</span>
      <div className="legend"><span className="lit-dot">Sun</span><span className="dark-dot">Shade</span></div>
      <b>{time(departure + Math.floor(seconds / 60))}:{two(seconds % 60)} <small>IST</small></b>
    </div>
    <div className="strips" style={{ '--elapsed': 100 * elapsed / total + '%' } as CSSProperties}>
      {lanes.map(({ trip, kind }, i) => {
        const { reading } = walkers[i]
        return <div className="lane" key={kind}>
          <div className="walker-label">
            <WalkerIcon kind={kind} arrived={reading.arrived} />
            <b>{lanes.length === 1 ? 'Walk' : kind === 'sunny' ? 'Sunniest' : 'Shortest'}</b>
            <span>{reading.arrived ? 'Arrived' : reading.lit ? 'In sun' : 'In shade'}</span>
          </div>
          <div className="ribbon">
            <Exposure trip={trip} total={total} />
            <div className="unswept" />
          </div>
          <div className="counter"><b>{duration(reading.sunnySeconds)}</b><span>{reading.arrived ? 'sun total' : 'sun so far'}</span></div>
        </div>
      })}
      <div className="scrub">
        <i />
        <input type="range" aria-label="Elapsed walking time" min={0} max={total} value={seconds}
          aria-valuetext={duration(seconds) + ' of ' + duration(total)} onChange={e => scrub(+e.target.value)} />
      </div>
    </div>
    <div className="mini-legend"><span className="lit-dot">Sun</span><span className="dark-dot">Shade</span></div>
  </section>
}

export function Replay({ city, step, from, to, budget, routes, single, autoPlay, info, choose, close, share }: Props) {
  const lanes = useMemo<Lane[]>(() => {
    if (single) return [{ kind: budget ? 'sunny' : 'shortest', trip: journey(city, routes.shortest, step) }]
    return [{ kind: 'sunny', trip: journey(city, routes.sunny, step) },
      { kind: 'shortest', trip: journey(city, routes.shortest, step) }]
  }, [city, routes, step, budget, single])
  const options = useMemo(() => departures(city, from, to, step, budget), [city, from, to, step, budget])
  const total = Math.max(...lanes.map(l => l.trip.seconds))
  const mayAnimate = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [running, setRunning] = useState(() => autoPlay && mayAnimate())
  const [chart, setChart] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0)
  const ended = elapsed >= total

  const [session, setSession] = useState(0)
  useEffect(() => {
    if (info || chart) setRunning(false)
  }, [info, chart])
  useEffect(() => {
    if (!running) return
    const start = performance.now()
    const offset = elapsedRef.current
    let frame = 0
    function tick(now: number) {
      const next = Math.min(total, offset + Math.max(0, now - start) * SPEED / 1000)
      elapsedRef.current = next
      setElapsed(next)
      if (next >= total) setRunning(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, total, session])

  function scrub(seconds: number) {
    setRunning(false)
    elapsedRef.current = seconds
    setElapsed(seconds)
  }
  function restart() {
    scrub(0)
    // Restart even if already playing. Let the old animation effect clean up first.
    setSession(s => s + 1)
    setRunning(mayAnimate())
  }
  function toggle() {
    if (ended) scrub(0)
    setRunning(!running)
  }
  function startAt(candidate: number) {
    setChart(false)
    if (candidate === step) restart()
    else choose(candidate)
  }

  const walkers = lanes.map(({ kind, trip }) => ({ kind, reading: positionAt(trip, elapsed) }))
  const first = lanes[0].trip
  const gain = single ? first.sunnySeconds : first.sunnySeconds - lanes[1].trip.sunnySeconds
  const difference = gain - (single ? routes.shortest.sunnySeconds : routes.sunny.sunnySeconds - routes.shortest.sunnySeconds)
  const summary = single ? duration(gain) + ' in sun' : !gain ? 'Same sunlight' : duration(Math.abs(gain)) + ' more sun'
  const method = !difference ? 'Matches the departure estimate' :
    duration(Math.abs(difference)) + (difference > 0 ? ' above' : ' below') + ' the departure estimate'
  const label = single ? 'One path' : gain === 0 ? 'Both walks' : gain > 0 ? 'Sunniest' : 'Shortest'
  const departure = city.times[step].minute
  const best = bestOf(options)
  const better = best.sunnySeconds - options[0].sunnySeconds
  return <>
    <aside className="replay-panel surface" aria-label="Replay summary">
      <div className="replay-top">
        <button className="back" onClick={close}><ArrowLeft size={18} /> Planner</button>
        <span>Walk replay</span>
        {share}
      </div>
      <div className="replay-details">
        <div className="itinerary">
          <b>{city.places[from].name} → {city.places[to].name}</b>
          <span>{time(departure)} IST · {displayDate(city.date)} · {budget ? 'Up to ' + budget + ' min extra' : 'No detour'}</span>
        </div>
        <div className="gain replay-gain">
          <div className="sunburst" aria-hidden="true" />
          <small>{label} · Full walk with moving shadows</small>
          <strong>{summary}</strong>
          <span>{method}</span>
        </div>
        <DepartureChart city={city} options={options} choose={startAt} />
      </div>
    </aside>
    <Player lanes={lanes} walkers={walkers} elapsed={elapsed} total={total} running={running}
      departure={departure} toggle={toggle} restart={restart} scrub={scrub} />
    <div className="replay-mobile">
      <button onClick={() => setChart(true)}><ChartNoAxesCombined size={17} /> When should I leave?</button>
      {options.length === 1 ? <span>Last start</span> :
        <button onClick={() => startAt(best.step)}>{time(city.times[best.step].minute)} {better > 0 ? '· +' + duration(better) : '· Best'} <Play size={13} fill="currentColor" /></button>}
    </div>
    {chart && <ChartDialog city={city} options={options} choose={startAt} close={() => setChart(false)} />}
    <MapView city={city} step={step} routes={routes} from={from} to={to} active={lanes[0].kind}
      showBenches={false} bench={null} onBench={ignore} onPlace={ignore}
      sky={sunAt(city, step, elapsed)} walkers={walkers} />
    <span role="status" className="sr-only">{ended ? 'Replay finished. ' + label + '. ' + summary : ''}</span>
  </>
}
