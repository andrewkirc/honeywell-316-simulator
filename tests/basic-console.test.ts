import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BasicConsole, userProgram } from '../src/basic/console'
import { makeDisplay } from '../src/basic/host'
import { micros } from '../src/micros'
import { mediaFor } from '../src/micro-drive'
import { microIds } from '../src/exhibits-registry'
import { personal, readLink, readShelf, shareLink, updateShelf } from '../src/catalog'
import { driveSound, mediaGesture } from '../src/media-sound'
import type { Mechanics } from '../src/mechanics'

for (const id of microIds) {
  const def = micros[id]
  const m = def.createMachine()
  const drives = mediaFor(id, def, m)
  const display = makeDisplay(id, m)
  const t = new BasicConsole(id, display, drives, () => 0, () => {})
  const command = (line: string) => {
    t.submit(line)
    for (let i = 0; t.running && i < 100; i++) t.advance(.02)
  }
  test(id + ' · prompt, direct input, loops, save, reload, protection and interruption', () => {
    t.reset()
    for (const c of 'PRINT 11*4') t.key(c.charCodeAt(0))
    t.key(13)
    assert.match(m.text(), /44/)
    command('20 PRINT "ANSWER ";N*3')
    command('10 INPUT N')
    command('RUN')
    assert.ok(t.waiting)
    command('14')
    assert.match(m.text(), /ANSWER +42/)
    command('SAVE "WORK"')
    assert.equal(t.dirty, false)
    const d = drives[0], image = d.exportImage()
    assert.ok(d.volume.dirty)
    assert.equal(d.volume.catalog().files.at(-1)?.language, 'basic')
    command('NEW')
    assert.equal(t.engine.source(), '')
    d.eject()
    command('LOAD "WORK"')
    assert.match(m.text(), /DEVICE NOT READY/)
    d.volume.mount('Original', image)
    command('DIR')
    assert.match(m.text(), /WORK/)
    command('LOAD "WORK"')
    assert.match(t.engine.source(), /^10 INPUT N\n20 PRINT/)
    command('SAVE "SAFE"')
    assert.match(m.text(), /WRITE PROTECTED/)
    assert.deepEqual(d.exportImage(), image)
    assert.throws(() => t.load(userProgram('10 PRINT ('), true))
    assert.match(t.engine.source(), /^10 INPUT N/)
    command('10')
    command('20 GOTO 20')
    t.submit('RUN')
    t.advance(.016)
    assert.ok(t.running)
    t.stop()
    assert.equal(t.engine.state, 'stopped')
    assert.match(m.text(), /BREAK IN 20/)
    if (drives.length === 2) {
      command('SAVE "B:TRIP"')
      assert.equal(drives[1].volume.read(0).title, 'TRIP')
    }
  })
}

test('BASIC source, language and title survive save and untrusted link review', () => {
  let json = ''
  const storage = { getItem: () => json || null, setItem: (_key: string, value: string) => { json = value } }
  const listing = { language: 'basic' as const, title:'Sample', author:'', instructions:'', source:'10 PRINT 5' }
  updateShelf(storage, 'Sample', listing, 'c64.library.v1')
  const saved = readShelf(storage, 'c64.library.v1')[0]
  assert.deepEqual(saved, listing)
  const url = new URL(shareLink(personal(saved,'Saved'),'c64'))
  assert.match(url.hash, /^#c64\/bas=1\./)
  assert.deepEqual(readLink('#' + url.hash.split('/')[1]), personal(listing,'Shared'))
  assert.throws(() => readLink('#' + url.hash.split('/')[1].replace('bas=', 'asm=')))
})
test('Transport sound ignores directory scans, reacts to successful transfers once and distinguishes drive B', () => {
  const spec = micros['osborne-1'], m = spec.createMachine()
  const [first, second] = mediaFor('osborne-1', spec, m)
  const events: [string, number][] = []
  const audio = { unlock() {}, effect(name: string, n: number) { events.push([name, n]) } } as unknown as Mechanics
  const a = driveSound(first, audio), b = driveSound(second, audio, 1)
  first.volume.catalog()
  a()
  b()
  assert.equal(events.length, 0)
  m.readBlock!(0, 0)
  a()
  a()
  m.writeBlock!(1, 15, new Uint8Array(256))
  b()
  second.seek(0)
  mediaGesture(second, 'seek')
  b()
  assert.deepEqual(events, [['read', 0], ['seek', 15], ['write', 1], ['seek', -15]])
})
