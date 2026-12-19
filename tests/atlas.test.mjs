import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {areas, areaSearch, readArea, demoDate, validDate} from '../src/area.ts'
import {traceDay, sunVector} from '../src/sun.ts'
import {compare,explain} from '../src/route.ts'
import {journey} from '../src/journey.ts'
import {readLink,walkHash} from '../src/link.ts'

test('Links separate map, calendar date and walk, keeping old Delhi URLs valid',()=>{
  assert.equal(areaSearch(areas[0],demoDate),'')
  assert.equal(readArea('?area=bad&day=2026-13-01').area.id,'delhi')
  assert.equal(readArea('?area=fort&day=2026-02-29').date,demoDate)
  assert.ok(validDate('2028-02-29'))
  for (const area of areas) for(const date of [demoDate,'2027-01-01']) {
    assert.deepEqual(readArea(areaSearch(area,date)),{area,date})
  }
})

for (const area of areas) {
  const city=JSON.parse(fs.readFileSync(new URL('../public/'+area.asset+'.json',import.meta.url)))
  const {edges,places,times,defaults}=city
  test(area.name+' browser computation reproduces the bundled Java day',()=>{
    assert.deepEqual(city.center,area.center)
    assert.equal(new Set(places.map(p=>p.node)).size,places.length)
    assert.ok(places.every(p=>city.nodes[p.node]))
    const result=traceDay(city,demoDate)
    assert.deepEqual(result.times,times)
    assert.deepEqual(result.replay,city.replay)
    assert.ok(sunVector(city.center,'2028-06-21',720)[2] > times[48].sun[2])
    const link={...defaults,budget:2,active:'sunny',replay:true}
    assert.deepEqual(readLink(city,walkHash(link)),link)
    const gain=explain(compare(city,defaults.from,defaults.to,defaults.step,2)).gain
    assert.equal(gain,{delhi:282,church:370,fort:149}[area.id])
  })
  if(area.id==='delhi') continue // covered by route.test and journey.test
  test(area.name+' covers every pair, time and limit, including both walking directions',()=>{
    let count=0,longest=0
    for(let a=0;a<places.length;a++) for(let b=a+1;b<places.length;b++) {
      for(let step=0;step<times.length;step++) {
        let best=Infinity
        for(const budget of [0,1,2,3,5]) {
          const pair=compare(city,a,b,step,budget)
          const {shortest,sunny}=pair
          assert.ok(sunny.seconds>0 && sunny.meters>=shortest.meters)
          assert.ok(sunny.meters-shortest.meters<=75*budget+1e-6)
          assert.ok(sunny.shaded<=best && sunny.shaded<=shortest.shaded)
          best=sunny.shaded
          const {gain,savedShade,extra}=explain(pair)
          assert.ok(extra>=0 && extra<=budget*60 && gain>=0)
          assert.equal(gain,savedShade+extra)
          const reverse=compare(city,b,a,step,budget).sunny
          assert.equal(reverse.seconds,sunny.seconds)
          for(const walk of [sunny,reverse]) {
            const trip=journey(city,walk,step)
            assert.equal(trip.runs[0].start,0)
            assert.equal(trip.runs.at(-1).end,trip.seconds)
            assert.ok(trip.sunnySeconds>=0 && trip.sunnySeconds<=trip.seconds)
            longest=Math.max(longest,trip.seconds)
            count++
          }
        }
      }
    }
    assert.equal(count,places.length*(places.length-1)*109*5)
    assert.ok(longest<=(city.replay.sun.length-541)*60)
    console.log({area:area.id,links:edges.length,count,longest})
  })
}
