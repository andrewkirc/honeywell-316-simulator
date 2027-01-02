import assert from 'node:assert/strict'
import test from 'node:test'
import { Basic } from '../src/basic/engine'
import type { BasicIO } from '../src/basic/io'

function rig(id = 'pet-2001') {
  const memory = new Uint8Array(65536)
  const events: [string, number[]][] = []
  let keys = '', output = ''
  const io: BasicIO = {
    print(s) { output += s },
    column() { return output.length - output.lastIndexOf('\n') - 1 },
    peek(at) { return memory[at & 65535] },
    poke(at, value) { memory[at & 65535] = value },
    getKey() {
      const c = keys.charAt(0)
      keys = keys.slice(1)
      return c
    },
    device(name, args) {
      events.push([name,args])
      if (name === 'HGR' && id !== 'apple-ii') throw Error('UNSUPPORTED ON THIS MACHINE')
      return name === 'PDL' ? 127 : name === 'SCRN' ? 4 : 0
    },
  }
  const b = new Basic(io, id)
  function pump() {
    for (let i = 0; i < 100 && b.state === 'running'; i++) b.tick(50)
    return output
  }
  function submit(line: string) {
    output = ''
    b.submit(line)
    return pump()
  }
  function run(source: string) { b.load(source); return submit('RUN') }
  return { b, keys: (s: string) => { keys += s }, out: () => output, pump, submit, run, memory, events }
}

test('stored and immediate programs share variables and preserve the listing', () => {
  const { b, submit } = rig()
  submit('40 END')
  submit('10 A=3')
  submit('30 PRINT "ANSWER";A')
  submit('20 A=A+6')
  submit('20 A=A*2')
  submit('40')
  assert.equal(b.source(), '10 A=3\n20 A=A*2\n30 PRINT "ANSWER";A')
  assert.equal(submit('list 20-30'), '20 A=A*2\n30 PRINT "ANSWER";A\n')
  assert.equal(submit('list -10'), '10 A=3\n')
  assert.equal(submit('LIST 30'), '30 PRINT "ANSWER";A\n')
  assert.equal(submit('run'), 'ANSWER 6 \n')
  assert.equal(submit('?a+1'), ' 7 \n')
  assert.equal(submit('CLR:PRINT A'), ' 0 \n')
  submit('DEL 10-20')
  assert.equal(b.source(), '30 PRINT "ANSWER";A')
  submit('NEW')
  assert.equal(b.source(), '')
  assert.equal(submit('RUN'), '')
})

test('load is atomic and accepts CRLF, BOM, compact lines, comments, and quoted delimiters', () => {
  const { b, submit } = rig()
  b.load('\uFEFF30 REM : " \r\n10?"a,b:c";\r\n20 PRINT "end" \' 33:END')
  const original = b.source()
  for (const bad of ['10 PRINT 1\n20 A=', 'PRINT 3', '10 FOR X=1', '70000 PRINT 1', '10 REM ' + 'X'.repeat(1200)]) {
    assert.throws(() => b.load(bad))
    assert.equal(b.source(), original)
  }
  assert.match(submit('20 A=1+'), /SYNTAX ERROR IN 20/)
  assert.equal(b.source(), original)
  assert.equal(submit('RUN'), 'A,B:CEND\n')
  assert.equal(b.error, '')
  assert.equal(submit('LIST 10'), '10 ?"A,B:C";\n')
  assert.equal(b.source(), original)
})

test('numeric precedence, comparisons, signed boolean operators and integer arithmetic', () => {
  const { submit } = rig('osborne-1')
  assert.equal(submit('PRINT -2^2;2^-2;2+3*4;9 MOD 4;7\\2'), '-4  .25  14  1  3 \n')
  assert.equal(submit('?2=2;2<>2;NOT 1=1;255 AND 7;NOT 0;0 OR 3;6 XOR 5'), '-1  0  0  7 -1  3  3 \n')
  assert.equal(submit('?INT(-.5);FIX(-.5);SQR(81);SGN(-6);ABS(-2);SIN(0);COS(0)'), '-1  0  9 -1  2  0  1 \n')
  assert.equal(submit('DEF FN D(X)=X*2:X=7:PRINT FND(6);X'), ' 12  7 \n')
  assert.equal(submit('?&HFF;&O77;HEX$(31);OCT$(31)'), ' 255  63 1F37\n')
})

test('string functions, print zones, semicolons, variable types and character codes', () => {
  const { submit } = rig()
  assert.equal(submit('A$="abcde":?LEFT$(A$,2)+MID$(A$,3,1);RIGHT$(A$,2);RIGHT$(A$,0);'), 'ABCDE')
  assert.equal(submit('PRINT TAB(5);"K";SPC(2);CHR$(65);STRING$(3,"Y")'), '     K  AYYY\n')
  assert.equal(submit('?"X","Y"'), 'X         Y\n')
  assert.equal(submit('PRINT STR$(2.5);LEN("X");ASC("A");INSTR("BANANA","AN");VAL("-12.5FEET")'), ' 2.5 1  65  2 -12.5 \n')
  assert.equal(submit('?CHR$(147);CHR$(97);'), String.fromCharCode(147,97))
  assert.equal(submit('LET N%=2.8:PRINT N%'), ' 2 \n')
  assert.match(submit('A$=1'), /TYPE MISMATCH/)
  assert.match(submit('PRINT "A"+2'), /TYPE MISMATCH/)
  assert.match(submit('N%=32768'), /ILLEGAL QUANTITY/)
  assert.match(submit('?ASC("")'), /ILLEGAL QUANTITY/)
  assert.equal(rig('osborne-1').submit('PRINT "Mixed"'), 'Mixed\n')
})

test('FOR / NEXT nests, resumes after subroutines and supports downward and comma-separated loops', () => {
  const { run } = rig()
  assert.equal(run('10FORI=1TO2:FOR J=3TO1STEP-1:GOSUB50:NEXTJ,I:END\n50 ?I*10+J;:RETURN'), ' 13  12  11  23  22  21 ')
  assert.equal(run('10 FOR X=1 TO 3\n20 GO SUB 100\n30 NEXT:END\n100 FOR Y=1 TO 8:PRINT X;:RETURN'), ' 1  2  3 ')
  assert.match(run('10 NEXT I'), /NEXT WITHOUT FOR/)
  assert.match(run('10 RETURN'), /RETURN WITHOUT GOSUB/)
})

test('IF skips the rest of a physical line, nested ELSE and ON branches preserve continuations', () => {
  const { run } = rig()
  assert.equal(run('10 IF 0 THEN ?9:?8\n20 IF 1 THEN IF 0 THEN ?1 ELSE ?"T"; ELSE ?"F"\n30 ?"K"'), 'TK\n')
  assert.equal(run('10 X=2:ON X GOSUB 100,200:?"OK":END\n100 END\n200 ?"Y";:RETURN'), 'YOK\n')
  assert.equal(run('10 I=I+1:IFI<3THEN10\n20 IF I=3 GOTO40\n30 END\n40 ON0GOTO10:?I'), ' 3 \n')
  assert.equal(run('10 ON 1 GOTO 30,10\n20 END\n30 ?42'), ' 42 \n')
  assert.match(run('10 IF 1 THEN 900'), /UNDEFINED STATEMENT ERROR IN 10/)
})

test('READ, RESTORE and multidimensional numeric and string arrays use zero-based inclusive bounds', () => {
  const { run, submit } = rig()
  assert.equal(run('10 DIM A(1,2),B$(2):READ A(0,0),A(1,2),B$(2),C$\n20 DATA 2,3,"x:y,1",mixed data\n30 ?A(0,0)+A(1,2);B$(2);C$\n40 RESTORE 20:READ X:?X'), ' 5 X:Y,1MIXED DATA\n 2 \n')
  assert.equal(submit('RESTORE: READ X(10):?X(10);X(0)'), ' 2  0 \n')
  assert.match(submit('DIM A(5)'), /REDIM/)
  assert.match(submit('PRINT X(11)'), /BAD SUBSCRIPT/)
  assert.match(submit('PRINT A(0)'), /BAD SUBSCRIPT/)
  assert.match(run('10 READ X'), /OUT OF DATA/)
})

test('INPUT suspends on the same statement, retries malformed fields, and resumes at the following colon', () => {
  const { b, run, submit } = rig()
  assert.equal(run('10 INPUT "pair";A$,N:?A$;N*2\n20 END'), 'PAIR? ')
  assert.equal(b.state, 'input')
  assert.equal(b.line, 10)
  assert.equal(submit('a,no'), '?REDO FROM START\nPAIR? ')
  assert.equal(submit('"a,b",4.5'), 'A,B 9 \n')
  assert.equal(b.state, 'ready')
  assert.equal(submit('LINE INPUT "NAME:",X$:?X$'), 'NAME:')
  assert.equal(submit('alice, bob'), 'ALICE, BOB\n')
})

test('GET and INKEY$ poll Commodore and Osborne keyboards while Apple GET waits for a character', () => {
  const { keys, run } = rig('c64')
  keys('AB')
  assert.equal(run('10 GET A$:?A$;INKEY$;LEN(INKEY$)'), 'AB 0 \n')
  const apple = rig('apple-ii')
  apple.b.submit('GET K$,J$:PRINT K$;J$')
  apple.b.tick(3)
  assert.equal(apple.b.state, 'running')
  apple.keys('K')
  apple.b.tick(3)
  assert.equal(apple.b.state, 'running')
  apple.keys('J')
  assert.equal(apple.pump(), 'KJ\n')
})

test('PEEK, POKE, signed addresses and display operations go through the hardware hooks', () => {
  const { submit, events, memory } = rig('apple-ii')
  assert.equal(submit('POKE -16368, 65: ?PEEK(49168)'), '65\n')
  assert.equal(memory[49168], 65)
  assert.match(submit('POKE 16,256'), /ILLEGAL QUANTITY/)
  assert.equal(submit('HOME:GR:COLOR=15:PLOT 1,2:HLIN 0,7 AT 3:VLIN 1,4 AT 5:PRINT SCRN(1,2);PDL(0)'), '4127\n')
  assert.equal(submit('HGR:HCOLOR=3:HPLOT 1,2 TO 20,20 TO 40,2:TEXT:HTAB 4:VTAB 2'), '')
  assert.deepEqual(events, [
    ['HOME', []], ['GR', []], ['COLOR', [15]], ['PLOT', [1,2]], ['HLIN', [0,7,3]], ['VLIN', [1,4,5]],
    ['SCRN', [1,2]], ['PDL', [0]], ['HGR', []], ['HCOLOR', [3]], ['HPLOT', [1,2]], ['HPLOT TO', [20,20]],
    ['HPLOT TO', [40,2]], ['TEXT', []], ['HTAB', [4]], ['VTAB', [2]],
  ])
  assert.match(rig().run('10 HGR'), /UNSUPPORTED ON THIS MACHINE ERROR IN 10/)
})

test('STOP / CONT survives immediate queries and an external break during INPUT', () => {
  const { run, b, submit, out } = rig()
  assert.equal(run('10 X=9:STOP:PRINT X\n20 INPUT A:PRINT A'), 'BREAK IN 10\n')
  assert.equal(b.state, 'stopped')
  assert.equal(submit('?X'), ' 9 \n')
  assert.equal(submit('CONT'), ' 9 \n? ')
  b.stop()
  assert.match(out(), /BREAK IN 20/)
  assert.equal(submit('CONT'), '? ')
  assert.equal(b.line, 20)
  assert.equal(submit('6'), ' 6 \n')
  assert.equal(b.state, 'ready')
  assert.match(submit('CONT'), /CAN'T CONTINUE/)
})

test('bounded ticks, LIST output, looping, error recovery and memory guards', () => {
  const { b, submit, run, out } = rig('osborne-1')
  b.load('10 PRINT "Z";:GOTO 10')
  b.submit('RUN')
  b.tick(10)
  assert.equal(out(), 'ZZZZZ')
  b.stop()
  assert.equal(b.state, 'stopped')
  assert.equal(submit('NEW'), '')
  assert.equal(run('10 X=1:WHILE X<4:?X;:X=X+1:WEND'), ' 1  2  3 ')
  assert.match(run('10 X=7\n20 PRINT X/0'), /DIVISION BY ZERO ERROR IN 20/)
  assert.equal(submit('PRINT 2+2'), ' 4 \n')
  assert.equal(b.error, '')
  assert.match(run('10 DIM K(99999,99999)'), /OUT OF MEMORY/)
  assert.match(run('10 GOSUB 10'), /OUT OF MEMORY/)
  assert.match(run('10 A$=STRING$(255,"X")+"Y"'), /STRING TOO LONG/)
  assert.match(run('10 DEF FN A(X)=FNA(X)\n20 PRINT FNA(1)'), /FORMULA TOO COMPLEX/)
  assert.match(submit('?'+ '('.repeat(200)+'1'+')'.repeat(200)), /FORMULA TOO COMPLEX/)
  assert.match(submit('PRINT 1E999'), /OVERFLOW/)
  assert.throws(() => b.load('10 REM ' + 'A'.repeat(65536)), /PROGRAM TOO LONG/)
})

test('RND stays in [0,1), repeats the previous sample and accepts a reproducible seed', () => {
  const { submit } = rig()
  const values = submit('PRINT RND(-10);RND(0);RND(1);RND(-10)').trim().split(/\s+/).map(Number)
  assert.ok(values.every(x => x >= 0 && x < 1))
  assert.equal(values[0], values[1])
  assert.notEqual(values[0], values[2])
  assert.equal(values[0], values[3])
})
