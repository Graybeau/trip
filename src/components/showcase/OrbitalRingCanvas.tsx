import { useEffect, useRef, type MutableRefObject } from 'react'
import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from 'ogl'
import { ORBITAL_RINGS, SHOWCASE_IMAGES } from '@/data/showcase'
import { getShowcaseScrollSnapshot, useShowcaseTheme } from './showcaseStore'

const DEG_TO_RAD = Math.PI / 180

const VERTEX_SHADER = /* glsl */ `
attribute vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uQuadSize;

varying vec2 vLocal;
varying vec2 vWorld;

void main() {
  vLocal = position.xy * uQuadSize;
  vec4 world = modelMatrix * vec4(vLocal, 0.0, 1.0);
  vWorld = world.xy;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uMap;
uniform float uHasMap;
uniform vec2 uTileHalf;
uniform float uRadius;
uniform vec2 uImgCenter;
uniform float uImgSize;
uniform vec2 uUvScale;
uniform vec4 uBorder;
uniform vec4 uFade;
uniform vec2 uBottomFade;

varying vec2 vLocal;
varying vec2 vWorld;

float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float d = sdRoundRect(vLocal, uTileHalf, uRadius);
  float shape = 1.0 - smoothstep(-0.75, 0.75, d);
  if (shape <= 0.001) discard;

  vec2 uv = ((vWorld - uImgCenter) / uImgSize) * uUvScale + 0.5;
  vec4 tex = texture2D(uMap, uv);
  vec3 rgb = mix(vec3(0.0), tex.rgb, uHasMap);
  float alpha = uHasMap;

  // ~1px inner border synced with CSS --sc-border
  float border = (1.0 - smoothstep(0.5, 1.5, abs(d + 1.0))) * uBorder.a;
  rgb = mix(rgb, uBorder.rgb, border);
  alpha = max(alpha, border);

  // Center radial vignette fade so hero typography stays readable
  vec2 q = vec2(vWorld.x / max(uFade.x, 1.0), (vWorld.y - uFade.z) / max(uFade.y, 1.0));
  float t = length(q);
  float fade = t < 0.42
    ? mix(0.0, 0.5, clamp((t - 0.24) / 0.18, 0.0, 1.0))
    : t < 0.62
      ? mix(0.5, 0.9, clamp((t - 0.42) / 0.20, 0.0, 1.0))
      : mix(0.9, 1.0, clamp((t - 0.62) / 0.16, 0.0, 1.0));

  // Bottom edge fade so tiles never hard-clip mid-page
  float bottom = clamp((vWorld.y - uBottomFade.x) / max(uBottomFade.y, 1.0), 0.0, 1.0);

  gl_FragColor = vec4(rgb, shape * alpha * fade * bottom);
}
`

let colorProbeCtx: CanvasRenderingContext2D | null = null

function parseCssColorRgba(cssColor: string): [number, number, number, number] {
  if (!colorProbeCtx) {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    colorProbeCtx = c.getContext('2d', { willReadFrequently: true })
  }
  if (!colorProbeCtx) return [0.9, 0.9, 0.9, 1]
  colorProbeCtx.clearRect(0, 0, 1, 1)
  colorProbeCtx.fillStyle = cssColor
  colorProbeCtx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = colorProbeCtx.getImageData(0, 0, 1, 1).data
  return [(r ?? 0) / 255, (g ?? 0) / 255, (b ?? 0) / 255, (a ?? 255) / 255]
}

interface TileState {
  ring: number
  staticAngle: number
  rounding: number
  panX: number
  panY: number
  imgIndex: number
  mesh: Mesh
  program: Program
}

interface OrbitalRingCanvasProps {
  imagesRef: MutableRefObject<HTMLImageElement[]>
  reducedMotion: boolean
}

export function OrbitalRingCanvas({ imagesRef, reducedMotion }: OrbitalRingCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const theme = useShowcaseTheme()
  const borderColorRef = useRef<[number, number, number, number]>([0.9, 0.9, 0.9, 1])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    borderColorRef.current = parseCssColorRgba(getComputedStyle(host).color)
  }, [theme])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const renderer = new Renderer({
      alpha: true,
      antialias: false,
      dpr: Math.min(window.devicePixelRatio || 1, 1.5),
      powerPreference: 'high-performance',
    })
    const { gl } = renderer
    gl.clearColor(0, 0, 0, 0)

    const canvas = gl.canvas
    canvas.style.position = 'absolute'
    canvas.style.inset = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    host.appendChild(canvas)

    const camera = new Camera(gl, {
      left: -1,
      right: 1,
      bottom: -1,
      top: 1,
      near: 0.1,
      far: 1000,
    })
    camera.position.z = 100

    const scene = new Transform()
    const geometry = new Plane(gl, { width: 1, height: 1 })
    const placeholderTex = new Texture(gl, {
      image: new Uint8Array([0, 0, 0, 0]),
      width: 1,
      height: 1,
      generateMipmaps: false,
      minFilter: gl.LINEAR,
      magFilter: gl.LINEAR,
    })

    const imageCount = SHOWCASE_IMAGES.length
    const textureCache: (Texture | null)[] = Array.from({ length: imageCount }, () => null)
    const uvScaleCache: [number, number][] = Array.from({ length: imageCount }, () => [1, 1])

    const tiles: TileState[] = ORBITAL_RINGS.flatMap((ringCfg, ringIdx) =>
      Array.from({ length: ringCfg.count }, (_, idx) => {
        const seed = 53 * ringIdx + 17 * idx
        const panAngle = ((37 * seed) % 360) * DEG_TO_RAD
        const uniforms = {
          uMap: { value: placeholderTex },
          uHasMap: { value: 0 },
          uQuadSize: { value: [1, 1] },
          uTileHalf: { value: [1, 1] },
          uRadius: { value: 20 },
          uImgCenter: { value: [0, 0] },
          uImgSize: { value: 236 },
          uUvScale: { value: [1, 1] },
          uBorder: { value: borderColorRef.current.slice() },
          uFade: { value: [1, 1, 0, 0] },
          uBottomFade: { value: [0, 1] },
        }

        const program = new Program(gl, {
          vertex: VERTEX_SHADER,
          fragment: FRAGMENT_SHADER,
          uniforms,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          cullFace: false,
        })

        const mesh = new Mesh(gl, { geometry, program, frustumCulled: false })
        mesh.setParent(scene)

        return {
          ring: ringIdx,
          staticAngle: (ringCfg.phase + (360 / ringCfg.count) * idx) * DEG_TO_RAD,
          rounding: 20 + (seed % 14),
          panX: 22 * Math.cos(panAngle),
          panY: 22 * Math.sin(panAngle),
          imgIndex: (9 * ringIdx + idx) % imageCount,
          mesh,
          program,
        }
      }),
    )

    let viewportW = Math.max(1, host.clientWidth)
    let viewportH = Math.max(1, host.clientHeight)
    let radii = ORBITAL_RINGS.map(() => 200)

    const updateLayout = () => {
      viewportW = Math.max(1, host.clientWidth)
      viewportH = Math.max(1, host.clientHeight)
      renderer.setSize(viewportW, viewportH)
      camera.orthographic({
        left: -viewportW / 2,
        right: viewportW / 2,
        bottom: -viewportH / 2,
        top: viewportH / 2,
        near: 0.1,
        far: 1000,
      })

      const vmax = Math.max(viewportW, window.innerHeight) / 100
      radii = ORBITAL_RINGS.map(r => Math.min(r.radiusVmax * vmax, r.radiusMax))

      const tileW = Math.min(144, 0.14 * viewportW)
      const tileH = 0.75 * tileW
      const imgSize = Math.min(236, 0.225 * viewportW)
      const fadeRx = 0.92 * Math.min(viewportW, 1800)
      const fadeRy = 0.85 * viewportH
      const bottomEdge = -viewportH / 2
      const bottomHeight = Math.min(260, 0.22 * viewportH)

      for (const tile of tiles) {
        const u = tile.program.uniforms
        u.uQuadSize.value = [tileW + 2, tileH + 2]
        u.uTileHalf.value = [tileW / 2, tileH / 2]
        u.uRadius.value = Math.min(tile.rounding, tileH / 2)
        u.uImgSize.value = imgSize
        u.uFade.value = [fadeRx, fadeRy, 0, 0]
        u.uBottomFade.value = [bottomEdge, bottomHeight]
      }
    }

    updateLayout()
    borderColorRef.current = parseCssColorRgba(getComputedStyle(host).color)

    const resizeObserver = new ResizeObserver(updateLayout)
    resizeObserver.observe(host)

    const angles = ORBITAL_RINGS.map(() => 0)
    const boosts = ORBITAL_RINGS.map(() => 0)
    const maxAnisotropy = Math.min(4, renderer.parameters.maxAnisotropy || 1)
    let lastTime = performance.now()
    let rafId = 0

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.064)
      lastTime = now

      const { velocity } = getShowcaseScrollSnapshot()
      const targetBoost = reducedMotion ? 0 : Math.min(Math.abs(velocity) / 15, 14)

      ORBITAL_RINGS.forEach((ringCfg, idx) => {
        const prev = boosts[idx] ?? 0
        const smoothed = prev + (targetBoost - prev) * (1 - Math.exp(-dt / (0.1 + 0.14 * idx)))
        boosts[idx] = smoothed
        if (!reducedMotion) {
          const baseOmega = (360 / ringCfg.duration) * DEG_TO_RAD
          angles[idx] = (angles[idx] ?? 0) + dt * baseOmega * (1 + smoothed * (1 + 0.6 * idx))
        }
      })

      const imgs = imagesRef.current
      const borderColor = borderColorRef.current

      for (const tile of tiles) {
        const boost = boosts[tile.ring] ?? 0
        const radiusScale = 1 + (boost / 14) * (0.08 + 0.06 * tile.ring)
        const radius = (radii[tile.ring] ?? 0) * radiusScale
        const theta = (angles[tile.ring] ?? 0) + tile.staticAngle

        const x = radius * Math.sin(theta)
        const y = radius * Math.cos(theta)

        tile.mesh.position.set(x, y, 0)
        tile.mesh.rotation.z = -(theta + Math.PI / 2)

        const u = tile.program.uniforms
        u.uImgCenter.value = [x + tile.panX, y - tile.panY]
        u.uBorder.value = borderColor

        if (u.uHasMap.value === 0) {
          let tex = textureCache[tile.imgIndex]
          if (!tex) {
            const img = imgs[tile.imgIndex]
            if (img && img.complete && img.naturalWidth > 0) {
              tex = new Texture(gl, {
                image: img,
                generateMipmaps: false,
                minFilter: gl.LINEAR,
                magFilter: gl.LINEAR,
                anisotropy: maxAnisotropy,
              })
              textureCache[tile.imgIndex] = tex
              const aspect = img.naturalWidth / Math.max(1, img.naturalHeight)
              uvScaleCache[tile.imgIndex] = aspect >= 1 ? [1 / aspect, 1] : [1, aspect]
            }
          }
          if (tex) {
            u.uMap.value = tex
            u.uUvScale.value = uvScaleCache[tile.imgIndex] ?? [1, 1]
            u.uHasMap.value = 1
          }
        }
      }

      renderer.render({ scene, camera })
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      for (const tex of textureCache) {
        if (tex && tex.texture) gl.deleteTexture(tex.texture)
      }
      if (placeholderTex.texture) gl.deleteTexture(placeholderTex.texture)
      geometry.remove()
      if (canvas.parentNode === host) host.removeChild(canvas)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [imagesRef, reducedMotion])

  return <div ref={hostRef} className="sc-border-probe pointer-events-none absolute inset-0" aria-hidden="true" />
}
