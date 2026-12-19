import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {areas} from '../src/area.ts'
import {firstSlot,ist,parseWeather,weatherURL,isStale,walkWindows} from '../src/weather.ts'
import {rankHours} from '../src/forecast.ts'

const ms=t=>Date.parse('2026-12-21T'+t+':00+05:30')
const epoch=t=>ms(t)/1000
const fixture={
  current:{temperature_2m:14.4,cloud_cover:35,is_day:1,precipitation:0,weather_code:1,time:epoch('08:15')},
  daily:{sunrise:[epoch('07:05')],sunset:[epoch('17:25')]},
  hourly:{time:['08:00','09:00','10:00','11:00'].map(epoch),
          cloud_cover:[50,10,40,90],precipitation_probability:[85,5,0,null],
          direct_normal_irradiance:[10,500,575.6,550]},
}

test('Only the selected public area is sent to Open-Meteo',()=>{
  for (const a of areas) {
    const u=new URL(weatherURL(a))
    assert.equal(u.origin,'https://api.open-meteo.com')
    assert.equal(u.searchParams.get('timezone'),'Asia/Kolkata')
    assert.deepEqual(['latitude','longitude'].map(k=>Number(u.searchParams.get(k))),a.center)
    assert.equal(u.searchParams.get('timeformat'),'unixtime')
    assert.ok(!u.searchParams.has('key'))
  }
})
test('Local day rollover, outside daylight planning and minute flooring use IST',()=>{
  assert.deepEqual(ist(ms('00:01')),{date:'2026-12-21',minute:1})
  assert.equal(firstSlot(ms('07:59')).minute,480)
  assert.equal(firstSlot(ms('10:49')).minute,645)
  assert.equal(firstSlot(ms('17:00')).minute,1020)
  assert.deepEqual(firstSlot(Date.parse('2026-12-31T12:00Z')),{date:'2027-01-01',minute:480})
})
test('Instant cloud and trailing solar and precipitation data align to the same walk hour',()=>{
  const w=parseWeather(fixture)
  assert.equal(w.days[0].sunrise,425)
  assert.deepEqual(w.hours[0],{date:'2026-12-21',minute:480,sun:500,cloud:50,rain:5})
  assert.equal(w.hours[1].sun,576)
  assert.equal(w.hours[2].rain,null)
  assert.equal(walkWindows(w,ms('08:01')).length,2)
  assert.equal(walkWindows(w,ms('11:30')).length,0)
  assert.equal(walkWindows(w,ms('08:15')-86400000+10*3600000).length,3)
  assert.ok(isStale(w,ms('09:01')) && !isStale(w,ms('08:20')))
  assert.throws(()=>parseWeather({...fixture,current:{...fixture.current,temperature_2m:null}}))
  assert.equal(parseWeather({...fixture,hourly:{...fixture.hourly,direct_normal_irradiance:[0,null]}}).hours.length,0)
})
test('A different route changes the recommendation under identical weather',()=>{
  const city=JSON.parse(fs.readFileSync(new URL('../public/city.json',import.meta.url)))
  const hours=[480,540,600,660,720,780,840,900,960].map(minute=>({date:city.date,minute,sun:550,rain:0,cloud:0}))
  const sunny=rankHours(hours,city,9,8,2,'sunny')
  const shortest=rankHours(hours,city,9,8,2,'shortest')
  assert.notEqual(sunny.best.minute,shortest.best.minute)
  assert.equal(sunny.slots[4].sunnySeconds,378)
  assert.equal(shortest.slots[4].sunnySeconds,98)
  assert.equal(sunny.slots[4].energy,378*550/3600)
  assert.equal(sunny.best.energy,Math.max(...sunny.slots.map(s=>s.energy)))
  assert.equal(rankHours([{...hours[4],sun:0}],city,9,8,2,'sunny').best,undefined)
  assert.equal(rankHours(hours,undefined,9,8,2,'sunny').best.minute,480)
  assert.throws(()=>rankHours([{...hours[0],date:'2028-01-01'}],city,9,8,2,'sunny'))
})
