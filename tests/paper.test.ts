import assert from 'node:assert/strict'
import test from 'node:test'
import { Paper, menuPrintout } from '../src/paper'
import { menus } from '../machines/h316/programs/lessons'

test('printing consumes queued characters in order and keeps trailing feeds', () => {
  const paper = new Paper()
  paper.enqueue('Hi')
  assert.equal(paper.text, '')
  assert.equal(paper.pending, 2)
  paper.advance(1)
  assert.equal(paper.text, 'H')
  const revision = paper.revision
  paper.enqueue('!\r\nBye\n\n')
  paper.advance(20)
  assert.equal(paper.pending, 0)
  assert.equal(paper.column, 0)
  assert.equal(paper.text, 'HI!\nBYE\n\n')
  assert.deepEqual(paper.lines, ['HI!', 'BYE', '', ''])
  assert.ok(paper.revision > revision)
})

test('return overtypes individual characters without erasing neighbors', () => {
  const paper = new Paper()
  paper.enqueue('ABCDEF\rX Z')
  paper.advance(Infinity)
  assert.equal(paper.text, 'XBZDEF')
  assert.equal(paper.column, 3)
  paper.enqueue('\tZ\r\tY\0\x07\x7f')
  paper.advance(Infinity)
  assert.equal(paper.text, 'XBZDEF  Y')
  assert.equal(paper.column, 9)
})

test('the Model 33 prints capitals, cannot backspace and passes on the original bytes', () => {
  const paper = new Paper()
  const frames: number[] = []
  paper.onStrike = frame => frames.push(frame)
  paper.enqueue('abc xyz')
  paper.enqueueFrame(0xe1)
  paper.enqueue('{\b\b!')
  paper.advance(Infinity)
  assert.equal(paper.text, 'ABC XYZA{!')
  assert.equal(paper.column, 10)
  assert.deepEqual(frames, [97,98,99,32,120,121,122,0xe1,123,8,8,33])
})

test('the right margin wraps once, even when a full line ends with LF', () => {
  const paper = new Paper()
  const full = 'X'.repeat(72)
  paper.enqueue(full + '\n' + full + 'Y')
  paper.advance(Infinity)
  assert.deepEqual(paper.lines, [full, full, 'Y'])
  assert.equal(paper.feeds, 2)
  assert.equal(paper.column, 1)
})

test('clearing paper also discards pending output and returns the carriage', () => {
  const paper = new Paper()
  paper.enqueue('A\nBCD')
  paper.advance(3)
  const revision = paper.revision
  paper.clear()
  assert.ok(paper.revision > revision)
  assert.equal(paper.pending, 0)
  assert.equal(paper.column, 0)
  assert.equal(paper.feeds, 0)
  assert.deepEqual(paper.lines, [''])
  paper.enqueue('New')
  paper.advance(Infinity)
  assert.equal(paper.text, 'NEW')
})

test('long runs bound the queue and paper history without losing print order', () => {
  const paper = new Paper()
  const body = '0123456789'.repeat(900)
  paper.enqueue(body + '\nEND')
  assert.equal(paper.pending, 8192)
  paper.advance(Infinity)
  assert.equal(paper.text.replaceAll('\n', ''), body + 'END')
  paper.clear()
  for (let i = 0; i < 500; i++) paper.enqueue(i + '\n')
  paper.advance(Infinity)
  assert.equal(paper.feeds, 500)
  assert.equal(paper.lines.length, 400)
  assert.equal(paper.lines[0], '101')
  assert.ok(paper.text.endsWith('499\n'))
})

test('all kitchen menus print as complete uppercase ASCII slips within 68 columns', () => {
  for (const menu of menus) {
    const slip = menuPrintout(menu)
    assert.match(slip, /^HONEYWELL 316 +KITCHEN COMPUTER +MENU \d\d\nREGISTER A +[01 ]+\n/)
    assert.match(slip, /\nSTARTER +.+\nENTREE +.+\nSIDE +.+\nDESSERT +.+\n\nPREPARATION +SERVES 4\n/)
    assert.doesNotMatch(slip, /[^ -~\n]|[a-z?]/)
    assert.ok(slip.endsWith('.\n'))
    assert.ok(slip.split('\n').every((line) => line.length <= 68))
    const paper = new Paper()
    paper.enqueue(slip)
    paper.advance(Infinity)
    assert.equal(paper.text, slip)
  }
  const slips = menus.map((menu) => menuPrintout(menu).replace(/\s+/g, ' '))
  assert.match(slips[0], /1\/2 CUP ORANGE JUICE.*6-8 MINUTES/)
  assert.match(slips[1], /1 1\/2 LB SLICED MUSHROOMS/)
  assert.match(slips[2], /10 1\/2 OZ CAN.*375 DEG\. F/)
  assert.match(slips[4], /0100 0101 0011 0111.*RATATOUILLE.*SAUTE/)
  assert.match(slips[5], /CONSOMME/)
  assert.match(slips[7], /CHICKEN A LA KING.*1\/4 CUP CHOPPED PIMIENTOS/)
})
