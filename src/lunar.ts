export const lunar = {
  title: 'Lunar landing',
  description: 'Descend the last 42 meters to the Moon. Time your burns for a soft landing.',
  goal: 'Touch down at 2 m/s or less.',
  instructions:
    'At each prompt, press 0 (coast) through 5 (full burn). Each turn adds 2 m/s to DOWN, then subtracts your burn. A negative speed means you’re climbing. Set sense switch 1 before Run for a smaller tank.',
  choices: ['0', '1', '2', '3', '4', '5'],
  source: String.raw`; LUNAR LANDING  /  H316 AND ASR-33 ON LINE
; One digit per turn. Altitude in meters, DOWN in m/s.
; Switch 1 selects a short fuel load before launch.
        ORG 100
START:  OCP 104
        LDA HEIGHT
        STA ALT
        LDA RATE
        STA DOWN
        LDA TANK
        SR1
        LDA SHORT
        STA FUEL
        JST PRINT
        TEXT "\nLUNAR LANDING   SAFE AT 0-2 M/S\n"
        TEXT "ALT DOWN FUEL BURN 0-5\n"
        DEC 0

; Print one row of the flight log, including the final row.
REPORT: LDA ALT
        JST NUMBER
        JST PRINT
        TEXT "  "
        DEC 0
        LDA DOWN
        JST NUMBER
        JST PRINT
        TEXT "  "
        DEC 0
        LDA FUEL
        JST NUMBER
        LDA ALT
        SNZ
        JMP TOUCH
        LDA FUEL
        SNZ
        JMP EMPTY

; Reverse the line for one digit. Ignore CR and LF on tape.
ASK:    JST PRINT
        TEXT "  ? "
        DEC 0
        OCP 4
READ:   INA 1004
        JMP READ
        CAS CR
        SKP
        JMP READ
        CAS LF
        SKP
        JMP READ
        OCP 104
        SUB ZERO
        SPL
        JMP BAD
        CAS MAX
        JMP BAD
        NOP
        STA BURN
        ADD ZERO
        JST OUT
        LDA FUEL
        SUB BURN
        SPL
        JMP LOW
        STA FUEL
        LDA LF
        JST OUT

; Each burn lasts one second. Positive speed is downward.
FLY:    LDA DOWN
        ADD GRAV
        SUB BURN
        STA DOWN
        LDA ALT
        SUB DOWN
        SPL
        CRA          ; Clamp the display at the surface
        STA ALT
        JMP REPORT

BAD:    JST PRINT
        TEXT "USE 0-5\n"
        DEC 0
        JMP REPORT
LOW:    JST PRINT
        TEXT " LOW FUEL\n"
        DEC 0
        JMP REPORT
EMPTY:  JST PRINT
        TEXT "  COAST\n"
        DEC 0
        CRA
        STA BURN
        JMP FLY

TOUCH:  LDA DOWN
        CAS SAFE
        JMP CRASH
        NOP
        JST PRINT
        TEXT "  SAFE LANDING\n"
        DEC 0
        JMP DONE
CRASH:  JST PRINT
        TEXT "  CRASH\n"
        DEC 0
DONE:   HLT
        JMP START

; JST PRINT saves the address of the next word. Walk the
; inline text, then return just past its zero terminator.
PRINT:  DEC 0
NEXT:   LDA* PRINT
        SNZ
        JMP ENDSTR
        JST OUT
        IRS PRINT
        JMP NEXT
ENDSTR: IRS PRINT
        JMP* PRINT

; Keep the magnitude in B while printing the sign.
; DIV splits the pair 0:B into tens in A and units in B.
NUMBER: DEC 0
        SPL
        JMP NEG
        IAB
        LDA SPACE
        JMP SIGN
NEG:    TCA
        IAB
        LDA MINUS
SIGN:   JST OUT
        CRA
        DIV TEN
        ADD ZERO
        JST OUT
        IAB
        ADD ZERO
        JST OUT
        JMP* NUMBER
OUT:    DEC 0
SEND:   OTA 4
        JMP SEND
        JMP* OUT

HEIGHT: DEC 42
RATE:   DEC 7
TANK:   DEC 20
SHORT:  DEC 18
GRAV:   DEC 2
SAFE:   DEC 2
MAX:    DEC 5
TEN:    DEC 10
ZERO:   DEC 48       ; ASCII digit zero
MINUS:  DEC 45
SPACE:  DEC 32
CR:     DEC 13
LF:     DEC 10
ALT:    DEC 0
DOWN:   DEC 0
FUEL:   DEC 0
BURN:   DEC 0
        END START`,
}
