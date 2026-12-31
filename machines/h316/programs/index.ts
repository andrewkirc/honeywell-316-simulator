import { programs } from './lessons'
import { lunar } from './lunar'
import { lab } from './lab'
import { primes, sonar } from './exhibits'

export const teletype = {
  title: 'Teletype greeting',
  description: 'Print a message one character at a time. Open the editor to change the text.',
  source: `        ORG 100
START:  OCP 104
        LDA BASE
        STA PTR
NEXT:   LDA* PTR
        SZE
        JMP SEND
        HLT
        JMP START
SEND:   OTA 4
        JMP SEND
        IRS PTR
        JMP NEXT
BASE:   WORD MSG
PTR:    OCT 0
MSG:    TEXT "HELLO FROM THE H316!\\n"
        DEC 0
        END START`,
}
const echo = {
  title: 'Teletype echo',
  description:
    'Press Run, then type a line on the teletype. The H316 reads each key and sends it back to the printer. Return ends the line.',
  source: `        ORG 100
START:  OCP 4
READ:   INA 1004
        JMP READ
        OCP 104
        CAS CR
        JMP SEND
        LDA LF
SEND:   OTA 4
        JMP SEND
        SUB LF
        SZE
        JMP START
        HLT
        JMP START
CR:     DEC 13
LF:     DEC 10
        END START`,
}
export const teletypePrograms = { lunar, sonar, lab, primes }
export const library = { ...programs, tty: teletype, echo, ...teletypePrograms }
export type BuiltIn = keyof typeof library
export type Job = BuiltIn | 'custom'
export function teletypeProgram(id: Job) {
  return Object.hasOwn(teletypePrograms, id)
    ? teletypePrograms[id as keyof typeof teletypePrograms]
    : undefined
}
