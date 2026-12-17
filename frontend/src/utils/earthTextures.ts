import * as THREE from 'three'

// Simplified geographic coastline polygons [lon, lat] for realistic equirectangular Earth synthesis
const CONTINENT_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 66], [-162, 70], [-140, 70], [-125, 71], [-110, 73], [-95, 72], [-80, 68],
    [-64, 62], [-55, 52], [-66, 45], [-70, 42], [-75, 36], [-81, 30], [-82, 25],
    [-88, 30], [-97, 26], [-96, 19], [-88, 21], [-83, 10], [-78, 8], [-85, 11],
    [-93, 15], [-105, 20], [-110, 24], [-117, 32], [-124, 41], [-125, 49], [-135, 57],
    [-152, 60], [-165, 56], [-168, 66],
  ],
  // Greenland
  [
    [-72, 77], [-50, 82], [-20, 81], [-18, 71], [-38, 65], [-44, 60], [-53, 66], [-64, 74], [-72, 77],
  ],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14], [-41, -22],
    [-48, -28], [-54, -34], [-63, -41], [-67, -50], [-68, -55], [-74, -52], [-74, -42],
    [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-79, 2], [-78, 9],
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [15, 32], [32, 31], [35, 26], [43, 12],
    [51, 12], [47, 2], [40, -10], [35, -24], [28, -33], [18, -35], [15, -26], [12, -16],
    [9, 4], [2, 6], [-8, 5], [-15, 11], [-17, 15],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -18], [44, -25]],
  // Europe & Scandinavia
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [9, 57], [5, 61],
    [14, 68], [28, 71], [40, 68], [60, 70], [60, 52], [46, 44], [38, 45], [29, 41],
    [23, 38], [18, 40], [15, 38], [12, 44], [7, 44], [3, 42], [-5, 36], [-9, 37],
  ],
  // Great Britain & Ireland
  [[-6, 50], [-5, 58], [-2, 58], [1, 53], [1, 51], [-6, 50]],
  // Eurasia & India & Southeast Asia
  [
    [28, 41], [36, 37], [35, 31], [36, 28], [44, 13], [55, 17], [59, 22], [56, 26],
    [62, 25], [68, 24], [72, 21], [77, 8], [80, 14], [85, 19], [89, 22], [92, 21],
    [96, 16], [100, 13], [104, 2], [105, 10], [109, 13], [108, 21], [116, 23], [122, 31],
    [120, 38], [126, 38], [129, 35], [134, 44], [141, 53], [160, 60], [176, 66], [170, 70],
    [135, 72], [104, 77], [75, 73], [60, 70], [58, 52], [44, 43], [28, 41],
  ],
  // Sri Lanka
  [[80, 9], [81.8, 7.5], [80.6, 6.0], [79.8, 7.5], [80, 9]],
  // Japan
  [[130, 32], [136, 34], [141, 38], [145, 44], [140, 42], [135, 36], [130, 32]],
  // Sumatra & Java
  [[95, 5], [105, -6], [114, -8], [105, -7], [98, 2], [95, 5]],
  // Borneo
  [[109, 2], [117, 6], [118, 0], [114, -3], [109, 0], [109, 2]],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18], [153, -27],
    [150, -37], [141, -38], [135, -35], [128, -32], [116, -34], [114, -26], [114, -22],
  ],
  // New Zealand
  [[167, -46], [173, -41], [178, -37], [174, -42], [167, -46]],
  // Antarctica
  [
    [-180, -72], [-120, -74], [-60, -65], [-30, -74], [30, -70], [90, -68], [150, -71], [180, -72],
    [180, -90], [-180, -90], [-180, -72],
  ],
]

// Major metropolitan clusters [lon, lat, radiusPx, intensity] for subtle night-side city lights
const NIGHT_CITY_CLUSTERS: Array<[number, number, number, number]> = [
  [88.36, 22.57, 11, 0.95],  // Kolkata / West Bengal
  [77.21, 28.61, 12, 0.95],  // Delhi NCR
  [72.87, 19.07, 10, 0.90],  // Mumbai
  [77.59, 12.97, 9, 0.85],   // Bengaluru
  [80.27, 13.08, 8, 0.82],   // Chennai
  [90.41, 23.81, 8, 0.80],   // Dhaka
  [121.47, 31.23, 14, 0.95], // Shanghai / Yangtze
  [116.40, 39.90, 12, 0.90], // Beijing
  [113.26, 23.12, 11, 0.90], // Pearl River Delta
  [139.69, 35.68, 12, 0.95], // Tokyo
  [126.97, 37.56, 9, 0.85],  // Seoul
  [106.84, -6.20, 9, 0.82],  // Jakarta
  [100.50, 13.75, 8, 0.80],  // Bangkok
  [55.27, 25.20, 9, 0.85],   // Dubai
  [31.23, 30.04, 10, 0.90],  // Cairo / Nile
  [2.35, 48.85, 13, 0.92],   // Paris / W. Europe
  [-0.12, 51.50, 11, 0.92],  // London
  [13.40, 52.52, 11, 0.85],  // Central Europe
  [37.61, 55.75, 10, 0.85],  // Moscow
  [-74.00, 40.71, 14, 0.95], // US East Coast
  [-87.62, 41.87, 11, 0.85], // Great Lakes
  [-118.24, 34.05, 11, 0.90],// California
  [-46.63, -23.55, 10, 0.88],// Sao Paulo / Rio
  [-58.38, -34.60, 8, 0.82], // Buenos Aires
  [28.04, -26.20, 8, 0.78],  // Johannesburg
  [151.20, -33.86, 8, 0.82], // Sydney
]

function lonLatToXY(lon: number, lat: number, w: number, h: number): [number, number] {
  const x = ((lon + 180) / 360) * w
  const y = ((90 - lat) / 180) * h
  return [x, y]
}

function drawPolygons(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.beginPath()
  for (const poly of CONTINENT_POLYGONS) {
    poly.forEach(([lon, lat], idx) => {
      const [x, y] = lonLatToXY(lon, lat, w, h)
      if (idx === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
  }
}

export interface EarthTextureBundle {
  dayMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  nightMap: THREE.CanvasTexture
  cloudMap: THREE.CanvasTexture
}

export function createEarthTextures(): EarthTextureBundle {
  const W = 1024
  const H = 512

  // 1. Day Albedo Map
  const dayCanvas = document.createElement('canvas')
  dayCanvas.width = W
  dayCanvas.height = H
  const dCtx = dayCanvas.getContext('2d')!

  // Deep Midnight Earth ocean gradient
  const oceanGrad = dCtx.createLinearGradient(0, 0, 0, H)
  oceanGrad.addColorStop(0.0, '#1B354B')
  oceanGrad.addColorStop(0.15, '#0B1D30')
  oceanGrad.addColorStop(0.5, '#091A2E')
  oceanGrad.addColorStop(0.85, '#0B1D30')
  oceanGrad.addColorStop(1.0, '#1A3044')
  dCtx.fillStyle = oceanGrad
  dCtx.fillRect(0, 0, W, H)

  // Subtle bathymetry bands & lat/lon scientific grid
  dCtx.strokeStyle = 'rgba(32, 201, 195, 0.08)'
  dCtx.lineWidth = 0.7
  for (let lon = -150; lon <= 150; lon += 30) {
    const [x] = lonLatToXY(lon, 0, W, H)
    dCtx.beginPath()
    dCtx.moveTo(x, 0)
    dCtx.lineTo(x, H)
    dCtx.stroke()
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const [, y] = lonLatToXY(0, lat, W, H)
    dCtx.beginPath()
    dCtx.moveTo(0, y)
    dCtx.lineTo(W, y)
    dCtx.stroke()
  }

  // Continental shelf cyan-teal halo
  dCtx.save()
  drawPolygons(dCtx, W, H)
  dCtx.strokeStyle = 'rgba(32, 201, 195, 0.25)'
  dCtx.lineWidth = 5
  dCtx.stroke()
  dCtx.restore()

  // Clip to continents and paint realistic latitude-based biome shading
  dCtx.save()
  drawPolygons(dCtx, W, H)
  dCtx.clip()

  const landGrad = dCtx.createLinearGradient(0, 0, 0, H)
  landGrad.addColorStop(0.0, '#CBD5E1')   // Arctic ice
  landGrad.addColorStop(0.14, '#365848')  // Boreal forest
  landGrad.addColorStop(0.30, '#4E6B53')  // Temperate
  landGrad.addColorStop(0.42, '#5F6950')  // Subtropical / arid belt
  landGrad.addColorStop(0.52, '#3C6E4F')  // Equatorial rainforest
  landGrad.addColorStop(0.65, '#4A6E52')  // Southern savanna
  landGrad.addColorStop(0.84, '#475D54')  // Southern temperate
  landGrad.addColorStop(0.90, '#D8E2EC')  // Antarctica ice sheet
  landGrad.addColorStop(1.0, '#E2E8F0')
  dCtx.fillStyle = landGrad
  dCtx.fillRect(0, 0, W, H)

  // Deterministic terrain mottling for natural continental texture
  for (let i = 0; i < 950; i++) {
    const px = ((i * 733) % W)
    const py = ((i * 419) % H)
    const r = 6 + (i % 22)
    const isForest = i % 3 !== 0
    dCtx.fillStyle = isForest ? 'rgba(117, 185, 137, 0.14)' : 'rgba(24, 42, 56, 0.18)'
    dCtx.beginPath()
    dCtx.arc(px, py, r, 0, Math.PI * 2)
    dCtx.fill()
  }
  dCtx.restore()

  // Crisp subtle coastline outline
  drawPolygons(dCtx, W, H)
  dCtx.strokeStyle = 'rgba(117, 185, 137, 0.42)'
  dCtx.lineWidth = 1.0
  dCtx.stroke()

  // 2. Bump Map (elevation relief on continents)
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bCtx = bumpCanvas.getContext('2d')!
  bCtx.fillStyle = '#181818'
  bCtx.fillRect(0, 0, W, H)
  bCtx.save()
  drawPolygons(bCtx, W, H)
  bCtx.fillStyle = '#686868'
  bCtx.fill()
  bCtx.clip()
  for (let i = 0; i < 400; i++) {
    const px = (i * 547) % W
    const py = (i * 313) % H
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(80,80,80,0.2)'
    bCtx.beginPath()
    bCtx.arc(px, py, 8 + (i % 18), 0, Math.PI * 2)
    bCtx.fill()
  }
  bCtx.restore()

  // 3. Roughness Map (glossy oceans vs matte land)
  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = W
  roughCanvas.height = H
  const rCtx = roughCanvas.getContext('2d')!
  rCtx.fillStyle = '#484848' // Oceans: smoother specular glint
  rCtx.fillRect(0, 0, W, H)
  drawPolygons(rCtx, W, H)
  rCtx.fillStyle = '#DCDCDC' // Land: matte diffuse
  rCtx.fill()

  // 4. Night-side City Lights Map
  const nightCanvas = document.createElement('canvas')
  nightCanvas.width = W
  nightCanvas.height = H
  const nCtx = nightCanvas.getContext('2d')!
  nCtx.fillStyle = '#000000'
  nCtx.fillRect(0, 0, W, H)
  for (const [lon, lat, rad, alpha] of NIGHT_CITY_CLUSTERS) {
    const [cx, cy] = lonLatToXY(lon, lat, W, H)
    const g = nCtx.createRadialGradient(cx, cy, 0.5, cx, cy, rad)
    g.addColorStop(0, `rgba(255, 224, 155, ${alpha})`)
    g.addColorStop(0.45, `rgba(242, 182, 93, ${alpha * 0.45})`)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    nCtx.fillStyle = g
    nCtx.beginPath()
    nCtx.arc(cx, cy, rad, 0, Math.PI * 2)
    nCtx.fill()
  }

  // 5. Atmospheric Cloud Map (soft semi-transparent cloud bands)
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = W
  cloudCanvas.height = H
  const cCtx = cloudCanvas.getContext('2d')!
  cCtx.clearRect(0, 0, W, H)
  for (let i = 0; i < 240; i++) {
    const px = (i * 617) % W
    const py = 36 + ((i * 271) % (H - 72))
    const rx = 22 + (i % 55)
    const ry = 6 + (i % 14)
    const g = cCtx.createRadialGradient(px, py, 1, px, py, rx)
    g.addColorStop(0, 'rgba(241, 245, 243, 0.24)')
    g.addColorStop(0.6, 'rgba(203, 225, 232, 0.10)')
    g.addColorStop(1, 'rgba(241, 245, 243, 0)')
    cCtx.save()
    cCtx.translate(px, py)
    cCtx.scale(1, ry / rx)
    cCtx.fillStyle = g
    cCtx.beginPath()
    cCtx.arc(0, 0, rx, 0, Math.PI * 2)
    cCtx.fill()
    cCtx.restore()
  }

  const makeTex = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.anisotropy = 4
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }

  return {
    dayMap: makeTex(dayCanvas, true),
    bumpMap: makeTex(bumpCanvas),
    roughnessMap: makeTex(roughCanvas),
    nightMap: makeTex(nightCanvas, true),
    cloudMap: makeTex(cloudCanvas, true),
  }
}

export function latLonToSphereVec(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  const x = -radius * Math.sin(phi) * Math.cos(theta)
  const z = radius * Math.sin(phi) * Math.sin(theta)
  const y = radius * Math.cos(phi)
  return new THREE.Vector3(x, y, z)
}
