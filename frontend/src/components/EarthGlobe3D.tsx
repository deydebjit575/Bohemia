import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createEarthTextures, latLonToSphereVec } from '../utils/earthTextures'

const EARTH_RADIUS = 1.65

interface OrbitConfig {
  a: number
  b: number
  tiltX: number
  tiltZ: number
  speed: number
  phase: number
  accent: number
}

const SATELLITE_ORBITS: OrbitConfig[] = [
  // Sentinel-like sun-synchronous high-inclination circular orbit
  { a: 2.16, b: 2.16, tiltX: 1.28, tiltZ: 0.35, speed: 0.42, phase: 0.4, accent: 0x20c9c3 },
  // Medium-inclination elliptical environmental monitoring orbit
  { a: 2.52, b: 2.14, tiltX: 0.48, tiltZ: -0.45, speed: 0.28, phase: 2.4, accent: 0x75b989 },
  // Low-inclination cross-equatorial telemetry orbit
  { a: 2.36, b: 2.36, tiltX: -0.62, tiltZ: 0.25, speed: 0.20, phase: 4.5, accent: 0xf2b65d },
]

// Geographical monitoring beacons [lat, lon, hexColor]
const OBSERVATION_POINTS: Array<[number, number, number]> = [
  [22.57, 88.36, 0x20c9c3],   // Kolkata / West Bengal
  [26.65, 89.58, 0x75b989],   // Buxa / Sub-Himalaya
  [11.68, 76.13, 0x75b989],   // Western Ghats
  [-3.46, -62.21, 0x75b989],  // Amazon Basin
  [-0.78, 23.65, 0x75b989],   // Congo Basin
  [1.55, 114.2, 0x20c9c3],    // Borneo
]

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    )
  } catch {
    return false
  }
}

function createSatelliteMesh(accentHex: number): THREE.Group {
  const sat = new THREE.Group()

  const busMat = new THREE.MeshStandardMaterial({
    color: 0xd4a94f,
    metalness: 0.78,
    roughness: 0.28,
  })
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.25,
  })
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x102c46,
    emissive: 0x123b3a,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.22,
  })
  const sensorMat = new THREE.MeshBasicMaterial({ color: accentHex })

  // Spacecraft main bus
  const bus = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.095), busMat)
  sat.add(bus)

  // Nadir optical payload cylinder facing +Z (aligned via lookAt toward Earth)
  const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.042, 12), frameMat)
  optic.rotation.x = Math.PI / 2
  optic.position.z = 0.065
  sat.add(optic)

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 12), sensorMat)
  lens.position.z = 0.087
  sat.add(lens)

  // Solar array boom and photovoltaic wings
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.44, 8), frameMat)
  boom.rotation.z = Math.PI / 2
  sat.add(boom)

  const wingGeo = new THREE.BoxGeometry(0.165, 0.006, 0.064)
  const leftWing = new THREE.Mesh(wingGeo, panelMat)
  leftWing.position.x = -0.14
  sat.add(leftWing)

  const rightWing = new THREE.Mesh(wingGeo, panelMat)
  rightWing.position.x = 0.14
  sat.add(rightWing)

  // Top telemetry antenna
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.016, 12, 1, true), frameMat)
  dish.position.y = 0.046
  dish.rotation.x = Math.PI
  sat.add(dish)

  return sat
}

function createGreatCircleArc(
  start: THREE.Vector3,
  end: THREE.Vector3,
  colorHex: number,
  altitudeBoost = 0.30
): THREE.Line {
  const mid = start.clone().add(end).multiplyScalar(0.5)
  mid.normalize().multiplyScalar(EARTH_RADIUS + altitudeBoost)
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end)
  const pts = curve.getPoints(36)
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.42,
  })
  return new THREE.Line(geo, mat)
}

export const EarthGlobe3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [webglOk, setWebglOk] = useState<boolean>(() => isWebGLSupported())

  useEffect(() => {
    const container = mountRef.current
    if (!container || !webglOk) return

    let width = container.clientWidth || 520
    let height = container.clientHeight || 500

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglOk(false)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100)
    camera.position.set(0, 0.12, 6.2)

    // Lighting: Realistic directional Sun + cool limb fill + subtle dark ambient
    const sunDirection = new THREE.Vector3(6.0, 2.6, 4.4).normalize()
    const sunLight = new THREE.DirectionalLight(0xfff7ea, 2.65)
    sunLight.position.copy(sunDirection).multiplyScalar(12)
    scene.add(sunLight)

    const rimLight = new THREE.DirectionalLight(0x20c9c3, 0.42)
    rimLight.position.set(-6, -2.5, -5)
    scene.add(rimLight)

    const ambientLight = new THREE.AmbientLight(0x1f364d, 0.36)
    scene.add(ambientLight)

    // Subtle deep-space starfield backdrop
    const starCount = 260
    const starPos = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const r = 16 + (i % 10)
      const theta = ((i * 137.5) % 360) * (Math.PI / 180)
      const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount))
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      starPos[i * 3 + 1] = r * Math.cos(phi)
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const starMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.055,
      transparent: true,
      opacity: 0.48,
    })
    scene.add(new THREE.Points(starGeo, starMat))

    // Outer rig for mouse-responsive subtle parallax
    const parallaxRig = new THREE.Group()
    scene.add(parallaxRig)

    // Tilted Earth axis group
    const axialTiltGroup = new THREE.Group()
    axialTiltGroup.rotation.z = THREE.MathUtils.degToRad(15)
    parallaxRig.add(axialTiltGroup)

    // Rotating Earth body (initial yaw places India / Indian Ocean / Eurasia front-and-center)
    const earthGroup = new THREE.Group()
    earthGroup.rotation.y = 2.95
    earthGroup.rotation.x = 0.24
    axialTiltGroup.add(earthGroup)

    // Load real NASA Earth Observatory / Blue Marble textures with fallback
    const fallbackTex = createEarthTextures()
    const loader = new THREE.TextureLoader()
    const loadedTextures: THREE.Texture[] = []

    const loadTex = (url: string, srgb: boolean, fallback: THREE.Texture) => {
      const tex = loader.load(
        url,
        (t) => {
          t.anisotropy = 8
          t.needsUpdate = true
        },
        undefined,
        () => {
          // Keep fallback if texture fails
          if (url.includes('atmos')) earthMat.map = fallback
          if (url.includes('normal')) earthMat.normalMap = null
          if (url.includes('specular')) earthMat.specularMap = fallback
          if (url.includes('clouds')) cloudMat.map = fallback
          earthMat.needsUpdate = true
          cloudMat.needsUpdate = true
        }
      )
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace
      loadedTextures.push(tex)
      return tex
    }

    const dayMap = loadTex('/textures/earth_atmos_2048.jpg', true, fallbackTex.dayMap)
    const normalMap = loadTex('/textures/earth_normal_2048.jpg', false, fallbackTex.bumpMap)
    const specularMap = loadTex('/textures/earth_specular_2048.jpg', false, fallbackTex.roughnessMap)
    const nightMap = loadTex('/textures/earth_lights_2048.png', true, fallbackTex.nightMap)
    const cloudMap = loadTex('/textures/earth_clouds_1024.png', true, fallbackTex.cloudMap)

    // Earth Surface with realistic ocean specular glint + subtle night-side city lights
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64)
    const earthMat = new THREE.MeshPhongMaterial({
      map: dayMap,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      specularMap,
      specular: new THREE.Color(0x4b83a8),
      shininess: 22,
    })

    earthMat.onBeforeCompile = (shader) => {
      shader.uniforms.uNightMap = { value: nightMap }
      shader.uniforms.uSunDir = { value: sunDirection }
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldNormalCustom;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWorldNormalCustom = normalize(mat3(modelMatrix) * normal);`
        )

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uNightMap;
           uniform vec3 uSunDir;
           varying vec3 vWorldNormalCustom;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float sunDot = dot(normalize(vWorldNormalCustom), normalize(uSunDir));
           float nightFactor = smoothstep(0.16, -0.22, sunDot);
           vec3 cityLights = texture2D(uNightMap, vMapUv).rgb * nightFactor * 0.88;
           totalEmissiveRadiance += cityLights;`
        )
    }

    const earthMesh = new THREE.Mesh(earthGeo, earthMat)
    earthGroup.add(earthMesh)

    // Real Semi-Transparent Cloud Layer
    const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.014, 48, 48)
    const cloudMat = new THREE.MeshLambertMaterial({
      map: cloudMap,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat)
    earthGroup.add(cloudMesh)

    // Controlled Atmospheric Horizon Scattering Halo
    const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.068, 48, 48)
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x38bdf8) },
        uCyan: { value: new THREE.Color(0x20c9c3) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uCyan;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(vNormal, normalize(vViewPos))), 3.6);
          vec3 col = mix(uColor, uCyan, 0.35);
          gl_FragColor = vec4(col, fresnel * 0.44);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    })
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat)
    earthGroup.add(atmoMesh)

    // Geographical Observation Beacons & Fine Connection Arcs (rotate with Earth)
    const beaconGeo = new THREE.SphereGeometry(0.024, 12, 12)
    const ringGeo = new THREE.RingGeometry(0.034, 0.048, 20)
    const pulseRings: THREE.Mesh[] = []
    const beaconPositions: THREE.Vector3[] = []

    OBSERVATION_POINTS.forEach(([lat, lon, hex]) => {
      const pos = latLonToSphereVec(lat, lon, EARTH_RADIUS * 1.008)
      beaconPositions.push(pos)

      const dot = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: hex }))
      dot.position.copy(pos)
      earthGroup.add(dot)

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: hex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        })
      )
      ring.position.copy(pos.clone().multiplyScalar(1.003))
      ring.lookAt(pos.clone().multiplyScalar(2))
      earthGroup.add(ring)
      pulseRings.push(ring)
    })

    const arcPairs: Array<[number, number, number]> = [
      [0, 1, 0x20c9c3],
      [0, 2, 0x75b989],
      [0, 5, 0x20c9c3],
      [3, 4, 0x75b989],
      [1, 4, 0x20c9c3],
    ]
    arcPairs.forEach(([i, j, col]) => {
      const arc = createGreatCircleArc(beaconPositions[i], beaconPositions[j], col, 0.28)
      earthGroup.add(arc)
    })

    // Subtle scanning sweep arc
    const sweepGeo = new THREE.RingGeometry(
      EARTH_RADIUS * 1.11,
      EARTH_RADIUS * 1.124,
      48,
      1,
      0,
      Math.PI * 0.45
    )
    const sweepMat = new THREE.MeshBasicMaterial({
      color: 0x20c9c3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.26,
    })
    const sweepArc = new THREE.Mesh(sweepGeo, sweepMat)
    sweepArc.rotation.x = Math.PI / 2.2
    parallaxRig.add(sweepArc)

    // 3 Orbiting Satellites + Orbital Path Rings
    const orbitSatellites: Array<{
      pivot: THREE.Group
      sat: THREE.Group
      cfg: OrbitConfig
    }> = []

    SATELLITE_ORBITS.forEach((cfg) => {
      const orbitPivot = new THREE.Group()
      orbitPivot.rotation.x = cfg.tiltX
      orbitPivot.rotation.z = cfg.tiltZ
      parallaxRig.add(orbitPivot)

      const curvePts: THREE.Vector3[] = []
      const segments = 96
      for (let i = 0; i <= segments; i++) {
        const t = (i / segments) * Math.PI * 2
        curvePts.push(new THREE.Vector3(Math.cos(t) * cfg.a, 0, Math.sin(t) * cfg.b))
      }
      const pathGeo = new THREE.BufferGeometry().setFromPoints(curvePts)
      const pathMat = new THREE.LineBasicMaterial({
        color: cfg.accent,
        transparent: true,
        opacity: 0.22,
      })
      orbitPivot.add(new THREE.Line(pathGeo, pathMat))

      const sat = createSatelliteMesh(cfg.accent)
      orbitPivot.add(sat)
      orbitSatellites.push({ pivot: orbitPivot, sat, cfg })
    })

    // Mouse Parallax Tracking
    let targetMouseX = 0
    let targetMouseY = 0
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2
      targetMouseX = THREE.MathUtils.clamp(nx, -1, 1)
      targetMouseY = THREE.MathUtils.clamp(ny, -1, 1)
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })

    // ResizeObserver for crisp responsiveness
    const handleResize = () => {
      if (!container) return
      width = container.clientWidth || 520
      height = container.clientHeight || 500
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    const resizeObs = new ResizeObserver(handleResize)
    resizeObs.observe(container)

    // Visibility & IntersectionObserver optimization
    let isVisible = true
    let isTabActive = !document.hidden
    let rafId = 0
    let lastTime = performance.now()
    let elapsed = 0

    const animate = (now: number) => {
      if (!isVisible || !isTabActive) {
        rafId = 0
        return
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      elapsed += dt

      earthGroup.rotation.y += dt * 0.072
      cloudMesh.rotation.y += dt * 0.022
      sweepArc.rotation.z += dt * 0.32

      parallaxRig.rotation.y += (targetMouseX * 0.14 - parallaxRig.rotation.y) * 0.05
      parallaxRig.rotation.x += (targetMouseY * 0.09 - parallaxRig.rotation.x) * 0.05

      pulseRings.forEach((ring, idx) => {
        const s = 1 + 0.35 * Math.sin(elapsed * 2.2 + idx * 1.1)
        ring.scale.set(s, s, 1)
      })

      const originWorld = new THREE.Vector3(0, 0, 0)
      parallaxRig.getWorldPosition(originWorld)
      orbitSatellites.forEach(({ sat, cfg }) => {
        const angle = cfg.phase + elapsed * cfg.speed
        sat.position.set(Math.cos(angle) * cfg.a, 0, Math.sin(angle) * cfg.b)
        sat.lookAt(originWorld)
      })

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }

    const syncLoop = () => {
      if (isVisible && isTabActive && !rafId) {
        lastTime = performance.now()
        rafId = requestAnimationFrame(animate)
      }
    }

    const interObs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true
        syncLoop()
      },
      { threshold: 0.05 }
    )
    interObs.observe(container)

    const handleVis = () => {
      isTabActive = !document.hidden
      syncLoop()
    }
    document.addEventListener('visibilitychange', handleVis)

    syncLoop()

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('visibilitychange', handleVis)
      interObs.disconnect()
      resizeObs.disconnect()

      scene.traverse((obj) => {
        if ((obj as any).geometry) (obj as any).geometry.dispose()
        if ((obj as any).material) {
          const m = (obj as any).material
          if (Array.isArray(m)) m.forEach((x) => x.dispose())
          else m.dispose()
        }
      })
      Object.values(fallbackTex).forEach((t) => t.dispose())
      loadedTextures.forEach((t) => t.dispose())
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [webglOk])

  return (
    <div className="relative flex h-[390px] w-full items-center justify-center sm:h-[460px] lg:h-[520px]">
      <div className="pointer-events-none absolute inset-10 rounded-full bg-[#20C9C3]/10 blur-3xl" />

      {webglOk ? (
        <div
          ref={mountRef}
          className="relative z-10 h-full w-full"
          aria-label="Interactive 3D Earth with orbiting satellites"
        />
      ) : (
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <svg viewBox="0 0 360 360" className="h-80 w-80">
            <circle cx="180" cy="180" r="112" fill="#0B1724" stroke="#20C9C3" strokeWidth="1.5" />
            <path
              d="M130 120 Q170 100 215 135 T230 200 Q190 235 155 210 Q120 170 130 120 Z"
              fill="#75B989"
              fillOpacity="0.28"
              stroke="#75B989"
              strokeWidth="1.2"
            />
            <ellipse
              cx="180"
              cy="180"
              rx="156"
              ry="52"
              transform="rotate(-24 180 180)"
              fill="none"
              stroke="#20C9C3"
              strokeDasharray="4 4"
              strokeOpacity="0.5"
            />
            <circle cx="290" cy="130" r="5" fill="#20C9C3" />
          </svg>
        </div>
      )}

      {/* Subtle Floating Scientific Labels */}
      <div className="pointer-events-none absolute top-6 left-3 z-20 hidden rounded-full border border-[#20C9C3]/30 bg-[#0B1724]/85 px-3 py-1 font-mono text-[11px] text-[#20C9C3] backdrop-blur sm:flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[#20C9C3]" />
        Earth Observation
      </div>

      <div className="pointer-events-none absolute top-16 right-2 z-20 hidden rounded-full border border-[#A7B8B5]/25 bg-[#0B1724]/85 px-3 py-1 font-mono text-[11px] text-[#F1F5F3] backdrop-blur sm:flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F2B65D]" />
        Satellite Monitoring
      </div>

      <div className="pointer-events-none absolute bottom-7 left-6 z-20 hidden rounded-full border border-[#75B989]/35 bg-[#123B3A]/85 px-3 py-1 font-mono text-[11px] text-[#75B989] backdrop-blur sm:flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[#75B989]" />
        Environmental Intelligence
      </div>
    </div>
  )
}
