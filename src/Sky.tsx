import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, ChevronDown, Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain,
  CloudSnow, CloudSun, LoaderCircle, Moon, RefreshCw, Sun, Sunrise, Sunset, X } from 'lucide-react'
import { areas, demoDate, displayDate } from './area'
import type { PlannerContext } from './area'
import { condition, firstSlot, ist } from './weather'
import type { Weather, WeatherHour } from './weather'
import { useWalkForecast } from './useWalkForecast'
import type { MapProps } from './model'
import { duration, time } from './format'
import './sky.css'

type Plan = (date: string, minute: number) => void
type WalkSelection = Pick<MapProps, 'city' | 'from' | 'to' | 'active'> & { budget: number }

export function AreaPicker({ context, pause }: { context: PlannerContext, pause: () => void }) {
  const { area, pending, selectArea } = context
  return <label className="area-choice" title="Switch neighbourhood">
    <span><b>{area.name}</b><small>{area.city}</small></span>
    <ChevronDown size={17} />
    <select aria-label="Choose neighbourhood" value={area.id} disabled={pending}
      onChange={event => { pause(); selectArea(event.target.value) }}>
      {areas.map(item => <option key={item.id} value={item.id}>{item.name} · {item.city}</option>)}
    </select>
  </label>
}

function SkyIcon({ weather, size }: { weather?: Weather, size: number }) {
  const Icon = !weather ? CloudSun : weather.code >= 95 ? CloudLightning :
    (weather.code >= 71 && weather.code <= 77) || weather.code === 85 || weather.code === 86 ? CloudSnow :
    weather.code >= 51 ? CloudRain :
    weather.code >= 45 ? CloudFog : weather.code >= 3 ? Cloud :
    weather.code === 0 ? weather.day ? Sun : Moon : weather.day ? CloudSun : CloudMoon
  return <Icon size={size} strokeWidth={1.85} aria-hidden="true" />
}

export function SkyButton({ context, open }: { context: PlannerContext, open: () => void }) {
  const { data, stale, loading } = context.sky
  const label = data ? Math.round(data.temp) + '°C' : context.offline ? 'Dates' : 'Weather'
  const status = data ? (stale ? 'Saved' : 'Now') : context.offline ? 'Offline' : loading ? 'Loading' : 'Dates'
  const detail = data ? condition(data.code) : loading ? 'Checking sky…' : 'Plan a walk'
  return <button className={'sky-button' + (data && !data.day ? ' after-dark' : '')}
    aria-label={'Weather and dates · ' + label + ' · ' + status + ' · ' + detail} title="Weather and dates"
    aria-haspopup="dialog" onClick={open}>
    {context.offline ? <CalendarDays size={21} /> : <SkyIcon size={23} weather={data} />}
    <span><b>{label}<small>{status}</small></b><span>{detail}</span></span>
    <ChevronDown size={16} />
  </button>
}

function Forecast({ data, now, plan, city, from, to, budget, active }:
  WalkSelection & { data: Weather, now: number, plan: Plan }) {
  const { slots, best, pending, failed } = useWalkForecast(data, now, city, from, to, budget, active)
  const [highlight, setHighlight] = useState<number>()
  if (!slots.length) return <p role="status">{pending ? 'Checking the walk…' :
    'No more hourly forecasts available. Choose a planner date below.'}</p>
  const peak = Math.max(1, ...slots.map(slot => slot.sun))
  const pick = !pending && best && best.sun > 0 && (failed || (best.sunnySeconds ?? 0) > 0) ? best : undefined
  const visible = slots.find(slot => slot.minute === highlight) ?? pick ?? slots[0]
  const route = active === 'shortest' || !budget ? 'Shortest' : 'Sunniest'
  const day = slots[0].date === ist(now).date ? 'Today' : 'Tomorrow'
  const rain = (slot: WeatherHour) => slot.rain == null ? '' : ' · ' + slot.rain + '% rain chance'
  const label = (slot: typeof slots[number]) => day + ' at ' + time(slot.minute) + ' IST · ' +
    slot.sun + ' W/m² · ' + slot.cloud + '% cloud' + rain(slot) +
    (slot.sunnySeconds == null || pending || failed ? '' : ' · ' + duration(slot.sunnySeconds) + ' out of building shade')
  return <section className="sky-forecast" aria-labelledby="sky-forecast-title">
    <div className="hourly-title">
      <h3 id="sky-forecast-title">{day}’s forecast</h3>
      <span>Direct sun · W/m²</span>
    </div>
    <div className="hourly-bars">
      {slots.map(slot => <button key={slot.minute} title={label(slot)}
        aria-label={'Plan ' + label(slot) + (slot.minute === pick?.minute ? ' · Recommended' : '')}
        className={slot.minute === pick?.minute ? 'suggested' : undefined}
        onMouseEnter={() => setHighlight(slot.minute)} onMouseLeave={() => setHighlight(undefined)}
        onFocus={() => setHighlight(slot.minute)} onBlur={() => setHighlight(undefined)}
        onClick={() => plan(slot.date, slot.minute)}>
        <b>{slot.sun}</b>
        <span><i style={{height: 100 * slot.sun / peak + '%'}} /></span>
        <small>{time(slot.minute).replace(':00', '')}</small>
      </button>)}
    </div>
    <p className="hourly-summary">
      <b>{time(visible.minute)} · {visible.sun} W/m²</b>
      <span>{visible.cloud}% cloud{rain(visible)}</span>
    </p>
    <div className="hourly-route" role="status">
      {pending ? <><LoaderCircle className="turning" size={15} /> Checking building shadows…</>
        : failed ? 'Shadows unavailable. Ranked by forecast strength alone.'
        : visible.sunnySeconds != null && <><b>{route} replay</b> · {duration(visible.sunnySeconds)} out of building shade</>}
    </div>
    {pick && <button className="best-hour" onClick={() => plan(pick.date, pick.minute)}>
      <Sun size={17} /> Plan {day.toLowerCase()} at {time(pick.minute)}
      <small>Top pick</small><ArrowRight size={17} />
    </button>}
    <p>{!failed && 'We rank hours by forecast sun strength × unshaded walking time. '}
      Pick an hour to set the map clock. Route totals assume clear skies.</p>
  </section>
}

export function WeatherDialog({ context, minute, plan, close, ...walk }: WalkSelection & {
  context: PlannerContext, minute: number, plan: Plan, close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const { area, now, sky, refresh, offline } = context
  const date = walk.city.date
  const { data, stale, error, loading } = sky
  const { date: today, minute: current } = ist(now)
  const tomorrow = ist(now + 86400000).date
  const slot = firstSlot(now)
  const next = slot.date !== today
  const daylight = data?.days.find(day => day.date === today)
  const update = data && ist(data.timestamp)
  const choose: Plan = (day, start) => {
    ref.current?.close()
    plan(day, start)
  }
  const days = [
    { name: 'Today', date: today },
    { name: 'Tomorrow', date: tomorrow },
    { name: 'Winter demo', date: demoDate },
  ]
  return <dialog ref={ref} className="weather-dialog" aria-labelledby="weather-title"
    onClose={close} onClick={e => { if (e.target === ref.current) ref.current.close() }}>
    <article>
      <button className="info" aria-label="Close" onClick={() => ref.current?.close()}><X size={21} /></button>
      <h2 id="weather-title">{offline ? 'Plan a walk' : 'Weather and dates'}</h2>
      <div className="weather-local">{area.name}, {area.city} · {time(current)} IST</div>
      {data && <div className={'conditions' + (data.day ? '' : ' after-dark')}>
        <div className="weather-now">
          <SkyIcon size={34} weather={data} />
          <b>{data.temp}°C</b>
          <div><strong>{condition(data.code)}</strong>
            <span>{data.cloud}% cloud · {data.rain} mm rain</span>
          </div>
        </div>
        {daylight && <div className="daylight">
          <span><Sunrise size={17} /> Sunrise {time(daylight.sunrise)}</span>
          <span><Sunset size={17} /> Sunset {time(daylight.sunset)}</span>
        </div>}
      </div>}
      {offline ? <p className="offline-note">This offline map computes shadows under clear skies. Open the online map for local weather.</p> :
      <div className="weather-source">
        <span role="status">
          <a href="https://open-meteo.com/" rel="noreferrer" target="_blank">Open-Meteo</a>
          {update ? (stale ? ' · Saved model ' : ' · Model ') +
            (update.date === today ? '' : displayDate(update.date) + ' · ') + time(update.minute) + ' IST'
            : loading ? ' · Checking conditions…' : ' · Weather unavailable'}
        </span>
        <button disabled={loading} aria-label="Refresh weather" title="Refresh weather" onClick={refresh}>
          {loading ? <LoaderCircle className="turning" size={16} /> : <RefreshCw size={15} />} Refresh
        </button>
      </div>}
      {!offline && error && <p className="sky-notice">{error}</p>}
      {!error && stale && <p className="sky-notice">This report is out of date. Refresh for the latest forecast.</p>}
      <button className="plan-now" onClick={() => choose(slot.date, slot.minute)}>
        {next ? 'Plan tomorrow morning' : current < 480 ? 'Plan this morning' : 'Plan now'}
        <span>{time(slot.minute)} IST</span> <ArrowRight size={17} />
      </button>
      <p className="date-note">{next ? 'Today’s map ends at 17:00 IST.' : current < 480 ? 'The map starts at 08:00 IST.' :
        'The map uses five-minute intervals.'} {(!data || stale) && !offline && 'Routes assume clear skies.'}</p>
      {data && !stale && <Forecast {...walk} data={data} now={now} plan={choose} />}
      <section className="plan-days">
        <h3>Map date</h3>
        <div>
          {days.map(d => <button key={d.name} aria-pressed={d.date === date && (d.name !== 'Winter demo' || (today !== demoDate && tomorrow !== demoDate))} onClick={() =>
            choose(d.date, d.name === 'Winter demo' ? walk.city.times[walk.city.defaults.step].minute : minute)}>
            {d.name}<small>{displayDate(d.date)}</small>
          </button>)}
        </div>
      </section>
    </article>
  </dialog>
}
