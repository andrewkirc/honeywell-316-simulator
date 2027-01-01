import * as T from 'three'
import { batch, finish } from '../../src/model-parts'
import { surface } from '../../src/finishes'
import { serialPlug, makeSample as sample } from '../altair-8800/harness'
import type { Harness } from '../../src/wiring'

export const terminalOutlet: [number, number, number] = [-.23, .98, -3.79]
export const makeSample = () => sample(false)

// The couplings, service loops and furniture depict one possible installation.
// Both host connectors are straight DB-25 plugs without the MITS key cut.
function lead(base: number[], path: number[][]) {
  const g = new T.Group()
  const from = serialPlug(g, base)
  batch(g)
  const curve = new T.CatmullRomCurve3([from, ...path].map(p => new T.Vector3(...p)))
  g.add(new T.Mesh(new T.TubeGeometry(curve, 128, .03, 12), surface(finish(0x484849, .57), 'rubber')))
  return g
}

export const makeHarness: Harness = (_, path) => lead(terminalOutlet, [
  [-.23, .98, -4.47], [-.1, .8, -4.98], [.25, .34, -5.42], [.75, -.41, -5.74],
  [1.3, -3.4, -5.77], [2.5, -5.45, -5.56], [4, -5.56, -5.06],
  [5.76, -5.53, -4.59], [6.73, -5.06, -4.29], [6.96, -3.4, -4.08],
  [6.997, -.75, -3.96], [6.997, -.32, -3.64], path.at(-1)!,
])

export function monitorLead(end: number[]) {
  return lead([-1.11, .98, -3.79], [
    [-1.11, .98, -4.49], [-1.38, .81, -4.98], [-1.9, .5, -5.17],
    [-2.68, .25, -5.22], [-3.37, .31, -5.01], [end[0], end[1], end[2] - .31], end,
  ])
}
