import type { Program } from '../../../src/computer'

export const osborneBasic: Program[] = [
  {
    id: 'basic-terminal-bloom', name: 'Terminal bloom', language: 'basic', category: 'Demos', medium: 'magazine',
    description: 'Trace an eight-petal flower with a moving cursor on the Osborne’s five-inch screen.',
    brief: 'Run to draw the flower. Change 4 on line 40 to 3 or 6 and count the petals.',
    instructions: 'The escape sequence on line 10 tells the terminal to expect a row and a column. Line 70 adds 32 to each coordinate and prints a star there. Try replacing the star with a dot, or change the multiplier on line 40 to grow a different flower.',
    source: `10 PRINT CHR$(26);:E$=CHR$(27)+"="
20 FOR I=0 TO 400
30 A=6.2831853*I/400
40 R=COS(4*A)
50 X=INT(26+22.9*R*COS(A))
60 Y=INT(10.5+9*R*SIN(A))
70 PRINT E$;CHR$(32+Y);CHR$(32+X);"*";
80 NEXT I
90 PRINT E$;CHR$(53);CHR$(51);"TERMINAL BLOOM"`,
  },
  {
    id: 'basic-local-express', name: 'Local express', language: 'basic', category: 'Games', medium: 'floppy',
    description: 'Bring a train to the platform at speed one before the timetable runs out.',
    brief: 'Press A to accelerate, C to coast or B to brake. Reach the marker at speed 1. Q quits.',
    instructions: 'Each keypress spends one of 14 moves. A raises your speed by one, B lowers it by one and C leaves it alone. The train then advances by the new speed. Land exactly at the marker at speed 1. At speed 4, three taps of B will carry you 3 + 2 + 1 more miles. Press Q to quit.',
    keys: 'ACBQ',
    source: `10 D=25+INT(16*RND(1)):V=0:P=0:T=14
20 PRINT CHR$(26);"               LOCAL EXPRESS"
30 PRINT "MILES LEFT";D-P;"  SPEED";V;"  MOVES";T
40 PRINT:PRINT TAB(D+2);"[END]"
50 PRINT TAB(D+4);"V"
60 PRINT:PRINT STRING$(49,"=")
70 PRINT CHR$(27);"=";CHR$(37);CHR$(32+P);"[##]>"
80 PRINT:PRINT
90 IF P=D AND V=1 THEN PRINT "RIGHT ON TIME!":END
100 IF P=D THEN PRINT "TOO FAST!":END
110 IF T=0 THEN PRINT "OUT OF TIME!":END
120 PRINT "A FASTER   C COAST   B BRAKE   Q QUIT"
130 PRINT "REACH THE MARKER AT SPEED 1."
140 K$=INKEY$:IF K$="" THEN 140
150 IF K$="Q" THEN END
160 IF K$="A" THEN V=V+1
170 IF K$="B" AND V>0 THEN V=V-1
180 IF INSTR("ABC",K$)=0 THEN 140
190 T=T-1:P=P+V
200 IF P>D THEN PRINT "PAST THE STATION!":END
210 GOTO 20`,
  },
  {
    id: 'basic-pocket-calendar', name: 'Pocket calendar', language: 'basic', category: 'Demos', medium: 'floppy',
    description: 'Look up the weekday of a birthday or check a leap year on the portable CRT.',
    brief: 'Enter a year and month with Return. Try February 1900 and February 2000. Enter 0 to quit.',
    instructions: 'Use years 1600 through 9999 and months 1 through 12. Enter 0 at either prompt to exit. Compare February in 1900 and 2000. In the Gregorian calendar a century year needs to divide evenly by 400 to earn a leap day.',
    source: `10 DIM N(12),M$(12)
20 FOR I=1 TO 12:READ M$(I),N(I):NEXT I
30 DATA JAN,31,FEB,28,MAR,31,APR,30,MAY,31,JUN,30
40 DATA JUL,31,AUG,31,SEP,30,OCT,31,NOV,30,DEC,31
50 PRINT CHR$(26);"POCKET CALENDAR    0 QUITS"
60 INPUT "YEAR (1600-9999)";Y
70 IF Y=0 THEN END
80 IF Y<1600 OR Y>9999 OR Y<>INT(Y) THEN 60
90 INPUT "MONTH (1-12)";M
100 IF M=0 THEN END
110 IF M<1 OR M>12 OR M<>INT(M) THEN 90
120 N(2)=28
130 IF Y MOD 4=0 THEN N(2)=29
140 IF Y MOD 100=0 THEN N(2)=28
150 IF Y MOD 400=0 THEN N(2)=29
160 A=Y-1
170 D=Y+INT(A/4)-INT(A/100)+INT(A/400)
180 IF M=1 THEN 200
190 FOR I=1 TO M-1:D=D+N(I):NEXT I
200 PRINT CHR$(26);TAB(22);M$(M);Y
210 PRINT:PRINT "       SU    MO    TU    WE    TH";
220 PRINT "    FR    SA"
230 FOR I=1 TO N(M)
240 X=(D+I-1) MOD 7
250 PRINT TAB(7+6*X);RIGHT$(STR$(I),2);
260 IF X=6 THEN PRINT
270 NEXT I
280 PRINT:PRINT:PRINT "0 QUITS":GOTO 60`,
  },
]
