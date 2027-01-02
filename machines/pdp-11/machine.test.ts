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

function switches(m: Eleven) {
  return (word: number) => {
    for (let bit = 0; bit < m.addressBits; bit++) if ((m.switches ^ word) & (1 << bit)) m.action('bit' + bit)
  }
}

test('11/40 front panel stores sequential words in physical core and can single-step', () => {
  const m = new Eleven(gzip)
  const set = switches(m)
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

test('11/40 console address is separate from the program counter and survives execution', () => {
  const m = new Eleven(gzip)
  const set = switches(m)
  // INC R0, BR .-2
  m.load({ start: 0o1000, words: new Map([[0o1000, 0o5200], [0o1002, 0o776], [0o2000, 0o4321]]) })
  m.action('start')
  for (let i = 0; i < 7; i++) m.step()
  assert.equal(m.pc, 0o1002)
  assert.equal(m.panel().data, 4) // R0 at speed
  assert.throws(() => m.action('start'), /no effect/)
  assert.throws(() => m.action('load'), /Halt/)
  assert.equal(m.running, true)
  assert.equal(m.pc, 0o1002)

  // HALT shows PC and PS. LOAD ADRS shows the switches in both rows of lamps.
  m.core.ps = 0o340
  m.action('enable')
  assert.equal(m.running, false)
  assert.equal(m.panel().address, 0o1002)
  assert.equal(m.panel().data, 0o340)
  m.core.ps = 0
  set(0o202000)
  m.action('load')
  assert.equal(m.panel().address, 0o202000)
  assert.equal(m.panel().data, 0o2000)
  set(0o2001)
  m.action('load')
  m.action('exam')
  assert.equal(m.panel().address, 0o2000)
  assert.equal(m.panel().data, 0o4321)
  assert.equal(m.pc, 0o1002)
  m.action('enable')
  m.action('cont')
  m.step()
  m.step()
  assert.equal(m.registers().R0, 5)

  // START goes back to the last console address, wherever the program went.
  m.action('enable')
  set(0o1000)
  m.action('load')
  m.action('cont')
  m.action('cont')
  m.action('enable')
  m.action('start')
  assert.equal(m.pc, 0o1000)
  assert.equal(m.registers().R0, 0)
  assert.equal(m.running, true)
  m.action('power')
  m.action('power')
  assert.equal(m.running, false)
  assert.equal(m.pc, 0o1000)
  assert.equal(m.overwritten, false)
})

test('11/40 console examines registers one by one and reports a missing address', () => {
  const m = new Eleven(gzip)
  const set = switches(m)
  for (let i = 0; i < 6; i++) m.core.r[i] = 0o100 + i
  set(0o777700)
  m.action('load')
  for (let i = 0; i < 6; i++) {
    m.action('exam')
    assert.equal(m.panel().address, 0o777700 + i)
    assert.equal(m.panel().data, 0o100 + i)
  }
  set(0o777701)
  m.action('load')
  set(0o4567)
  m.action('dep')
  assert.equal(m.registers().R1, 0o4567)
  set(0o400000)
  m.action('load')
  m.action('exam')
  assert.equal(m.panel().data, 0o177570)
  m.action('dep')
  m.action('exam')
  assert.equal(m.panel().data, 0o177570)
})

test('11/40 console shows PS after a step, R0 after HALT and the instruction in WAIT', () => {
  const m = new Eleven(gzip)
  // MOV #123456,R0 then WAIT or HALT
  const program = (last: number) => new Map([[0o1000, 0o12700], [0o1002, 0o123456], [0o1004, last]])
  m.load({ start: 0o1000, words: program(1) })
  m.action('step')
  assert.equal(m.panel().data, 8)
  m.action('run')
  m.step()
  assert.equal(m.panel().data, 1)
  assert.equal(m.panel().lights.wait, 1)
  m.load({ start: 0o1000, words: program(0) })
  m.action('run')
  m.step()
  m.step()
  assert.equal(m.running, false)
  assert.equal(m.panel().data, 0o123456)
  assert.equal(m.panel().address, 0o1006)
})

test('11/40 CONT with HALT down steps past a WAIT', () => {
  const m = new Eleven(gzip)
  m.core.ram[0o1000 >> 1] = 1 // WAIT
  m.core.ram[0o1002 >> 1] = 0o5200 // INC R0
  m.pc = 0o1000
  m.action('run')
  m.step()
  assert.ok(m.core.waiting)
  m.action('enable')
  assert.equal(m.running, false)
  m.action('cont')
  assert.equal(m.pc, 0o1004)
  assert.equal(m.core.r[0], 1)
})

test('Loading a listing switches a powered-off 11/40 back on', () => {
  const s = new Session(new Eleven(gzip))
  s.action('power')
  assert.equal(s.status, 'Off')
  s.load(s.cpu.programs.find(p => p.id === 'hello')!)
  assert.equal(s.cpu.power, true)
  assert.equal(s.status, 'Ready')
  s.action('run')
  assert.equal(s.cpu.running, true)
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
  // Look at kernel memory from the panel, then carry on.
  const set = switches(m)
  s.action('enable')
  const pc = m.pc
  set(0o1000)
  s.action('load')
  s.action('exam')
  s.action('exam')
  assert.ok(m.core.mmu)
  assert.equal(m.panel().lights.virtual, 0)
  s.action('enable')
  assert.equal(m.pc, pc)
  s.action('cont')
  send('who')
  wait(/root\s+tty8[^\n]*\s+#$/)
  assert.equal(m.panel().lights.virtual, 1)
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
  // START returns to 100000, where UNIX has overwritten the bootstrap.
  assert.throws(() => s.action('start'), /no effect/)
  send('ls /bin')
  wait(/\nwrite\s+#$/)
  for (const control of ['reset', 'power']) {
    assert.equal(m.overwritten, false)
    s.action(control)
    if (!m.power) s.action(control)
    assert.equal(m.pc, 0o100000)
    assert.equal(m.overwritten, true)
    s.restart()
    boot()
    send('ls /bin')
    wait(/\nwrite\s+#$/)
  }
})

test('Uppercase Teletype input can boot UNIX and use the shell without the CRT', () => {
  const s = new Session(new Eleven(gzip))
  s.rate = 500000
  s.action('run')
  for (const line of ['', 'RKUNIX', 'ROOT', 'LS /BIN | WC']) {
    if (line) for (const ch of line + '\r') assert.ok(s.key(ch.charCodeAt(0)))
    for (let tick = 0; tick < 24; tick++) s.advance(.1)
  }
  assert.match(s.paper.text, /LOGIN: ROOT[\s\S]+63\s+63\s+#\s*$/)
  assert.equal(s.crt.text, '')
})
