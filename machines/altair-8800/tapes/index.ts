import type { Assembly, Computer } from '../../../src/computer'
import { assemble, ramSize } from '../assembler'
import { programs } from '../programs'

// Both 4 KB Intel 8080 installations use this checked HEX interchange format.
export function validate(image: Assembly) {
  function address(n: number) {
    if (!Number.isInteger(n) || n < 0 || n >= ramSize) throw Error('Address outside 4 KB RAM (0000H–0FFFH)')
  }
  address(image.start)
  if (!image.words.size) throw Error('No data bytes in the image')
  for (const [at, value] of image.words) {
    address(at)
    if (!Number.isInteger(value) || value < 0 || value > 255) throw Error('The 8080 stores 8-bit bytes')
  }
}

function record(type: number, at: number, data: number[]) {
  const bytes = [data.length, at >>> 8, at & 255, type, ...data]
  bytes.push(-bytes.reduce((a, b) => a + b) & 255)
  return ':' + bytes.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase() + '\r\n'
}

export function encodeTape(image: Assembly) {
  validate(image)
  const entries = [...image.words].sort(([a], [b]) => a - b)
  let text = ''
  for (let i = 0; i < entries.length;) {
    const at = entries[i][0]
    const data = []
    while (data.length < 16 && entries[i]?.[0] === at + data.length) data.push(entries[i++][1])
    text += record(0, at, data)
  }
  if (image.start !== entries[0][0]) text += record(5, 0, [0, 0, image.start >>> 8, image.start & 255])
  return new TextEncoder().encode(text + record(1, 0, []))
}

export function decodeTape(bytes: Uint8Array): Assembly {
  if (bytes.some(b => b > 127)) throw Error('Expected a 7-bit Intel HEX tape')
  let begin = 0, end = bytes.length
  const padding = (b: number) => b === 0 || b === 127
  while (begin < end && padding(bytes[begin])) begin++
  while (begin < end && padding(bytes[end - 1])) end--
  const text = new TextDecoder().decode(bytes.subarray(begin, end))
  const words = new Map<number, number>()
  let start: number | undefined
  let base = 0
  let eof = false
  for (const [i, raw] of text.split(/\r\n?|\n/).entries()) {
    const error = (message: string) => Error('Intel HEX line ' + (i + 1) + ' · ' + message)
    const line = raw.trim()
    if (!line) continue
    if (eof) throw error('Data after end record')
    if (line.length > 521 || !/^:(?:[a-fA-F0-9]{2}){5,}$/.test(line)) throw error('Invalid record')
    const fields = line.slice(1).match(/../g)!.map(x => parseInt(x, 16))
    const [count, hi, lo, type] = fields
    if (fields.length !== count + 5) throw error('Incorrect byte count')
    if (fields.reduce((a, b) => a + b) & 255) throw error('Bad checksum')
    const address = hi * 256 + lo
    const data = fields.slice(4, -1)
    if (type === 0) {
      if (base + address + count > ramSize) throw error('Outside 4 KB RAM')
      for (const [offset, value] of data.entries()) {
        const at = base + address + offset
        if (words.has(at)) throw error('Overlapping data')
        words.set(at, value)
      }
    } else if (address !== 0) throw error('Expected zero record address')
    else if (type === 1 && count === 0) eof = true
    else if ((type === 2 || type === 4) && count === 2) {
      base = (data[0] * 256 + data[1]) * (type === 2 ? 16 : 65536)
    } else if ((type === 3 || type === 5) && count === 4 && start === undefined) {
      start = (data[0] * 256 + data[1]) * (type === 3 ? 16 : 65536) + data[2] * 256 + data[3]
    } else throw error('Unsupported or malformed record')
  }
  if (!eof) throw Error('Missing Intel HEX end record')
  if (!words.size) throw Error('Empty Intel HEX tape')
  const image = { words, start: start ?? Math.min(...words.keys()) }
  validate(image)
  return image
}

export function tapes(): Computer['tapes'] {
  const reels = programs.filter(p => p.id === 'hello' || p.id === 'game').map(p => ({
    name: p.name,
    description: 'Intel HEX · ' + p.description,
    bytes: encodeTape(assemble(p.source)),
  }))
  reels.push({
    name: 'Harbor report',
    description: 'Text with an end marker. Run Tape dispatch to print the message.',
    bytes: new TextEncoder().encode('HARBOR REPORT\r\nDOCK 9 CLEAR\r\nFREIGHTER UNDER WAY\r\n\x04'),
  })
  return reels
}
