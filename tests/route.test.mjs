import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {compare, stressTest, explain} from '../src/route.ts'
import {readLink, walkHash} from '../src/link.ts'
const city = JSON.parse(fs.readFileSync(new URL('../public/city.json',import.meta.url)))
const {places, times, edges} = city

test('Winter snapshots and height scenarios are internally consistent',()=>{
  assert.equal(times.length,109)
  assert.equal(city.benches.length,78)
  const arcades = new Set(city.covered)
  for (const [index,t] of times.entries()) {
    assert.equal(t.minute,480+index*5)
    assert.equal(t.lit.length,78)
    assert.ok(t.lit.every(v=>v===0 || v===1))
    assert.equal(t.shade.length,edges.length)
    for (const [i,shade] of t.shade.entries()) {
      assert.ok(shade>=0 && shade<=edges[i][2])
      assert.ok((t.lower[i] ?? shade)<=shade && (t.higher[i] ?? shade)>=shade)
      if (arcades.has(i)) assert.equal(shade,edges[i][2])
    }
  }
})

test('Noon example reconciles against actual link distances and exposure',()=>{
  // limit, length, shaded length, covered arcades, total, sun, shade, extra, saved, gain
  for(const [limit,m,shade,arcade,seconds,sun,remaining,extra,saved,gain] of [
    [0,535.654,414.181,378.078,429,97,332,0,0,0],
    [1,540.632,195.541,152.293,433,276,157,4,175,179],
    [2,638.608,164.584,52.807,511,379,132,82,200,282],
  ]){
    const pair = compare(city,9,8,48,limit)
    const path = pair.sunny
    const sum = fn => Number(path.edgeIds.reduce((s,id)=>s+fn(id),0).toFixed(3))
    assert.equal(sum(id=>edges[id][2]),m)
    assert.equal(sum(id=>times[48].shade[id]),shade)
    assert.equal(sum(id=>city.covered.includes(id)?edges[id][2]:0),arcade)
    assert.equal(Math.round(m/1.25),seconds)
    assert.equal(Math.round((m-shade)/1.25),sun)
    assert.deepEqual(explain(pair),{extra,gain,savedShade:saved,shortestShade:332,sunnyShade:remaining})
    assert.equal(path.seconds,seconds)
    assert.equal(path.sunnySeconds,sun)
  }
})

test('Default results, sensitivity, swapping endpoints and share links',()=>{
  const walk = compare(city,9,8,48,2)
  const {shortest:a,sunny:b} = walk
  assert.deepEqual([a.seconds,a.sunnySeconds,b.seconds,b.sunnySeconds],[429,97,511,379])
  assert.deepEqual(stressTest(city,walk,48),{lower:291,higher:278})
  const reverse = compare(city,8,9,48,2)
  assert.deepEqual(reverse.sunny.points,b.points.toReversed())
  assert.deepEqual(reverse.shortest.points,a.points.toReversed())
  assert.deepEqual(compare(city,8,9,48,0).sunny,reverse.shortest)
  assert.equal(compare(city,8,8,48,2).sunny.meters,0)
  assert.throws(()=>compare(city,-1,8,0,0))
  assert.throws(()=>compare(city,0,8,109,0))
  assert.throws(()=>compare(city,0,8,10,-1))
  const value = {from:9,to:8,step:48,budget:2,active:'sunny'}
  assert.deepEqual(readLink(city,walkHash(value)),value)
  for (const bad of ['#walk=0-1-1000-2-sunny','#walk=1-1-1-1-shortest','#walk=1-2-3-4-sunny','#walk=15-2-1-1-sunny','#bad']) {
    assert.equal(readLink(city,bad),null)
  }
})

// Exhaust all simple paths in small, seeded graphs, using a different
// algorithm than the production solver. Include tied and zero shade costs.
test('Exact constrained result versus an exhaustive simple-path search',()=>{
  let seed = 171106
  function rand(n) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed%n
  }
  for(let run=0;run<120;run++) {
    const nodes = Array.from({length:7},(_,i)=>[i,0])
    const edges=[], shade=[]
    for (let i=0;i<7;i++) for (let j=i+1;j<7;j++) {
      if(j>i+1 && rand(3)!==0)continue
      const len = 1+rand(150)
      edges.push([i,j,len])
      shade.push(rand(3)===0 ? 0 : rand(len+1))
    }
    const g={nodes,edges,times:[{shade}],places:[{node:0},{node:6}]}
    const paths=[]
    function visit(i,seen,d,s) {
      if(i===6) { paths.push([d,s]); return }
      edges.forEach(([a,b,len],id)=>{
        const next = i===a ? b : i===b ? a : -1
        if(next>=0 && !seen.includes(next))visit(next,[...seen,next],d+len,s+shade[id])
      })
    }
    visit(0,[0],0,0)
    const min=Math.min(...paths.map(p=>p[0]))
    for(const limit of [0,1,2,3,5]) {
      const best = paths.filter(p=>p[0]<=min+75*limit).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0]
      const {shortest,sunny} = compare(g,0,1,0,limit)
      assert.equal(shortest.meters,min)
      assert.deepEqual([sunny.meters,sunny.shaded],best)
    }
  }
})

test('All Delhi combinations respect connectivity, budget and dominance',()=>{
  let count=0, useful=0, oneMinute=0
  const ids=new Map(city.nodes.map((p,i)=>[p,i]))
  for(let i=0;i<places.length;i++) for(let j=i+1;j<places.length;j++) {
    for (let step=0;step<times.length;step++) {
      let lastShade=Infinity
      for (const budget of [0,1,2,3,5]) {
        const {shortest:a,sunny:b}=compare(city,i,j,step,budget)
        const breakdown=explain({shortest:a,sunny:b})
        assert.equal(breakdown.gain,breakdown.savedShade+breakdown.extra)
        assert.equal(breakdown.shortestShade+a.sunnySeconds,a.seconds)
        assert.equal(breakdown.sunnyShade+b.sunnySeconds,b.seconds)
        assert.ok(breakdown.extra>=0 && breakdown.extra<=60*budget)
        assert.ok(breakdown.savedShade>=-1 && breakdown.gain>=0)
        count++
        assert.ok(b.meters>=a.meters && b.meters<=a.meters+75*budget+1e-8)
        assert.ok(b.shaded<=a.shaded && b.shaded<=lastShade)
        lastShade=b.shaded
        assert.equal(new Set(b.points).size,b.points.length)
        assert.equal(ids.get(b.points[0]),places[i].node)
        assert.equal(ids.get(b.points.at(-1)),places[j].node)
        let meters=0, shaded=0
        for(let k=0;k<b.edgeIds.length;k++){
          const id=b.edgeIds[k], [u,v,length]=edges[id]
          const p=ids.get(b.points[k]), q=ids.get(b.points[k+1])
          assert.ok((u===p && v===q)||(u===q && v===p))
          meters+=length
          shaded+=times[step].shade[id]
        }
        assert.ok(Math.abs(meters-b.meters)<1e-6 && Math.abs(shaded-b.shaded)<1e-6)
        if(budget===2 && b.sunnySeconds>a.sunnySeconds)useful++
        if(budget===2 && b.sunnySeconds-a.sunnySeconds>=60)oneMinute++
      }
    }
  }
  assert.equal(count,57225)
  console.log({count,useful,oneMinute})
})
