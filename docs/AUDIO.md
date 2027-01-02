# Hardware sounds

The sound control in the header mutes the entire exhibit. Try the same action on different computers. Flip a data switch on the Altair and a paddle on the IMSAI. Type a space, a letter and Return on the PET, then repeat that on the Osborne. On the Commodore 64, run **SID workbench** and press 1, 2 and 3 to compare the wave shapes.

## What you hear

The switch, keyboard, controller, case and storage effects are original procedural reconstructions. The manuals and photographs identify the mechanisms. We estimated their resonances, pitch, loudness and timing by ear. The museum does not claim a measured acoustic match to individual surviving machines.

| Exhibit | Physical cues |
| --- | --- |
| [Honeywell 316](MODELS.md#honeywell-316-pedestal) | A low return knock from the desk keys and the rising and falling motor of the [large open reel](../machines/h316/DRIVE.md) |
| [PDP-8/E](../machines/pdp8e/README.md) | Plastic paddle stops, [PC04 reader and punch](https://bitsavers.org/pdf/dec/papertape/DEC-00-PC0A-D_PC04_Manual.pdf#page=7) and the bidirectional [TU56H transport](https://bitsavers.org/pdf/dec/dectape/tu56/DEC-00-HRTC-D_TU56_Mantenance_Manual_Jan73.pdf#page=8) |
| [Altair 8800](../machines/altair-8800/README.md) | Short metallic toggles, a Roytron paper path and a head-load clunk on the [8-inch drive](https://altairclone.com/downloads/computer_notes/1976_01_10.pdf#page=11) |
| [IMSAI 8080](../machines/imsai-8080/MODEL.md) | Broad paddle detents, a power rocker and the attached Model 33 tape station |
| [PET 2001](../machines/pet-2001/MODEL.md) | Soft, short-travel keys, a hinged hood and a cassette latch, take-up motor and rewind |
| [Apple II](../machines/apple-ii/MODEL.md) | Mechanical key returns, rotary paddles and the head carriage and spindle of the [Disk II](https://www.apple2history.org/history/ah05/) |
| [Osborne 1](../machines/osborne-1/MODEL.md) | Keyboard clicks, two catches and the cover settling into place. The right-hand drive has a slightly different motor pitch. |
| [Commodore 64](../machines/c64/MODEL.md) | Hollow keycaps, joystick and fire switch, and short bursts of [1541 stepper and belt-drive motion](https://www.zimmers.net/anonftp/pub/cbm/schematics/drives/new/1541/service/Page_04.html) |

The same physical accessory keeps its sound across exhibits. The [ASR-33 recordings and adaptations](../src/sounds/CREDITS.md) retain their original credits and licenses, including the stand-in paper reader sample. The [ADM-3A](ADM3A.md) gets its own keyboard and a short electronic buzzer for [BEL](https://deramp.com/downloads/mfe_archive/030-Terminals/LearSiegler/ADM-3A/Lear%20Siegler%20ADM3A%20operators%20manual.pdf#page=38). Merely drawing text on a CRT makes no typebar noise.

## Program-controlled sound

The [speaker model](../src/acoustics-tone.ts) filters each machine's electrical signal through its own approximate enclosure response. Try `SOUND 720,2` at a BASIC prompt. The museum provides `SOUND` and `BEEP` for all four interpreters. A speaker pulse is limited to two seconds and 12 kHz.

- The [Apple II reference manual](https://apple2history.org/dl/Apple_II_Redbook.pdf#page=39) describes the speaker switch. The simulator estimates a frequency from consecutive accesses and makes short square-wave bursts.
- The [Osborne video port](../machines/osborne-1/README.md) triggers a short alarm. The museum approximates it with a 1,562.5 Hz pulse.
- The [original PET](https://zimmers.net/anonftp/pub/cbm/pet/html/Commodore%20PET%20FAQ.html) can use an external amplifier. Its sound output here represents that extension.
- The [Commodore 64 Programmer’s Reference Guide](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-07-appendices.pdf#page=94) gives the SID envelope rates. On a rising gate the museum samples the voice’s frequency, waveform, pulse width, attack, decay, sustain, release and master volume. Three independent channels can overlap. Gate events play short bursts with a bounded release. Slow envelopes are compressed into the available time. The pulse waveform is band-limited and noise follows the oscillator rate. Combined waveforms, oscillator sync, ring modulation, continuous changes after the gate, and the original analog filter circuit are outside this simulation.

## Implementation and checks

[Mechanical voices](../src/acoustics.ts) combine damped resonance, filtered contact noise, a return impact and short reflections. They are generated locally at 32 kHz and cached on first use. Individual key strikes vary in timing and pitch. Space and Return have distinct travel. The [media observer](../src/media-sound.ts) listens to drive state and CPU transfers independently of rendering, so audio still works without WebGL. Real operations can finish in a single animation frame. The sounds summarize that activity, including a bounded train of head steps for large seeks.

[Mechanics](../src/mechanics.ts) owns one audio context for the museum. Rapid transfers are grouped, and a compressor limits peaks. Muting, switching exhibits or leaving the page retires active sounds and invalidates pending sample decodes. The gallery and automatic media setup cannot start an audio session. Browser autoplay policies may require a tap before sound.

- `node --import tsx --test tests/acoustics.test.ts machines/c64/machine.test.ts` checks the signal envelopes, peak levels, distinct machine profiles and SID register events.
- `node tests/acoustics-smoke.mjs` renders the actual Web Audio graph into memory using a headless browser. The test compares signal levels and checks silence, pulse width, noise and release.
- `node tests/audio-smoke.mjs` and `node tests/tape-smoke.mjs` exercise the built exhibit, including touch, interruption recovery, real sample decoding and mute.
- `node tests/panel-audio-smoke.mjs` and `node tests/micro-audio-smoke.mjs` check the actual front panels, terminal selection, BASIC speaker, controller buttons, keyboard and drives in the gallery build.
