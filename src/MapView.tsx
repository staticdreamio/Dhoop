import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { Check, MapPinned, Maximize, Minus, Plus, Sun, X } from 'lucide-react'
import { areas } from './area'
import type { Reading } from './journey'
import { makeScene, paint, project, TILT } from './atlas'
import type { View } from './atlas'
import type { MapProps, Point } from './model'

type Frame = { x: number, y: number, width: number, height: number }
const MAX = 12
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// A city can span the whole walking radius. Allow small phones to zoom out
// far enough to keep both route pins and their touch targets on the map.
function minimum(frame: Frame) {
  return Math.max(.08, Math.min(.46, (frame.width - 48) / 900, (frame.height - 68) / (900 * TILT)))
}

function fit(props: MapProps, frame: Frame, overview: boolean): View {
  const { routes, city, showBenches } = props
  const points = showBenches ? city.benches : [
    ...routes.sunny.points, ...routes.shortest.points,
    ...(overview ? city.places.map(place => city.nodes[place.node]) : []),
  ]
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  const x1 = Math.min(...xs), x2 = Math.max(...xs)
  const y1 = Math.min(...ys), y2 = Math.max(...ys)
  const w = x2 - x1, h = (y2 - y1) * TILT
  const small = frame.width < 560
  const scale = Math.max(minimum(frame), Math.min(
    (frame.width - (small ? 48 : 154)) / Math.max(small ? 280 : 350, w),
    (frame.height - (small ? 68 : 96)) / Math.max(small ? 180 : 245, h),
    2.6,
  ))
  return {
    x: frame.x + (frame.width - (x1 + x2) * scale) / 2,
    y: frame.y + (frame.height - (y1 + y2) * scale * TILT) / 2 + (small ? 12 : 7), scale,
  }
}

function move(view: View, frame: Frame, zoom: number, origin: Point, target = origin): View {
  const scale = clamp(view.scale * zoom, minimum(frame), MAX)
  const x = target[0] - (origin[0] - view.x) * scale / view.scale
  const y = target[1] - (origin[1] - view.y) * scale / view.scale
  const cx = frame.x + frame.width / 2, cy = frame.y + frame.height / 2
  return {
    x: clamp(x, cx - scale * 430, cx + scale * 430),
    y: clamp(y, cy - scale * 430 * TILT, cy + scale * 430 * TILT), scale,
  }
}

function gesture(contacts: Map<number, Point>) {
  const [a, b] = contacts.values()
  if (!b) return { point: a, gap: 1 }
  const point: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return { point, gap: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])) }
}

function labels(props: MapProps, view: View, frame: Frame, replay: boolean, overview: boolean) {
  const { city, from, to, showBenches, bench, step, routes } = props
  const occupied: Frame[] = []
  const items: ReactNode[] = []
  const small = frame.width < 560
  const places = city.places.map(p => ({ name: p.name, point: project(city.nodes[p.node], view) }))
  const position = ([x, y]: Point) => ({ left: x, top: y })
  function reserve(x: number, y: number, width: number, height: number, force = false, caption = false) {
    // The strip on the right is clear between the compass and the zoom controls.
    const margin = caption && !small && y > 110 && y < frame.y + frame.height - 164 ? 66 : 6
    if (!force && (x - width / 2 < frame.x - 6 || x + width / 2 > frame.x + frame.width + margin ||
      y - height / 2 < frame.y - 15 || y + height / 2 > frame.y + frame.height ||
      occupied.some(b => Math.abs(b.x - x) * 2 < b.width + width && Math.abs(b.y - y) * 2 < b.height + height))) return false
    occupied.push({ x, y, width, height })
    return true
  }

  if (!showBenches) {
    for (const points of [routes.shortest.points, routes.sunny.points]) {
      for (const p of points) reserve(...project(p, view), replay ? 39 : 18, replay ? 39 : 18, true)
    }
    for (const id of [from, to]) {
      const [x, y] = places[id].point
      reserve(x, y - 14, 40, 54, true)
      items.push(<span key={'pin' + id} style={{ left: x, top: y }} aria-hidden="true"
        className={'pin ' + (id === from ? 'first' : 'last')}><i /></span>)
    }
    for (const id of [from, to]) {
      const { name, point: [x, y] } = places[id]
      if (small && view.scale < 1.25 && !overview) continue
      const w = (small ? 6.6 : 7.45) * name.length + 21
      const dir = x <= frame.x + frame.width / 2 ? -1 : 1
      const clamped = clamp(x, frame.x + w / 2, frame.x + frame.width - w / 2)
      const px = dir * (w / 2 + (replay ? 35 : 23))
      const spots: Point[] = [
        [x + px, y - 18], [clamped, y + 31], [clamped, y - 63],
        [x - px, y - 18], [clamped, y + 50], [clamped, y - 80],
      ]
      const spot = spots.find(([a, b]) => reserve(a, b, w, small ? 27 : 33, false, true))
      if (spot) items.push(<span aria-hidden="true" key={'name' + id} style={position(spot)} className="pin-name">{name}</span>)
    }
    places.forEach(({ point, name }, id) => {
      if (replay) return
      if (id === from || id === to) return
      const [x, y] = point
      if (x < frame.x || x > frame.x + frame.width || y < frame.y || y > frame.y + frame.height) return
      if (Math.min(...[from, to].map(i => Math.hypot(x - places[i].point[0], y - places[i].point[1]))) < (overview ? 20 : 40)) return
      const park = name.includes('Park')
      const nameShort = name.replace('Rajiv Chowk ', '')
      const w = 7 * nameShort.length + 6
      // The placement frame ends above the clock at every breakpoint.
      const above = y + 31 > frame.y + frame.height
      const tag = (overview || !small || park || view.scale > 1.25) && reserve(x, y + (above ? -18 : 18), w, 18)
      reserve(x, y, 20, 20, true)
      items.push(<button className={'stop' + (park ? ' park' : '')} key={id} style={position(point)}
        aria-label={'Set destination to ' + name} title={'Walk to ' + name}
        onClick={() => props.onPlace(id)}><i /><span className={above ? 'above' : ''} hidden={!tag}>{nameShort}</span></button>)
    })
  } else {
    city.benches.forEach((p, id) => {
      const point = project(p, view)
      if (point[0] < -10 || point[1] < -10 || point[0] > window.innerWidth + 10 || point[1] > window.innerHeight + 10) return
      const lit = city.times[step].lit[id]
      const selected = bench === id
      reserve(...point, 17, 17, true)
      if (selected) reserve(point[0], point[1] - 37, 94, 34, true)
      items.push(<button key={id} style={position(point)} aria-pressed={selected}
        className={'seat ' + (lit ? 'lit' : 'unlit')} tabIndex={-1}
        title={'Bench ' + (id + 1) + (lit ? ' · In sunlight' : ' · In shade')}
        onClick={() => props.onBench(id)}><i />{selected && <b>Bench {id + 1}</b>}</button>)
    })
  }
  city.labels.forEach(({ point, name }) => {
    const park = name.includes('Park')
    if (!showBenches && places.some((p, i) => p.name === name && (!replay || i === from || i === to))) return
    if (!park && view.scale < 1.05) return
    const [x, y] = project(point, view)
    if (!reserve(x, y - 6, name.length * 8 + 8, 21)) return
    items.push(<span key={name} className={'landmark' + (park ? ' park' : '')}
      style={{ left: x, top: y - 6 }} aria-hidden="true">{name}</span>)
  })
  return items
}

function NearbyBenches({ ids, map, close }: { ids: number[], map: MapProps, close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="nearby" aria-labelledby="nearby-title" onClose={close}
    onClick={e => { if (e.target === ref.current) ref.current.close() }}>
    <section>
      <button className="info" aria-label="Close" onClick={() => ref.current?.close()}><X size={20} /></button>
      <h2 id="nearby-title">Nearby benches</h2>
      <div>{ids.map(id => {
        const lit = map.city.times[map.step].lit[id]
        return <button key={id} aria-pressed={map.bench === id} onClick={() => {
          map.onBench(id)
          ref.current?.close()
        }}>
          Bench {id + 1}
          <span className={lit ? 'lit-dot' : 'dark-dot'}>{lit ? 'Sun' : 'Shade'}</span>
        </button>
      })}</div>
    </section>
  </dialog>
}

export interface Walker {
  kind: 'sunny' | 'shortest'
  reading: Reading
}

export function WalkerIcon({ kind, arrived = false }: { kind: Walker['kind'], arrived?: boolean }) {
  return <span aria-hidden="true" className={'walker-icon ' + kind}>
    {arrived ? <Check strokeWidth={3} /> :
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="14" cy="4" r="2.3" fill="currentColor" stroke="none" />
        <path d="M5 12l2-3 5-1.6 4 4.2 3 .8M12 8l-1.7 6 5 2.4 1.5 5M10.3 14l-1.5 4.5-3 3" />
      </svg>}
  </span>
}

function People({ walkers, view }: { walkers: Walker[], view: View }) {
  const points = walkers.map(w => project(w.reading.point, view))
  // Separate the badges near shared junctions, keeping their midpoint on the path.
  const spacing = window.innerWidth <= 780 ? 27 : 36
  const gap = points.length < 2 ? 0 : Math.max(0, spacing - Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]))
  return walkers.map(({ reading, kind }, i) => {
    const [x, y] = points[i]
    const offset = (i ? .5 : -.5) * gap
    return <div key={kind} className="person" style={{ transform: 'translate3d(' + (x + offset) + 'px,' + y + 'px,0)' }}>
      <WalkerIcon kind={kind} arrived={reading.arrived} />
      {!reading.arrived && <i className={reading.lit ? 'light' : 'dark'} />}
    </div>
  })
}

type MapWidgetProps = MapProps & { walkers?: Walker[], sky?: [number, number, number] }

export function MapView(props: MapWidgetProps) {
  const { city, step, from, to, showBenches, bench } = props
  const scene = useMemo(() => makeScene(city), [city])
  const canvas = useRef<HTMLCanvasElement>(null)
  const guide = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [frame, setFrame] = useState<Frame>({ x: 0, y: 0, width: 0, height: 0 })
  const [camera, setCamera] = useState<View | null>(null)
  const [overview, setOverview] = useState(false)
  const [nearby, setNearby] = useState<number[]>([])
  const view = useMemo(() => camera ?? fit(props, frame, overview), [camera, props.routes, frame, showBenches, overview])
  function fitMap(all = false) {
    setCamera(null)
    setOverview(all)
  }
  const center: Point = [frame.x + frame.width / 2, frame.y + frame.height / 2]
  const measure = [1, 2, 5, 10, 20, 50, 100, 200].filter(d => d * view.scale <= 94).at(-1) ?? 1
  const sky = props.sky ?? city.times[step].sun
  const [east, south] = sky
  const angle = Math.atan2(-east, south)
  const zoom = (amount: number, anchor = center) => setCamera(prev => move(prev ?? view, frame, amount, anchor))

  function pickBench(id: number) {
    const [x, y] = project(city.benches[id], view)
    const overlapping = city.benches.flatMap((point, index) => {
      const [px, py] = project(point, view)
      return Math.hypot(px - x, py - y) < 24 ? [index] : []
    })
    if (overlapping.length > 1) setNearby(overlapping)
    else props.onBench(id)
  }

  useLayoutEffect(() => {
    const resize = new ResizeObserver(() => {
      const { x, y, width, height } = guide.current!.getBoundingClientRect()
      setFrame({ x, y, width, height })
      setCamera(null)
    })
    resize.observe(guide.current!)
    return () => resize.disconnect()
  }, [])
  useLayoutEffect(() => { fitMap() }, [from, to, showBenches])
  useLayoutEffect(() => {
    if (!showBenches || bench == null) return
    setCamera(prev => {
      if (!prev) return prev
      const p = project(city.benches[bench], prev)
      const inside = p[0] > frame.x + 30 && p[0] < frame.x + frame.width - 30 &&
        p[1] > frame.y + 55 && p[1] < frame.y + frame.height - 25
      return inside ? prev : move(prev, frame, 1, p, [frame.x + frame.width / 2, frame.y + frame.height / 2])
    })
  }, [showBenches, bench, city, frame])
  useLayoutEffect(() => {
    if (frame.width) paint(canvas.current!, props, scene, view, sky)
  }, [scene, view, sky, props.routes, props.active, frame.width, showBenches])
  useEffect(() => {
    const element = canvas.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY, -190, 190) * .0025), [e.clientX, e.clientY])
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [view, frame])

  function pan(e: PointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.has(e.pointerId)) return
    const last = gesture(pointers.current)
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
    const next = gesture(pointers.current)
    setCamera(prev => move(prev ?? view, frame, next.gap / last.gap, last.point, next.point))
  }
  function keyboard(e: KeyboardEvent) {
    const keys: Record<string, Point> = { ArrowLeft: [55, 0], ArrowRight: [-55, 0], ArrowUp: [0, 55], ArrowDown: [0, -55] }
    if (keys[e.key]) setCamera(move(view, frame, 1, [0, 0], keys[e.key]))
    else if (['+', '='].includes(e.key)) zoom(1.3)
    else if (e.key === '-') zoom(1 / 1.3)
    else if (e.key === 'Home') fitMap()
    else return
    e.preventDefault()
  }

  const annotations = useMemo(() => frame.width > 0 && labels({ ...props, onBench: pickBench }, view, frame, !!props.walkers, overview),
    [frame, view, from, to, props.routes, showBenches, bench, step, !!props.walkers, overview])
  const area = areas.find(item => item.id === city.area)
  return <section className="map" aria-label={(area?.name ?? 'Walking') + ' map'}>
    <div className="frame" ref={guide} />
    <canvas ref={canvas} tabIndex={0} onKeyDown={keyboard}
      aria-label="Building shadows. Use arrow keys to pan, plus and minus to zoom, and Home to reset."
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.current.set(e.pointerId, [e.clientX, e.clientY])
      }}
      onDoubleClick={e => zoom(1.4, [e.clientX, e.clientY])}
      onPointerMove={pan} onLostPointerCapture={e => pointers.current.delete(e.pointerId)} />
    {annotations}
    {props.walkers && <People walkers={props.walkers} view={view} />}
    {nearby.length > 0 && <NearbyBenches ids={nearby} map={props} close={() => setNearby([])} />}
    <div className="compass" role="img" aria-label="North is up. The sun marks its direction.">
      <b>N</b><i /><span style={{ transform: 'rotate(' + angle + 'rad)' }}><Sun size={17} /></span>
    </div>
    <div className="tools">
      {!showBenches && !props.walkers && <button className="surface overview" aria-pressed={overview && !camera}
        title="Show all landmarks" aria-label="Show all landmarks" onClick={() => fitMap(!overview || !!camera)}>
        <MapPinned size={20} />
      </button>}
      <button className="surface" title="Fit map" aria-label="Fit map" onClick={() => fitMap()}><Maximize size={19} /></button>
      <div className="surface">
        <button title="Zoom in" aria-label="Zoom in" disabled={view.scale >= MAX} onClick={() => zoom(1.3)}><Plus size={21} /></button>
        <button title="Zoom out" aria-label="Zoom out" disabled={view.scale <= minimum(frame)} onClick={() => zoom(1 / 1.3)}><Minus size={21} /></button>
      </div>
    </div>
    <span className="scale" style={{ width: measure * view.scale }}>{measure} m</span>
  </section>
}
