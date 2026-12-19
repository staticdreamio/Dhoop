import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { compare } from '../src/route.ts'
import { readLink,walkHash } from '../src/link.ts'
import { departures,journey,litAt,positionAt,sunAt } from '../src/journey.ts'
const city=JSON.parse(fs.readFileSync(new URL('../public/city.json',import.meta.url)))
const {places,replay,times,edges}=city

test('Reconstruct all planner shadows from minute-level changes',()=>{
  assert.equal(replay.sun.length,561)
  assert.equal(replay.changes.length,edges.length)
  assert.equal(replay.changes.flat().length,8342)
  for (let i=0;i<edges.length;i++) {
    const samples=replay.changes[i]
    const length=edges[i][2]
    assert.equal(samples.length,Math.ceil(length/1.25))
    for(const changes of samples) {
      assert.ok(changes.every((v,k)=>v>=0 && v<561 && Number.isInteger(v) &&
        (k===0 || v>changes[k-1])))
      if(city.covered.includes(i)) assert.deepEqual(changes,[])
    }
    for (const t of times) {
      const minute=t.minute-replay.start
      const count=samples.filter(changes=>!litAt(changes,minute)).length
      assert.ok(Math.abs(length*count/samples.length-t.shade[i])<.000501)
    }
  }
  times.forEach((t,i)=>assert.deepEqual(sunAt(city,i,0),t.sun))
  assert.deepEqual(sunAt(city,0,29.999),replay.sun[0])
  assert.deepEqual(sunAt(city,0,30),replay.sun[1])
  assert.throws(()=>sunAt(city,108,1300),RangeError)
})

test('Midpoint timing and sample order change exposure on the return trip',()=>{
  // The first half of the eastbound link gets sunlight only in minute zero.
  // Crossing the first 37.5 metres takes exactly 30 seconds.
  const nodes=[[0,0],[75,0]]
  const tiny={nodes,edges:[[0,1,75]],times:[{minute:480}],replay:{
    start:480,sun:[[1,0,1],[1,0,1]],
    changes:[Array.from({length:60},(_,i)=>i<30?[0,1]:[])]}}
  const path={points:nodes,edgeIds:[0],meters:75,seconds:60}
  const east=journey(tiny,path,0)
  assert.equal(positionAt(east,.9).sunnySeconds,0)
  assert.equal(positionAt(east,15.8).sunnySeconds,15)
  assert.deepEqual(east.runs,[{start:0,end:30,lit:true},{start:30,end:60,lit:false}])
  assert.deepEqual(positionAt(east,20),{point:[25,0],lit:true,arrived:false,sunnySeconds:20})
  assert.deepEqual(positionAt(east,30),{point:[37.5,0],lit:false,arrived:false,sunnySeconds:30})
  assert.deepEqual(positionAt(east,99),{point:[75,0],lit:false,arrived:true,sunnySeconds:30})
  assert.equal(journey(tiny,{...path,points:nodes.toReversed()},0).sunnySeconds,0)
  assert.throws(()=>journey(tiny,{...path,meters:160},0),RangeError)
})

test('Walk replay, departure chart and direct links retain their distinct meanings',()=>{
  const paths=compare(city,9,8,48,2)
  const a=journey(city,paths.shortest,48), b=journey(city,paths.sunny,48)
  assert.deepEqual([a.seconds,a.sunnySeconds,b.seconds,b.sunnySeconds],[429,98,511,378])
  assert.equal(b.sunnySeconds-a.sunnySeconds,280)
  assert.equal(paths.sunny.sunnySeconds-paths.shortest.sunnySeconds,282)
  for(const trip of [a,b]) {
    let prior=0
    for(let sec=0;sec<=trip.seconds;sec++) {
      const read=positionAt(trip,sec)
      assert.ok(read.sunnySeconds>=prior && read.sunnySeconds<=sec)
      assert.equal(read.arrived,sec===trip.seconds)
      prior=read.sunnySeconds
    }
    assert.equal(prior,trip.sunnySeconds)
  }
  const first=departures(city,9,8,0,2)
  assert.equal(first.length,13)
  assert.equal(first[0].sunnySeconds,326)
  const best=first.reduce((a,b)=>a.sunnySeconds>=b.sunnySeconds?a:b)
  assert.equal(best.step,9)
  assert.equal(best.sunnySeconds,377)
  assert.equal(departures(city,9,8,108,2).length,1)
  const value={from:9,to:8,budget:2,step:48,active:'sunny',replay:true}
  assert.deepEqual(readLink(city,walkHash(value)),value)
  assert.equal(readLink(city,walkHash(value)+'junk'),null)
})

test('Every directed walk fits the time horizon with no exposure gaps',()=>{
  let count=0, longest=0
  for (let from=0;from<places.length;from++) for(let to=0;to<places.length;to++) {
    if (from===to)continue
    for(let step=0;step<times.length;step++)for(const budget of [0,1,2,3,5]){
      const {sunny}=compare(city,from,to,step,budget)
      const trip=journey(city,sunny,step)
      assert.equal(trip.runs[0].start,0)
      assert.equal(trip.runs.at(-1).end,trip.seconds)
      assert.ok(trip.sunnySeconds>=0 && trip.sunnySeconds<=trip.seconds)
      let t=0
      for(const run of trip.runs){
        assert.equal(run.start,t)
        assert.ok(run.end>run.start)
        t=run.end
      }
      assert.deepEqual(positionAt(trip,0).point,city.nodes[places[from].node])
      assert.deepEqual(positionAt(trip,trip.seconds).point,city.nodes[places[to].node])
      longest=Math.max(longest,trip.seconds)
      count++
    }
  }
  assert.equal(count,114450)
  assert.ok(longest<=1200)
  console.log({count,longest})
})
