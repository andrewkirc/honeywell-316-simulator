import * as T from 'three'
import { batch, block, disc, finish, place } from './model-parts'

export type Harness = (kind: 'terminal' | 'reader' | 'drive', path: number[][]) => T.Group
export interface CableView {
  label: string
  focus: { x: number; y: number; z: number; yaw: number; pitch: number; width: number; height: number }
  /** Caption for an isolated, unplugged specimen. */
  sample?: string
}
export interface Wiring {
  skirt?: boolean
  makeHarness: Harness
  makeSample(): T.Group
  guide: string
  views: CableView[]
}

/** Keep a contributor's simple path usable without a custom assembly. */
export const cord: Harness = (kind, points) => {
  const group = new T.Group()
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const radius = kind === 'drive' ? .05 : .036
  group.add(new T.Mesh(new T.TubeGeometry(curve, 96, radius, 12), finish(0x34312d, .64)))
  return group
}

/** The Model 33 terminal strip is inside the cover. Depict a clamped
 * entrance to that strip only on installations routed through the skirt.
 * In the DEC installation the lead comes out at the bottom of the stand. */
export function skirtClamp() {
  const group = new T.Group()
  group.name = 'ASR-33 · line cord clamp'
  group.position.set(1.397, 5.28, -1.854)
  group.rotation.y = Math.PI
  const steel = finish(0xbab9af, .35, .63), zinc = finish(0x9c9a8b, .42, .59)
  const rubber = finish(0x28272a, .72), recess = finish(0x161518, .75)
  block(group, recess, 0, 0, 0, .464, .23, .016, .008)
  block(group, zinc, 0, 0, .015, .452, .222, .022, .011)
  disc(group, rubber, 0, 0, .036, .092, .034, 32)
  disc(group, steel, 0, 0, .061, .082, .03, 6)
  disc(group, recess, 0, 0, .085, .059, .027)
  // Folded saddle with clamp ears, captive washers and slotted screws.
  for (const s of [-1, 1]) {
    const x = s * .167
    disc(group, steel, x, 0, .029, .039, .009)
    disc(group, zinc, x, 0, .04, .03, .017)
    block(group, recess, x, 0, .049, .051, .006, .003).rotation.z = s * .71 + .5
    block(group, steel, 0, s * .048, .134, .096, .011, .083, .004)
    block(group, zinc, s * .057, 0, .134, .029, .096, .079, .008)
    const bolt = place(group, new T.Group(), s * .056, .052, .134)
    bolt.rotation.x = -Math.PI / 2
    disc(bolt, steel, 0, 0, .002, .023, .015)
    block(bolt, recess, 0, 0, .01, .042, .005, .002).rotation.z = s
  }
  disc(group, rubber, 0, 0, .142, .046, .107)
  disc(group, recess, 0, 0, .195, .038, .004)
  batch(group)
  return group
}

/** Same picker on the pedestal and tabletop exhibits. The sample is a
 * separate museum object, so inspection never changes device state. */
export function cablePicker(host: HTMLElement, views: CableView[], icon: (name: string) => SVGElement,
  change: (index: number) => void) {
  const menu = document.createElement('select')
  menu.setAttribute('aria-label', 'Cable detail')
  for (const item of views) menu.add(new Option(item.label))
  const caption = document.createElement('span')
  caption.className = 'cable-note'
  caption.setAttribute('aria-live', 'polite')
  function describe() {
    caption.textContent = views[menu.selectedIndex].sample ?? ''
  }
  function show() {
    describe()
    change(menu.selectedIndex)
  }
  menu.onchange = show
  function step(delta: number) {
    const btn = document.createElement('button')
    btn.title = (delta < 0 ? 'Previous' : 'Next') + ' cable detail'
    btn.setAttribute('aria-label', btn.title)
    btn.append(icon(delta < 0 ? 'left' : 'right'))
    btn.onclick = () => {
      menu.selectedIndex = (menu.selectedIndex + views.length + delta) % views.length
      show()
    }
    return btn
  }
  host.append(step(-1), menu, step(1), caption)
  return {
    get selectedIndex() { return menu.selectedIndex },
    selectSample() {
      menu.selectedIndex = Math.max(0, views.findIndex(view => view.sample))
      describe()
    },
    reset() { menu.selectedIndex = 0; describe() },
  }
}
