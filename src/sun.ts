/** Client version of the Corretto geometry for calendar days outside the saved
 * example. The test suite checks all three saved days against the Java engine. */
import type { City, Point } from './model.ts'
import {validDate} from './area.ts'

type Vector = [number,number,number]
type Outline = City['buildings'][number]
type Sample = {x:number,y:number,events:number[]}
type Wall = {x:number,y:number,wx:number,wy:number}

export function sunVector([latitude,longitude]:Point, date:string, minute:number):Vector {
  const year = Number(date.slice(0,4))
  const start = Date.UTC(year,0,1)
  const days = (Date.UTC(year+1,0,1)-start)/86400000
  const g = 2*Math.PI/days*((Date.parse(date)-start)/86400000+(minute-720)/1440)
  const {sin,cos,PI}=Math
  const eot=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
  const decl=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-
    .002697*cos(3*g)+.00148*sin(3*g)
  const ha=((minute+eot+4*longitude-330)/4-180)*PI/180
  const lat=latitude*PI/180
  const projected=cos(decl)*cos(ha)
  return [-cos(decl)*sin(ha),sin(lat)*projected-cos(lat)*sin(decl),
          sin(lat)*sin(decl)+cos(lat)*projected]
}

function block({rings,h,estimated}:Outline) {
  const walls:Wall[]=[]
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(const ring of rings) {
    let [x,y]=ring[ring.length-1]
    for(const [b,c] of ring) {
      if(x!==b || y!==c) walls.push({x,y,wx:b-x,wy:c-y})
      left=Math.min(left,x); right=Math.max(right,x)
      top=Math.min(top,y); bottom=Math.max(bottom,y)
      x=b; y=c
    }
  }
  return {walls,h,estimated,left,right,top,bottom,dx:0,dy:0,x0:0,y0:0,x1:0,y1:0}
}
type Block = ReturnType<typeof block>

function blocked({walls,dx,dy}:Block,x:number,y:number) {
  let inside=false
  for(const {x:a,y:b,wx,wy} of walls) {
    const ax=a-x,ay=b-y
    if((ay>0)!==(ay+wy>0) && ax>ay*wx/wy) inside=!inside
    const det=dx*wy-dy*wx
    if(Math.abs(det)<1e-10) continue
    const t=(ax*wy-ay*wx)/det
    if(t<0 || t>1) continue
    const v=(ax*dy-ay*dx)/det
    if(v>=0 && v<=1) return true
  }
  return inside
}

const side=50
const cell=(v:number)=>Math.max(0,Math.min(side-1,Math.floor(v/20)+side/2))

function buildGrid(outlines:Outline[]) {
  const blocks=outlines.map(block)
  const grid:Block[][]=Array.from({length:side*side},()=>[])
  function project([east,south,up]:Vector,scale:number) {
    for(const bucket of grid) bucket.length=0
    if(up<=0) return
    for(const b of blocks) {
      const height=b.estimated ? Math.round(b.h*scale*100)/100 : b.h
      b.dx=height*east/up
      b.dy=height*south/up
      b.x0=b.left-Math.max(0,b.dx)
      b.x1=b.right-Math.min(0,b.dx)
      b.y0=b.top-Math.max(0,b.dy)
      b.y1=b.bottom-Math.min(0,b.dy)
      const x1=cell(b.x1),y1=cell(b.y1)
      for(let y=cell(b.y0);y<=y1;y++)
        for(let x=cell(b.x0);x<=x1;x++) grid[y*side+x].push(b)
    }
  }
  function visible(x:number,y:number) {
    for(const b of grid[cell(y)*side+cell(x)]) {
      if(x<b.x0 || y<b.y0 || x>b.x1 || y>b.y1) continue
      if(blocked(b,x,y)) return false
    }
    return true
  }
  return {project,visible}
}

export function traceDay(city:City,date:string):Pick<City,'date'|'times'|'replay'> {
  if(!validDate(date)) throw new RangeError('Invalid calendar day')
  const grid=buildGrid(city.buildings)
  const covered=new Set(city.covered)
  const links=city.edges.map(([from,to,length],edge)=>{
    const [x,y]=city.nodes[from],[u,v]=city.nodes[to]
    const n=Math.ceil(length/1.25)
    const samples:Sample[]=Array.from({length:n},(_,i)=>{
      const k=(i+.5)/n
      return {x:x+k*(u-x),y:y+k*(v-y),events:[]}
    })
    return {length,samples,covered:covered.has(edge)}
  })
  const start=city.replay.start
  const times:City['times']=[]
  const sun:Vector[]=[]
  const changes=links.map(link=>link.samples.map(s=>s.events))
  for(let m=0;m<city.replay.sun.length;m++){
    const minute=start+m
    const v=sunVector(city.center,date,minute)
    const direction=v.map(n=>Math.round(n*1e8)/1e8) as Vector
    sun.push(direction)
    const snapshot=m%5===0 && minute<=1020
    function trace(link:typeof links[number],record:boolean) {
      if(link.covered) return link.length
      let hits=0
      for(const {x,y,events} of link.samples) {
        const lit=v[2]>0 && grid.visible(x,y)
        if(!lit) hits++
        if(record && lit!==(events.length%2===1)) events.push(m)
      }
      return Math.round(link.length*hits/link.samples.length*1000)/1000
    }
    grid.project(v,1)
    const shade:number[]=[]
    for(const link of links) {
      const metres=trace(link,true)
      if(snapshot) shade.push(metres)
    }
    if(!snapshot) continue
    const lit=city.benches.map(([x,y])=>Number(v[2]>0 && grid.visible(x,y)))
    function variant(scale:number) {
      grid.project(v,scale)
      const diff:Record<number,number>={}
      links.forEach((link,i)=>{
        const value=trace(link,false)
        if(value!==shade[i]) diff[i]=value
      })
      return diff
    }
    times.push({minute,sun:direction,shade,lit,lower:variant(.8),higher:variant(1.2)})
  }
  return {date,times,replay:{start,sun,changes}}
}
