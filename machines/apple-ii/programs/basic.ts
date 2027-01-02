import type { Program } from '../../../src/computer'

export const appleBasic: Program[] = [
  {
    id: 'basic-ice-giant', name: 'Ice giant', language: 'basic', category: 'Demos', medium: 'magazine',
    description: 'Paint a striped planet and tilt a gold ring across its face in 40-column color.',
    brief: 'Run to draw the planet. Change the seven colors on line 100 to invent another world.',
    instructions: 'Each horizontal line is a slice of the planet. Line 60 reads a new color every five rows. Try 13, 9, 1, 11, 3, 2, 6 in the DATA line. Change the minus sign on line 120 to a plus to tilt the ring the other way.',
    source: `10 GR:COLOR=15
20 FOR S=1 TO 72
30 PLOT INT(RND(1)*40),INT(RND(1)*40)
40 NEXT S
50 FOR Y=-15 TO 15
60 IF Y/5=INT(Y/5) THEN READ C
70 COLOR=C:W=INT(.7*SQR(225-Y*Y))
80 HLIN 20-W,20+W AT 20+Y
90 NEXT Y
100 DATA 15,14,7,6,3,2,2
110 FOR X=-18 TO 18
120 Y=19-INT(X/3)
130 H=INT(SQR(324-X*X)/3)
140 COLOR=9:VLIN Y+H,Y+H+2 AT 20+X
150 COLOR=13:PLOT 20+X,Y+H
155 Z=Y-H
160 IF ABS(X)>10 THEN VLIN Z,Z+1 AT 20+X
170 NEXT X
180 PRINT "          I C E   G I A N T"`,
  },
  {
    id: 'basic-pond-hop', name: 'Pond hop', language: 'basic', category: 'Games', medium: 'floppy',
    description: 'Land a tiny frog on the far lily pad in four jumps or fewer.',
    brief: 'Try a spring of 9 and press Return. Use the trail to aim again. Enter 0 to quit.',
    instructions: 'Choose a whole number from 1 to 17 and press Return. The frog starts each jump from the left pad. Each extra unit of spring carries it two more columns. Follow the colored arcs and the distance hints to land on the green pad in four tries. Enter 0 to quit.',
    source: `10 GR:COLOR=2
20 FOR Y=34 TO 39:HLIN 0,39 AT Y
30 NEXT Y
32 COLOR=7:FOR I=1 TO 35
34 PLOT INT(RND(1)*40),INT(RND(1)*24)
36 NEXT I
40 T=5+INT(13*RND(1)):L=2+2*T
50 COLOR=12:HLIN 0,4 AT 34
60 HLIN L-1,L+1 AT 34
70 COLOR=13:HLIN 1,3 AT 33
80 PLOT 1,32:PLOT 3,32
90 PRINT "POND HOP"
100 FOR J=1 TO 4
105 PRINT "JUMP ";J;"/4  ";
110 INPUT "SPRING 1-17 (0 QUITS)";P
120 IF P=0 THEN END
130 IF P<1 OR P>17 OR P<>INT(P) THEN 105
140 COLOR=7+2*J
150 FOR X=0 TO 2*P
160 PLOT X+2,33-INT(X*(2*P-X)/10)
170 FOR D=1 TO 32:NEXT D
180 NEXT X
190 IF P=T THEN 250
200 IF P<T THEN PRINT "SHORT ";2*(T-P)
210 IF P>T THEN PRINT "OVER ";2*(P-T)
220 NEXT J
230 PRINT "SPLASH! TRY SPRING ";T
240 END
250 COLOR=13:HLIN L-1,L+1 AT 33
260 PLOT L-1,32:PLOT L+1,32
270 PRINT "SAFE ON JUMP ";J;"!"`,
  },
  {
    id: 'basic-orbit-math', name: 'Orbit math', language: 'basic', category: 'Demos', medium: 'floppy',
    description: 'Turn a multiplication table into a high-resolution curve made of straight lines.',
    brief: 'Enter 2 for a heart or 3 for a pair of lobes. Press Return after each number. Enter 0 to finish.',
    instructions: 'Picture 120 pins around a ring, numbered from 0. Each line joins a pin to its number times the multiplier, wrapping around the ring. Try 2, 3 and 5 to see how many lobes appear. Enter 0 to leave the last drawing on screen.',
    source: `10 HGR
20 PRINT "ORBIT MATH   0 QUITS"
30 INPUT "MULTIPLIER (2-12)";M
40 IF M=0 THEN END
50 IF M<2 OR M>12 OR M<>INT(M) THEN 30
60 HGR:HCOLOR=3
70 FOR I=0 TO 119
80 A=I*6.2831853/120
90 X=139+104*COS(A):Y=79+73*SIN(A)
100 HPLOT X,Y
105 B=M*A
110 HPLOT TO 139+104*COS(B),79+73*SIN(B)
120 NEXT I
130 GOTO 20`,
  },
]
