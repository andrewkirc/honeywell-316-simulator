import type { Program } from '../../../src/computer'

export const c64Basic: Program[] = [
  {
    id: 'basic-neon-twist', name: 'Neon twist', language: 'basic', category: 'Demos', medium: 'magazine',
    description: 'Weave two rainbow ribbons with a sine wave, a solid block and seven colors.',
    brief: 'Run to weave the ribbons. Edit line 40 to change their colors.',
    instructions: 'The first pair of POKEs sets the border and background. Each 160 draws a solid block, and the matching color goes into color RAM. Subtracting P from the last address draws a second ribbon upside down. Try changing X/4 to X/2 on line 60.',
    source: `10 POKE 53280,6:POKE 53281,0
20 PRINT CHR$(147);TAB(15);"NEON TWIST"
30 FOR I=0 TO 6:READ C(I):NEXT I
40 DATA 4,10,8,7,13,3,14
50 FOR X=0 TO 39
60 Y=9+INT(7*SIN(X/4))
70 FOR I=0 TO 6
80 P=40*(Y+I)+X
90 POKE 1024+P,160:POKE 55296+P,C(I)
100 POKE 2023-P,160:POKE 56295-P,C(I)
110 NEXT I
120 NEXT X
130 FOR I=1 TO 22:PRINT:NEXT I`,
  },
  {
    id: 'basic-comet-camera', name: 'Comet camera', language: 'basic', category: 'Games', medium: 'floppy',
    description: 'Snap five pictures of a fast yellow comet as it crosses the green viewfinder.',
    brief: 'Press Space when the dot is above the green strip. Take five shots or press Q to quit.',
    instructions: 'The comet keeps crossing until you press Space. Score one point if the dot is directly above any green block. The viewfinder moves for the next shot. Try for five hits. Q quits. For a slower comet, increase 18 on line 120.',
    keys: ' Q',
    source: `10 POKE 53281,0:S=0
20 FOR R=1 TO 5
30 POKE 53280,6:PRINT CHR$(147);
40 PRINT "COMET CAMERA   SHOT";R;"/ 5"
50 PRINT "SPACE TO SNAP    Q TO QUIT"
52 PRINT "AIM ABOVE THE GREEN STRIP."
54 FOR I=1 TO 45
56 P=160+INT(760*RND(1))
58 IF P<480 OR P>559 THEN POKE 1024+P,46
59 NEXT I
60 T=5+INT(30*RND(1))
70 FOR I=T-2 TO T+2
80 POKE 1544+I,160:POKE 55816+I,5
90 NEXT I
100 X=0:D=1
110 POKE 1504+X,81:POKE 55776+X,7
120 FOR W=1 TO 18
130 GET K$:IF K$="Q" THEN END
140 IF K$=" " THEN 200
150 NEXT W
160 POKE 1504+X,32:X=X+D
170 IF X=0 OR X=39 THEN D=-D
180 GOTO 110
200 IF ABS(X-T)>2 THEN 230
210 S=S+1:POKE 53280,5
220 PRINT "GOT IT!":GOTO 240
230 POKE 53280,2:PRINT "MISSED!"
240 PRINT "PHOTOS";S;"/ 5"
250 FOR I=1 TO 800:NEXT I
260 NEXT R`,
  },
  {
    id: 'basic-sprite-stamp', name: 'Sprite stamp', language: 'basic', category: 'Demos', medium: 'floppy',
    description: 'Redraw a heart one byte at a time and see the VIC-II display the same stamp in three colors.',
    brief: 'Try row 1 and byte 255 to fill the top edge. Enter 0 at the row prompt to finish.',
    instructions: 'Enter a row from 1 to 8, then a value from 0 to 255. Each bit controls a dot. Try 129 for the two outside dots or 24 for the middle pair. All three sprite pointers share the pattern at 13 times 64, so one POKE changes every copy. Enter 0 at the row prompt or -1 at the byte prompt to finish.',
    source: `10 POKE 53280,0:POKE 53281,0
20 FOR I=832 TO 894:POKE I,0:NEXT I
30 FOR I=0 TO 2
40 POKE 2040+I,13:POKE 53287+I,3+2*I
50 POKE 53248+2*I,70+70*I
60 POKE 53249+2*I,176
70 NEXT I
80 POKE 53277,7:POKE 53271,7
90 POKE 53269,7
100 FOR I=1 TO 8:READ A(I):NEXT I
110 DATA 102,255,255,255,126,60,24,0
120 PRINT CHR$(147);"SPRITE STAMP"
130 PRINT "ROW  BYTE   128 ... 1"
140 FOR I=1 TO 8
150 POKE 829+3*I,A(I)
160 PRINT I;TAB(5);A(I);TAB(12);
170 FOR J=7 TO 0 STEP -1
180 B=INT(A(I)/2^J) AND 1
190 PRINT MID$(".#",B+1,1);
200 NEXT J:PRINT:NEXT I
210 INPUT "ROW (1-8, 0 QUITS)";R
220 IF R=0 THEN END
230 IF R<1 OR R>8 OR R<>INT(R) THEN 120
240 INPUT "BYTE (0-255, -1 QUITS)";V
250 IF V=-1 THEN END
260 IF V<0 OR V>255 THEN 120
265 IF V<>INT(V) THEN 120
270 A(R)=V:GOTO 120`,
  },
]
