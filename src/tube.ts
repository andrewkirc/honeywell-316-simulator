// Warm-up and collapse of a cathode ray tube. The simulated video hardware
// draws a steady picture into `source`. This copies it to the visible canvas,
// which also supplies the 3D glass, so every view shows the same tube.
//
// Warm-up: the cathode heats first. The picture then arrives dim, soft and
// oversized, because a weak anode supply lets the deflection coils bend the
// beam too far. It sharpens and shrinks to size as the high voltage settles.
// Power off: the deflection collapses faster than the anode voltage, leaving
// a bright line, then a spot that fades with the remaining charge. A real
// set takes 10 to 30 seconds to warm up. The museum compresses that.
export interface Glass {
  tint: string // phosphor or white point of the collapsing beam
  dark: number // seconds before the first light
  warm: number // seconds until the picture is steady
  spot: number // seconds the last spot lingers. Zero for a set that suppresses it
}
export const mono = (tint: string, spot = .8): Glass => ({ tint, dark: .42, warm: 1.9, spot })
export const color = (spot: number, warm = 2.3): Glass => ({ tint: '#e9f0ff', dark: .62, warm, spot })

const unlit = '#101619'
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
const line = .24, point = .52 // seconds until the field is a line, then a spot
const cool = .3 // unlit glass returns to its room-light color

export type Beam = { width: number; height: number; light: number; soft: number; sway: number; spot: number; glow: number }

/** Pure timing curve. Sizes are fractions of the full picture. */
export function beam(glass: Glass, on: boolean, t: number): Beam {
  if (on) {
    const lit = ease((t - glass.dark) / (glass.warm - glass.dark))
    const weak = (1 - lit) ** 2
    return { width: 1 + .13 * weak, height: 1 + .1 * weak, light: lit, soft: Math.min(1, 1.5 * (1 - lit)),
      sway: t > glass.dark ? .05 * (1 - lit) ** 4 : 0, spot: 0, glow: ease(t / cool) }
  }
  const field = ease(t / line), sweep = ease((t - line * .7) / (point - line * .7))
  const fade = glass.spot ? Math.max(0, 1 - (t - point) / glass.spot) : 0
  return { width: 1 - .992 * sweep, height: 1 - .994 * field, light: t < point ? 1 : 0, soft: field, sway: 0,
    spot: t < line * .5 ? 0 : t < point ? ease((t - line * .5) / line) : fade * fade,
    glow: 1 - ease((t - point - glass.spot * .6) / cool) }
}

export function tube(source: HTMLCanvasElement, screen: HTMLCanvasElement, glass: Glass, changed: () => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const g = screen.getContext('2d', { alpha: false })!
  const w = screen.width = source.width, h = screen.height = source.height
  // Scaling through a small buffer defocuses the beam without canvas filters,
  // which Safari lacks.
  const small = document.createElement('canvas')
  small.width = Math.round(w / 9)
  small.height = Math.round(h / 9)
  const blur = small.getContext('2d', { alpha: false })!
  const seconds = (on: boolean) => on ? glass.warm : point + glass.spot + cool
  let on = true, raf = 0
  // The clock advances with the frames. A new exhibit spends its first ones
  // preparing the 3D model, and the visitor should not miss the warm-up.
  let elapsed: number | undefined, previous = 0, frames = 0
  let started: (() => void) | undefined
  let level = 1

  function paint() {
    if (elapsed === undefined) {
      level = Number(on)
      if (on) g.drawImage(source, 0, 0)
      else { g.fillStyle = unlit; g.fillRect(0, 0, w, h) }
      return
    }
    const b = beam(glass, on, elapsed)
    level = b.glow
    g.fillStyle = '#05080a'
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1 - b.glow
    g.fillStyle = unlit
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1
    const x = w * (1 - b.width) / 2, y = h * (1 - b.height) / 2, dw = w * b.width, dh = h * b.height
    if (b.light > 0) {
      g.globalAlpha = b.light
      if (b.sway) {
        // Horizontal hold has not locked yet. Bend the picture in strips.
        const strip = Math.max(2, Math.round(h / 48))
        for (let row = 0; row < h; row += strip) {
          const shift = w * b.sway * Math.sin(row / h * 7 + b.light * 19)
          g.drawImage(source, 0, row, w, strip, x + shift, y + row * b.height, dw, strip * b.height + 1)
        }
      } else g.drawImage(source, x, y, dw, dh)
      if (b.soft > 0) {
        blur.drawImage(source, 0, 0, small.width, small.height)
        g.imageSmoothingEnabled = true
        g.globalAlpha = b.light * b.soft * .8
        g.drawImage(small, x, y, dw, dh)
      }
      g.globalAlpha = 1
    }
    if (b.spot > 0) {
      // The same beam current now lands on a much smaller area.
      const rx = Math.max(w * .024, dw / 2), ry = Math.max(h * .02, dh / 2 + h * .012)
      g.save()
      g.translate(w / 2, h / 2)
      g.scale(rx, ry)
      const light = g.createRadialGradient(0, 0, 0, 0, 0, 1)
      light.addColorStop(0, glass.tint)
      light.addColorStop(.35, glass.tint + 'b0')
      light.addColorStop(1, glass.tint + '00')
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = b.spot * .85
      g.fillStyle = light
      g.fillRect(-1, -1, 2, 2)
      g.restore()
    }
  }
  function frame() {
    raf = 0
    const now = performance.now()
    if (elapsed !== undefined) {
      if (frames++) elapsed += Math.min(.05, (now - previous) / 1000)
      if (elapsed >= seconds(on)) elapsed = undefined
    }
    previous = now
    paint()
    changed()
    if (started && (elapsed === undefined || !on || frames > 2)) { started(); started = undefined }
    if (elapsed !== undefined) raf = requestAnimationFrame(frame)
  }
  return {
    /** Redraw after the source picture changes. */
    paint,
    /** 1 while the tube gives off light, 0 for cold glass. */
    get level() { return level },
    get on() { return on },
    /** `begin` runs once the change is visible, in time for its sound. */
    power(value: boolean, animate = true, begin?: () => void) {
      on = value
      started = begin
      cancelAnimationFrame(raf)
      frames = 0
      elapsed = animate && !still.matches ? 0 : undefined
      frame()
    },
    /** Jump to the steady state, for an exhibit that leaves the screen. */
    settle() {
      cancelAnimationFrame(raf)
      raf = 0
      elapsed = started = undefined
      paint()
      changed()
    },
  }
}
