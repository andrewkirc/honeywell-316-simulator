import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { menus, type Menu } from '../machines/h316/programs/lessons'

import supper from './covers/holiday-supper.png'
import harvest from './covers/harvest-kitchen.png'

export const covers = {
  supper: { title: 'Holiday Supper', artwork: supper, binding: '#882016', foil: '#ffde98', roughness: 0.5 },
  harvest: { title: 'Harvest Kitchen', artwork: harvest, binding: '#525425', foil: '#ffe3a0', roughness: 0.73 },
}
export type CoverId = keyof typeof covers
type Ink = CanvasRenderingContext2D
const red = '#c93920'

function paper(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ink = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { ink, texture }
}

// Fine linen weave for the boards, uneven speckles for the card stock.
function grain(c: Ink, cloth = false) {
  const { width, height } = c.canvas
  c.save()
  if (cloth) {
    c.fillStyle = '#5d34121b'
    for (let x = 0; x < width; x += 4) c.fillRect(x, 0, 1, height)
    c.fillStyle = '#fff7cc2b'
    for (let y = 0; y < height; y += 4) c.fillRect(0, y, width, 1)
  }
  let seed = 316
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (const tone of ['#6b341821', '#fffcdc35']) {
    c.fillStyle = tone
    for (let n = 0; n < 12000; n++) {
      c.fillRect(random() * width, random() * height, 3 * random(), 1 + random())
    }
  }
  c.restore()
}

function spine(id: CoverId) {
  const { ink, texture } = paper(1440, 160)
  ink.fillStyle = covers[id].binding
  ink.fillRect(0, 0, 1440, 160)
  grain(ink, true)
  ink.fillStyle = covers[id].foil
  for (const x of [55, 68, 1368, 1381]) ink.fillRect(x, 0, 4, 160)
  ink.textBaseline = 'middle'
  ink.font = id === 'supper' ? 'bold 97px Georgia' : 'bold 94px Arial'
  ink.fillText('Kitchen Computer', 126, 82, 845)
  ink.font = 'bold 39px Arial'
  ink.fillText('HONEYWELL 316', 1013, 84, 295)
  return texture
}

function printCard(c: Ink, meal: Menu | undefined) {
  const { width, height } = c.canvas
  c.fillStyle = '#fcf0cf'
  c.fillRect(0, 0, width, height)
  c.fillStyle = '#6993a0a0'
  for (let y = 254; y < height; y += 66) c.fillRect(0, y, width, 2)
  c.fillStyle = '#c24229'
  c.fillRect(0, 162, width, 4)
  c.fillRect(0, 171, width, 2)
  c.textAlign = 'left'
  c.font = 'bold italic 94px Georgia, serif'
  c.fillText(meal?.main ?? 'Menu index', 103, 119, 957)
  c.textAlign = 'right'
  c.font = 'bold 40px "Courier New", monospace'
  c.fillText(meal ? 'SERVES 4' : 'HONEYWELL 316', 1363, 110)
  c.textAlign = 'left'
  c.fillStyle = '#29393e'
  if (meal) {
    c.font = 'bold 38px "Courier New", monospace'
    c.fillText([meal.starter, meal.side, meal.dessert].join('  /  '), 80, 245, 1280)
    c.font = '37px "Courier New", monospace'
    let line = '',
      baseline = 377
    for (const word of meal.recipe.split(' ')) {
      const next = line ? line + ' ' + word : word
      if (c.measureText(next).width > width - 160) {
        c.fillText(line, 80, baseline)
        baseline += 66
        line = word
      } else line = next
    }
    c.fillText(line, 80, baseline)
    c.fillStyle = red
    c.font = 'bold 39px "Courier New", monospace'
    c.fillText('NO. 0' + meal.id, 80, 839)
    c.fillText(meal.code.toString(2).padStart(16, '0').match(/.{4}/g)!.join('  '), 827, 839)
  } else {
    c.font = 'bold 37px "Courier New", monospace'
    c.fillText('NO.     ENTRÉE', 80, 245)
    c.fillText('SWITCHES', 1080, 245)
    menus.forEach(({ id, main }, i) => {
      const y = 311 + i * 66
      c.font = 'bold 44px "Courier New", monospace'
      c.fillText('0' + id, 80, y)
      c.fillText(main, 252, y)
      c.fillText(id.toString(2).padStart(4, '0').split('').join(' '), 1080, y)
    })
  }
  grain(c)
}

export function makeCookbook() {
  const group = new THREE.Group()
  group.name = 'Kitchen Computer • menu companion'
  group.userData.action = 'cookbook'
  function place(name: string, x: number, z: number, angle: number) {
    const prop = new THREE.Group()
    prop.name = name
    prop.position.set(x, 0, z)
    prop.rotation.y = angle
    group.add(prop)
    return prop
  }
  function block(
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: string,
    radius: number,
  ) {
    const obj = new THREE.Mesh(
      new RoundedBoxGeometry(w, h, d, 2, radius),
      new THREE.MeshStandardMaterial({ color, roughness: 0.81 }),
    )
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  function sheet(parent: THREE.Group, w: number, d: number, y: number, map: THREE.Texture, shadow = false) {
    const mat = shadow
      ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
      : new THREE.MeshStandardMaterial({
          map,
          roughness: 0.82,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        })
    const obj = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
    obj.rotation.x = -Math.PI / 2
    obj.position.y = y
    obj.receiveShadow = !shadow
    parent.add(obj)
    return obj
  }
  function contact(parent: THREE.Group, w: number, d: number, pad: number, alpha: number) {
    const { ink, texture } = paper(Math.ceil((w + pad * 2) * 220), Math.ceil((d + pad * 2) * 220))
    const p = pad * 220
    ink.shadowColor = 'rgba(32, 12, 3, ' + alpha + ')'
    ink.shadowBlur = p * 0.74
    ink.shadowOffsetY = p * 0.15
    ink.shadowOffsetX = p * 0.24
    ink.fillStyle = '#362211'
    ink.fillRect(p, p, 220 * w, 220 * d)
    sheet(parent, w + pad * 2, d + pad * 2, 0.001, texture, true)
  }

  const book = place('1969 cookbook', -1.47, 0, 0.077)
  contact(book, 1.289, 1.57, 0.08, 0.74)
  const boards = [0.013, 0.175].map((y) => block(book, 1.31, 0.026, 1.6, 0, y, 0, covers.supper.binding, 0.008))
  block(book, 1.213, 0.136, 1.544, 0.015, 0.094, 0, '#debf89', 0.009)
  const binding = block(book, 0.118, 0.186, 1.6, -0.604, 0.094, 0, covers.supper.binding, 0.024)
  binding.name = 'Foil-stamped spine'
  // The rounded box's left face already runs head to tail (+Z), with +Y up.
  // Wrap the foil around that face and sample plain cloth on the other five.
  const uv = binding.geometry.attributes.uv
  for (const face of binding.geometry.groups) {
    if (face.materialIndex === 1) continue
    for (let i = face.start; i < face.start + face.count; i++) uv.setX(i, uv.getX(i) * 0.025)
  }

  // Dip the printed jacket into the hinge. This gives the binding a soft
  // highlight that follows the viewer as the model turns.
  const geometry = new THREE.PlaneGeometry(1.298, 1.59, 160, 1)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const d = pos.getX(i) + 0.649
    const crease = Math.exp(-(((d - 0.071) / 0.012) ** 2))
    pos.setZ(i, 0.001 * Math.exp(-d * 22) - 0.0027 * crease)
  }
  geometry.computeVertexNormals()
  const jacket = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial())
  jacket.name = 'Printed front cover'
  jacket.rotation.x = -Math.PI / 2
  jacket.position.y = 0.192
  book.add(jacket)
  const textures = new Map<CoverId, Promise<{ front: THREE.Texture; spine: THREE.Texture }>>()
  async function loadJacket(id: CoverId) {
    const front = await new THREE.TextureLoader().loadAsync(covers[id].artwork)
    front.colorSpace = THREE.SRGBColorSpace
    front.anisotropy = 8
    return { front, spine: spine(id) }
  }
  let requested: CoverId
  async function setCover(id: CoverId) {
    requested = id
    const loading = textures.get(id) ?? loadJacket(id)
    textures.set(id, loading)
    const maps = await loading
    if (requested !== id) return
    book.name = 'Kitchen Computer · ' + covers[id].title
    for (const board of boards) board.material.color.set(covers[id].binding)
    binding.material.color.set(0xffffff)
    binding.material.map = maps.spine
    binding.material.needsUpdate = true
    jacket.material.map = maps.front
    jacket.material.roughness = covers[id].roughness
    jacket.material.needsUpdate = true
  }
  const edge = paper(128, 128)
  for (let i = 0; i < 128; i++) {
    edge.ink.fillStyle = ['#eed9ad', '#c3a06c', '#ffedc5', '#f6dfb0', '#ebcf9e'][((i * 37) ^ (i >> 2)) % 5]
    edge.ink.fillRect(0, i, 128, 1)
  }
  for (const side of [0, Math.PI / 2, Math.PI]) {
    const pages = sheet(book, side === Math.PI / 2 ? 1.52 : 1.14, 0.132, 0.094, edge.texture)
    pages.rotation.set(0, side, 0)
    pages.position.x = side === Math.PI / 2 ? 0.622 : 0.044
    pages.position.z = Math.cos(side) * 0.7725
  }

  const cards = place('Menu cards', 0.515, 0, -0.057)
  contact(cards, 2.21, 1.38, 0.093, 0.59)
  for (let i = 0; i < 5; i++) {
    const card = block(
      cards,
      2.23,
      0.008,
      1.393,
      [0.011, 0.025, -0.016, -0.009, 0][i],
      0.004 + i * 0.008,
      0,
      ['#caa873', '#f6deb5', '#c9a574', '#f5dca3', '#fff0cb'][i],
      0.003,
    )
    card.rotation.y = [-0.05, 0.039, -0.025, 0.016, 0][i]
  }
  const cardFace = paper(1440, 900)
  sheet(cards, 2.225, 1.389, 0.0407, cardFace.texture)
  // A bent nickel wire clip over the top edge.
  const path = new THREE.CatmullRomCurve3(
    [
      [-1.05, 0.05, -0.636],
      [-1.05, 0.05, -0.448],
      [-1.012, 0.05, -0.417],
      [-0.974, 0.05, -0.448],
      [-0.974, 0.05, -0.694],
      [-1.027, 0.03, -0.724],
      [-1.078, 0.024, -0.694],
      [-1.078, 0.022, -0.476],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  const nickel = new THREE.MeshStandardMaterial({ color: '#ccc4ac', metalness: 0.67, roughness: 0.35 })
  cards.add(new THREE.Mesh(new THREE.TubeGeometry(path, 54, 0.006, 7, false), nickel))

  const pencil = place('No. 2 pencil', 1.994, 0, 0.133)
  contact(pencil, 0.055, 1.309, 0.069, 0.52)
  function segment(
    start: number,
    end: number,
    r1: number,
    r2: number,
    tint: string | THREE.Material,
    facets = 18,
  ) {
    const mat =
      typeof tint === 'string' ? new THREE.MeshStandardMaterial({ color: tint, roughness: 0.62 }) : tint
    const part = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, end - start, facets), mat)
    // The hexagonal body and the slightly thicker ferrule both touch the deck.
    const slope = 0.003 / 1.15,
      z = (start + end) / 2
    part.rotation.x = Math.PI / 2 - Math.atan(slope)
    part.position.set(0, 0.044 + (z + 0.58) * slope, z)
    part.castShadow = true
    pencil.add(part)
  }
  segment(-0.794, -0.741, 0.001, 0.012, '#352922')
  segment(-0.741, -0.58, 0.012, 0.044, '#d9aa72')
  segment(-0.58, 0.563, 0.044, 0.044, '#f2a619', 6)
  segment(0.563, 0.688, 0.044, 0.044, nickel)
  for (const z of [0.57, 0.598, 0.661, 0.678]) segment(z, z + 0.009, 0.047, 0.047, nickel)
  segment(0.688, 0.773, 0.041, 0.04, '#b86755')
  segment(0.773, 0.782, 0.04, 0.031, '#b86755')

  group.traverse((obj) => {
    obj.userData.action = 'cookbook'
  })
  let displayed: Menu | undefined | null = null
  function setMenu(meal: Menu | undefined) {
    if (displayed === meal) return
    displayed = meal
    printCard(cardFace.ink, meal)
    cardFace.texture.needsUpdate = true
  }
  setMenu(undefined)
  book.traverse((obj) => {
    obj.userData.action = 'cover'
  })
  return { group, setMenu, setCover }
}
