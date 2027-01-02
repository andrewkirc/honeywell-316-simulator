import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { openBrowser } from '../scripts/browser.mjs'

// Measure the projected video, not the rectangular source canvas. A rounded
// bezel must not pull the first or last characters down the sides of the tube.
const { outputFiles } = await build({
  stdin: { contents: `export * as T from 'three'
    export { micros } from './src/micros'
    export { makeADM } from './src/adm-model'
    export { applyFinishes } from './src/finishes'
    export { pose } from './src/micro-view'`, resolveDir: process.cwd() },
  loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' },
  bundle: true, write: false, globalName: 'CRT',
})
const browser = await openBrowser()
try {
  const page = await browser.newPage()
  await page.context().setOffline(true)
  await page.addScriptTag({ content: outputFiles[0].text })
  for (const id of ['apple-ii', 'pet-2001', 'osborne-1', 'c64', 'adm-3a']) {
    const result = await page.evaluate(id => {
      const { T, micros, makeADM, applyFinishes, pose } = CRT
      const screen = document.createElement('canvas')
      const adm = id === 'adm-3a'
      const model = adm ? makeADM(screen) : micros[id].makeModel(screen)
      const group = model.group
      if (!adm) {
        // Exhibits open with a cold tube, and the cabinet grain goes on then.
        // It must leave the picture's own texture coordinates alone.
        const state = { power: true, running: false, media: Array.from({ length: 2 }, () =>
          ({ mounted: true, active: false, position: 0, writing: false })), paddle: 127, joystick: 0, open: false }
        model.update({ ...state, glow: 0 }, 0, true)
        applyFinishes(group)
        model.update({ ...state, glow: 1 }, 0, true)
      }
      group.updateMatrixWorld(true)
      let raster
      group.traverseVisible(node => {
        if (node.isMesh && (node.material.map?.image === screen || node.material.emissiveMap?.image === screen)) raster = node
      })
      if (!raster) throw Error(id + ' missing live CRT mesh')
      const { index, attributes: { position, uv } } = raster.geometry
      const columns = adm ? 80 : id === 'osborne-1' ? 52 : 40
      const rows = id === 'pet-2001' || id === 'c64' ? 25 : 24
      // Locate a point on the actual triangles by its texture coordinates.
      // Only the VIC draws a colored margin into its video signal.
      function point(x, y) {
        const target = new T.Vector3(id === 'c64' ? (32 + 320 * x) / 384 : x,
          id === 'c64' ? (24 + 200 * y) / 248 : y, 0)
        const tri = new T.Triangle(), weights = new T.Vector3()
        const vertices = [tri.a, tri.b, tri.c]
        for (let i = 0; i < index.count; i += 3) {
          for (let j = 0; j < 3; j++) {
            const k = index.getX(i + j)
            vertices[j].set(uv.getX(k), uv.getY(k), 0)
          }
          if (!tri.containsPoint(target)) continue
          tri.getBarycoord(target, weights)
          const p = new T.Vector3()
          for (let j = 0; j < 3; j++) {
            const v = vertices[j].fromBufferAttribute(position, index.getX(i + j))
            p.addScaledVector(v, weights.getComponent(j))
          }
          return p.applyMatrix4(raster.matrixWorld)
        }
        throw Error(id + ' missing active video at ' + [x, y])
      }
      // The terminal is shared by all four front-panel exhibits. Face it
      // squarely to measure curvature independently of its angled desk view.
      const focus = adm ? { x: 0, y: 1.59, z: -1.373, pitch: Math.atan(.15), yaw: 0, width: 2.45, height: 1.9 }
        : model.views.screen
      let bow = 0, slope = 0
      for (const aspect of [1, 1.58]) {
        const camera = new T.PerspectiveCamera(25, aspect)
        pose(camera, focus)
        camera.updateMatrixWorld()
        function project(x,y) {
          const p = point(x,y).project(camera)
          return new T.Vector2(p.x * aspect, p.y)
        }
        const height = project(.5,1).y - project(.5,0).y
        for (const y of [.5 / rows, 1 - .5 / rows]) {
          const middle = project(.5,y)
          for (const side of [0,1]) {
            const sign = side ? -1 : 1
            const outer = project(side + sign * .5 / columns,y)
            const inner = project(side + sign * 1.5 / columns,y)
            const bend = Math.abs(middle.y - outer.y) / height * rows
            bow = Math.max(bow, bend)
            slope = Math.max(slope, Math.abs((outer.y - inner.y) / (outer.x - inner.x)))
            const ray = new T.Raycaster()
            ray.setFromCamera({ x: outer.x / aspect, y: outer.y }, camera)
            const hit = ray.intersectObject(group).find(({object:o}) =>
              o.isMesh && o.visible && o.material.visible && !o.material.transparent)
            if (hit?.object !== raster) throw Error(id + ' obscured corner at ' + [side,y])
          }
        }
      }
      return { bow, slope: Math.atan(slope) * 180 / Math.PI }
    }, id)
    console.log(id, 'max row bend', result.bow.toFixed(3), 'cells, edge slope', result.slope.toFixed(2), 'degrees')
    // On a tilted tube the near edge can project almost straight. There
    // should still be a visible curve on at least one edge.
    assert.ok(result.bow > .05, id + ' lost convexity')
    assert.ok(result.bow < .40 && result.slope < 3, id + ' excessive edge distortion')
  }
} finally { await browser.close() }
