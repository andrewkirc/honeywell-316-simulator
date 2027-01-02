import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Eleven } from './index'
import { Session } from '../../src/session'
import { systemPack } from './rk05'

const gzip = readFileSync(new URL('./disks/v6root.gz', import.meta.url))
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

test('Dennis V6 disk stays immutable and restores after guest or operator writes', () => {
  assert.equal(digest(gzip), '489bcda3a690dd445e670f4ce521520149857536ae4eb146d9d8a419401f4a66')
  const original = systemPack(gzip)
  assert.equal(digest(original), 'e661a686d94e9e399a86f49f32172ef2c9cd620fbea75312492205204bc75eea')
  const d = new Eleven(gzip).drive
  assert.equal(d.volume.dirty, false)
  assert.throws(() => d.volume.write({ title: 'Try', author: '', source: 'HALT', instructions: '' }, true))
  assert.deepEqual(d.exportImage(), original)
  d.writeBlock(4871, new Uint8Array(512).fill(7))
  assert.equal(d.volume.dirty, true)
  const copy = d.exportImage()
  assert.throws(() => d.mount(new Uint8Array(2048)))
  assert.deepEqual(d.exportImage(), copy)
  d.system.restore()
  assert.deepEqual(d.exportImage(), original)
  d.eject()
  assert.throws(() => d.readBlock(0))
  d.volume.mount('trial.dsk', copy)
  assert.equal(d.protected, true)
  assert.throws(() => d.writeBlock(0, new Uint8Array(512)))
  assert.equal(d.readBlock(4871)[0], 7)
  assert.throws(() => d.seek(4872))
})

test('11/40 front panel stores sequential words in physical core and can single-step', () => {
  const m = new Eleven(gzip)
  const set = (word: number) => {
    for (let bit = 0; bit < m.addressBits; bit++) if ((m.switches ^ word) & (1 << bit)) m.action('bit' + bit)
  }
  set(0o1000)
  m.action('load')
  for (const word of [0o012700, 0o125252, 0]) { set(word); m.action('dep') }
  set(0o1000)
  m.action('load')
  m.action('exam')
  assert.equal(m.panel().data, 0o12700)
  m.action('exam')
  assert.equal(m.panel().address, 0o1002)
  assert.equal(m.panel().data, 0o125252)
  m.action('load')
  m.action('enable')
  m.action('start')
  assert.equal(m.running, false)
  m.action('cont')
  assert.equal(m.registers().R0, 0o125252)
  assert.equal(m.pc, 0o1004)
  assert.equal(m.running, false)
  m.action('run')
  m.step()
  assert.equal(m.running, false)
  assert.equal(m.panel().data, 0o125252)
  assert.ok(!m.deposit(0o1001, 0))
  set(0o200000)
  m.action('load')
  set(0o776)
  m.action('dep')
  assert.equal(m.core.ram[0o100000], 0o776)
})

test('UNIX changes on the RK05 survive restart, pause and image reimport', () => {
  const m = new Eleven(gzip)
  const s = new Session(m)
  s.rate = 500000
  s.crt.connected = true
  const wait = (pattern: RegExp) => {
    for (let i = 0; i < 90; i++) {
      s.advance(.1)
      if (pattern.test(s.crt.text)) return
    }
    assert.fail(s.crt.text)
  }
  function send(line: string) {
    for (const ch of line + '\r') assert.ok(s.key(ch.charCodeAt(0)))
  }
  function boot() {
    s.action('run')
    wait(/@$/)
    send('rkunix')
    wait(/login:$/)
    send('root')
    wait(/root\s+#$/)
  }
  boot()
  send('echo keeping-time > /tmp/note')
  wait(/note\s+#$/)
  send('sync')
  wait(/sync\s+#$/)
  s.pause()
  assert.equal(m.running, false)
  const saved = m.drive.exportImage()
  m.drive.system.restore()
  m.drive.volume.mount('test.dsk', saved)
  m.drive.protected = false
  s.restart()
  boot()
  send('cat /tmp/note')
  wait(/\nkeeping-time\s+#$/)
  assert.ok(m.drive.transfers > 0)
})

test('Uppercase Teletype input can boot UNIX and use the shell without the CRT', () => {
  const s = new Session(new Eleven(gzip))
  s.rate = 500000
  s.action('run')
  for (const line of ['', 'RKUNIX', 'ROOT', 'LS /BIN | WC']) {
    if (line) for (const ch of line + '\r') assert.ok(s.key(ch.charCodeAt(0)))
    for (let tick = 0; tick < 24; tick++) s.advance(.1)
  }
  assert.match(s.paper.text, /login: ROOT[\s\S]+63\s+63\s+#\s*$/)
  assert.equal(s.crt.text, '')
})
