import type { Program } from '../../../src/computer'

export const petBasic: Program[] = [
  {
    id: 'basic-moon-moth', name: 'Moon moth', language: 'basic', category: 'Demos', medium: 'magazine',
    description: 'Grow a pair of striped wings out of the PET’s block and circle characters.',
    brief: 'Run to draw the moth. Change 87 on line 90 to 83 for heart-shaped markings.',
    instructions: 'The two POKEs on line 110 place matching marks on either side of the screen. Each number in DATA sets the width of one wing for a single row. Try changing the first 17 to 12 or replacing the shaded character 102 with 90 for a diamond pattern.',
    source: `10 PRINT CHR$(147);TAB(15);"MOON MOTH"
20 POKE 32906,77:POKE 32909,78
30 FOR Y=4 TO 21:READ W
40 P=32768+40*Y+19
50 FOR X=0 TO W-1
60 C=102:IF (X+Y) AND 2 THEN C=160
70 IF X<16-2*Y THEN C=32
80 IF X=0 OR X=W-1 THEN C=160
90 IF ABS(X-12)+ABS(Y-7)<3 THEN C=87
100 IF X=12 AND Y=7 THEN C=160
110 POKE P-X,C:POKE P+1+X,C
120 NEXT X:NEXT Y
125 FOR I=1 TO 22:PRINT:NEXT I
130 DATA 17,18,18,17,16,15,13,11,8
140 DATA 10,12,12,11,10,8,6,3,1`,
  },
  {
    id: 'basic-cursed-diamond', name: 'The cursed diamond', language: 'basic', category: 'Games', medium: 'cassette',
    description: 'Take gems from the vault and trick the PET into picking up the last one.',
    brief: 'Take 1, 2 or 3 diamonds with Return. Whoever takes the last one loses. Enter 0 to quit.',
    instructions: 'You go first. Each turn you and the PET take one to three diamonds from the right. The last gem is cursed. Can you leave the PET exactly five? If you get stuck, try taking two on your first turn. Enter 0 to quit.',
    source: `10 N=19:C=0
20 PRINT CHR$(147);CHR$(18);
30 PRINT " THE CURSED DIAMOND "
40 PRINT "TAKE THE LAST GEM AND LOSE."
50 FOR I=1 TO 19
60 G=87:IF I<=N THEN G=90
70 POKE 32927+2*I,G:NEXT I
80 PRINT:PRINT:PRINT:PRINT
90 IF C>0 THEN PRINT "PET TOOK";C
100 PRINT "GEMS LEFT";N
105 IF N=0 AND C=0 THEN 220
110 IF N=0 THEN PRINT "YOU WIN!":END
120 INPUT "TAKE 1-3 (0 QUITS)";T
130 IF T=0 THEN END
140 IF T<1 OR T>3 OR T<>INT(T) THEN 20
150 IF T>N THEN 20
160 N=N-T
170 IF N=0 THEN C=0:GOTO 20
180 C=(N-1) AND 3
190 IF C=0 THEN C=1+INT(3*RND(1))
200 IF C>N THEN C=N
210 N=N-C:GOTO 20
220 PRINT "PET WINS!"`,
  },
  {
    id: 'basic-byte-lamps', name: 'Eight lamps', language: 'basic', category: 'Demos', medium: 'cassette',
    description: 'See a decimal number in binary on eight lamps in the PET’s screen memory.',
    brief: 'Try 42, then 43. Press Return after each number. Enter -1 to finish.',
    instructions: 'Type a whole number from 0 to 255. A solid lamp means 1 and a hollow lamp means 0. Add the labels over the solid lamps to recover your number. Try 128, then 127, to see why a one-step change can flip every bit. Enter -1 to quit.',
    source: `10 N=165
20 PRINT CHR$(147);CHR$(18);
25 PRINT " EIGHT LAMPS "
30 PRINT:PRINT "DECIMAL";N:PRINT
40 FOR I=7 TO 0 STEP -1
50 X=4*(7-I)+3
60 PRINT TAB(X-2-(I<4));2^I;
70 B=INT(N/2^I) AND 1
80 POKE 33008+X,87-6*B
90 POKE 33088+X,48+B
100 NEXT I
110 FOR I=1 TO 7:PRINT:NEXT I
120 INPUT "BYTE 0-255 (-1 QUITS)";N
130 IF N=-1 THEN END
140 IF N<0 OR N>255 THEN 120
150 IF N<>INT(N) THEN 120
160 GOTO 20`,
  },
]
