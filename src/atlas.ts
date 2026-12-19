import type { City, MapProps, Point, Polygon } from './model'

// Orthographic camera facing north. Ground distances stay in metres up to the final projection.
export const TILT = .74
const HEIGHT = Math.sqrt(1 - TILT ** 2) / TILT
type Context = CanvasRenderingContext2D
export interface View { x: number, y: number, scale: number }

function line(points: Point[]) {
  const path = new Path2D()
  path.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i])
  return path
}

function footprint(rings: Polygon) {
  const path = new Path2D()
  for (const ring of rings) path.addPath(line(ring))
  return path
}

function wall(a: Point, b: Point, dx: number, dy: number) {
  const path = new Path2D()
  path.moveTo(...a)
  path.lineTo(...b)
  path.lineTo(b[0] + dx, b[1] + dy)
  path.lineTo(a[0] + dx, a[1] + dy)
  path.closePath()
  return path
}

const ROOFS = ['#f7edd6', '#fbf4e4', '#f4e4c6', '#f5ead2', '#f8eedb', '#f6e7d3']
const WALLS = ['#788788', '#929995', '#aba897', '#c3b49a', '#d7bf9e', '#e8cba0']
const LEAVES = ['#669173', '#89ae71', '#77a481', '#9eb86e']

function architecture(building: City['buildings'][number], id: number) {
  const { rings, h } = building
  const xs = rings[0].map(p => p[0]), ys = rings[0].map(p => p[1])
  const height = h * HEIGHT
  const walls = rings.flatMap((ring, hole) => {
    const area = ring.slice(1).reduce((sum, p, i) => sum + ring[i][0] * p[1] - ring[i][1] * p[0], 0)
    const orientation = Math.sign(area) * (hole ? -1 : 1)
    return ring.slice(1).flatMap((b, i) => {
      const a = ring[i]
      const dx = b[0] - a[0], dy = b[1] - a[1]
      // South-facing walls are the only ones visible to the camera.
      if (dx * orientation >= 0) return []
      const length = Math.hypot(dx, dy)
      const columns = new Path2D()
      const n = Math.round(length / 3.8)
      for (let j = 0; j < n; j++) {
        const x = a[0] + dx * (j + .5) / n
        const y = a[1] + dy * (j + .5) / n
        columns.moveTo(x, y - .7)
        columns.lineTo(x, y - height + 1.4)
      }
      return [{
        path: wall(a, b, 0, -height), columns,
        y: a[1] + b[1], nx: orientation * dy / length, ny: -orientation * dx / length,
      }]
    })
  }).sort((a, b) => a.y - b.y)
  return {
    building, walls, height, path: footprint(rings), color: ROOFS[id % ROOFS.length],
    left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...ys), front: Math.max(...ys),
  }
}

export function makeScene(city: City) {
  const buildings = city.buildings.map(architecture).sort((a, b) => a.front - b.front)
  // Group connected streets of equal width to keep their junctions continuous.
  const roads = new Map<string, { path: Path2D, width: number, kind: string }>()
  for (const { points, kind, width } of city.roads) {
    const key = kind + width
    if (!roads.has(key)) roads.set(key, { path: new Path2D(), width, kind })
    roads.get(key)!.path.addPath(line(points))
  }
  const parks = city.parks.map(footprint)
  const mask = document.createElement('canvas').getContext('2d')!
  // Printed stipple on the lawns. Keep it fixed in map space as the camera moves.
  const meadow = new Path2D()
  const trees = city.trees.slice()
  let seed = 117
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  parks.forEach((park, i) => {
    const xs = city.parks[i][0].map(p => p[0]), ys = city.parks[i][0].map(p => p[1])
    const x0 = Math.min(...xs), y0 = Math.min(...ys)
    const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
    for (let n = 0; n < w * h / 100; n++) {
      const x = sample() * w + x0, y = sample() * h + y0
      if (!mask.isPointInPath(park, x, y, 'evenodd')) continue
      meadow.moveTo(x, y)
      meadow.lineTo(x + 1.3, y - .5)
      if (sample() > .65) trees.push([x, y])
    }
  })
  return { buildings, roads: [...roads.values()], parks, trees, meadow, mask }
}
type Scene = ReturnType<typeof makeScene>

function stroke(c: Context, path: Path2D, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke(path)
}

function ground(c: Context, scene: Scene) {
  c.fillStyle = '#e5dfcc'
  c.fillRect(-4000, -4000, 8000, 8000)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.fillStyle = '#b6ce98'
  for (const park of scene.parks) {
    stroke(c, park, '#98b68b', 2)
    c.fill(park, 'evenodd')
  }
  stroke(c, scene.meadow, '#7ca576a8', .85)
  for (const { path, width, kind } of scene.roads) {
    if (kind !== 'walk') stroke(c, path, '#c5c1af', width + 1.3)
  }
  for (const { path, width, kind } of scene.roads) {
    if (kind !== 'walk') stroke(c, path, '#fffbef', width)
  }
  c.setLineDash([3, 3])
  for (const { path, kind } of scene.roads) {
    if (kind === 'major') stroke(c, path, '#d4cebd', .65)
  }
  c.setLineDash([])
  for (const { path, width, kind } of scene.roads) {
    if (kind !== 'walk') continue
    stroke(c, path, '#b7ae9950', width + .65)
    stroke(c, path, '#fcf7df', width)
  }
  scene.trees.forEach(([x, y], i) => {
    const radius = 2 + (i % 8) / 4
    c.fillStyle = '#35483c32'
    c.beginPath()
    c.ellipse(x - .8, y, radius * 1.2, radius, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = LEAVES[i % LEAVES.length]
    c.beginPath()
    c.ellipse(x, y - radius, radius, radius / TILT, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#e8f9be49'
    c.beginPath()
    c.arc(x + radius * .25, y - radius * 1.4, radius * .62, 0, Math.PI * 2)
    c.fill()
  })
}

// Union each elevated outline with the quadrilaterals swept by its edges.
// Composite the resulting silhouette once, so overlapping shadows never stack.
function shade(c: Context, scene: Scene, sun: City['times'][number]['sun']) {
  const m = scene.mask
  if (m.canvas.width !== c.canvas.width || m.canvas.height !== c.canvas.height) {
    m.canvas.width = c.canvas.width
    m.canvas.height = c.canvas.height
  }
  m.resetTransform()
  m.clearRect(0, 0, m.canvas.width, m.canvas.height)
  m.setTransform(c.getTransform())
  m.fillStyle = '#334c6d'
  for (const { building: { rings, h }, path } of scene.buildings) {
    const dx = -sun[0] * h / sun[2], dy = -sun[1] * h / sun[2]
    m.save()
    m.translate(dx, dy)
    m.fill(path, 'evenodd')
    m.restore()
    m.fill(path, 'evenodd')
    m.beginPath()
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        let a = ring[i - 1], b = ring[i]
        // Use a consistent winding so the sides union, including across holes.
        if ((b[0] - a[0]) * dy < (b[1] - a[1]) * dx) [a, b] = [b, a]
        m.moveTo(...a)
        m.lineTo(...b)
        m.lineTo(b[0] + dx, b[1] + dy)
        m.lineTo(a[0] + dx, a[1] + dy)
        m.closePath()
      }
    }
    m.fill()
  }
  c.save()
  c.resetTransform()
  c.globalAlpha = .45
  c.drawImage(m.canvas, 0, 0)
  c.restore()
}

function blocks(c: Context, scene: Scene, sun: City['times'][number]['sun'], scale: number) {
  const { a, d, e, f } = c.getTransform()
  for (const block of scene.buildings) {
    const { left, right, back, front, height, walls, path, color } = block
    if (right * a + e < 0 || left * a + e > c.canvas.width ||
        front * d + f < 0 || (back - height) * d + f > c.canvas.height) continue
    stroke(c, path, '#473e3036', 2)
    for (const face of walls) {
      const light = face.nx * sun[0] + face.ny * sun[1]
      const tone = Math.max(0, Math.min(WALLS.length - 1, Math.round(2 + light * 3)))
      c.fillStyle = WALLS[tone]
      stroke(c, face.path, WALLS[tone], .45)
      c.fill(face.path)
      if (scale > .95) stroke(c, face.columns, '#302d324c', Math.max(.3, face.ny * 1.35))
    }
    c.save()
    c.translate(0, -height)
    stroke(c, path, '#59626096', 1.25)
    c.fillStyle = color
    c.fill(path, 'evenodd')
    if (scale > .95) {
      c.clip(path, 'evenodd')
      stroke(c, path, '#c8b99d99', 3.6)
      stroke(c, path, '#fffff6', 2)
    }
    c.restore()
  }
}

export function project([x, y]: Point, view: View): Point {
  return [x * view.scale + view.x, y * view.scale * TILT + view.y]
}

function route(c: Context, points: Point[], sunny: boolean, selected: boolean, width: number) {
  const path = line(points)
  const ink = '#173c43'
  stroke(c, path, '#fffcf2ef', width + 3)
  if (!sunny && !selected) c.setLineDash([.5, width + 3])
  stroke(c, path, sunny ? '#56391d' : ink, width)
  c.setLineDash([])
  if (sunny) stroke(c, path, '#ffb314', width - 3.5)
  if (!selected) return
  let traveled = 0, next = 46
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]
    const dx = points[i][0] - x, dy = points[i][1] - y
    const length = Math.hypot(dx, dy)
    while (next < traveled + length) {
      c.save()
      const part = (next - traveled) / length
      c.translate(x + dx * part, y + dy * part)
      c.rotate(Math.atan2(dy, dx))
      c.beginPath()
      c.moveTo(-2, -2.3)
      c.lineTo(1, 0)
      c.lineTo(-2, 2.3)
      c.strokeStyle = sunny ? '#56391d' : '#fffcf2'
      c.lineWidth = 1.8
      c.stroke()
      c.restore()
      next += 84
    }
    traveled += length
  }
}

export function paint(canvas: HTMLCanvasElement, props: MapProps, scene: Scene, view: View) {
  const c = canvas.getContext('2d')!
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  c.setTransform(view.scale * ratio, 0, 0, view.scale * ratio * TILT, view.x * ratio, view.y * ratio)
  const sun = props.city.times[props.step].sun
  ground(c, scene)
  shade(c, scene, sun)
  blocks(c, scene, sun, view.scale)
  c.resetTransform()
  const warmth = Math.max(0, .64 - sun[2])
  c.fillStyle = 'rgba(246,135,52,' + warmth * .3 + ')'
  c.fillRect(0, 0, width, height)
  c.scale(ratio, ratio)
  if (props.showBenches) return
  const { active, routes } = props
  const other = active === 'sunny' ? 'shortest' : 'sunny'
  const size = canvas.clientWidth < 740 ? 8 : 11
  route(c, routes[other].points.map(p => project(p, view)), other === 'sunny', false, size - 3)
  route(c, routes[active].points.map(p => project(p, view)), active === 'sunny', true, size)
}
