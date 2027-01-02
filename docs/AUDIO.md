# Hardware sounds

The sound control in the header mutes the entire exhibit. Try the same action on different computers. Flip a data switch on the Altair and a paddle on the IMSAI. Type a space, a letter and Return on the PET, then repeat that on the Osborne. On the Commodore 64, run **SID workbench** and press 1, 2 and 3 to compare the wave shapes.

Open **Operator guide → Listen to the hardware** for three examples per computer. Each button plays the exhibit's own mix without changing memory, pressing a simulated key or moving a disk. A muted exhibit stays muted.

## What you hear

The museum uses recordings of individual physical actions. Some match an exhibited device, others come from similar mechanisms. A model supplies the cabinet response, the pace of mechanical movement and some missing effects. The [recording ledger](../src/sounds/CREDITS.md) identifies each source, edit and license. The selections below describe the closest matches and their limits.

| Exhibit | Recordings and reconstruction |
| --- | --- |
| [Honeywell 316](MODELS.md#honeywell-316-pedestal) | A plunger in a metal housing supplies the press and rebound. The [seven-track drive](../machines/h316/DRIVE.md) uses motion and brake sounds from a [Sony TC-377](https://freesound.org/people/crz1990/sounds/135871/) audio recorder. |
| [PDP-8/E](../machines/pdp8e/README.md) | Amplifier buttons stand in for the plastic paddles. The [TU56](https://www.pdp8online.com/tu56/tu56.shtml) used opposing motors. Two reel textures accelerate over 150 ms and brake over 100 ms without a cassette latch. The synthesized [PC04](https://www.pdp8online.com/pc04/pc04.shtml) has soft optical feed at 300 characters per second and mechanical punch bursts at 50. |
| [PDP-11/40](../machines/pdp-11) | Pushbutton and amplifier switch recordings stand in for the paddles. A second strike models spring return. The power key blends a toggle and typewriter contact over a PC fan. A [Shugart drive](https://freesound.org/people/micropolis/sounds/637059/) supplies the slide, latch and fan for the RK05. A [briefcase catch](https://freesound.org/people/blouhond/sounds/440710/) adds the cartridge receiver’s clunk. The simulated [linear motor](https://bitsavers.org/pdf/dec/disc/rk05/EK-RK5JF-MM-001_RKO5_RK05J_RK05F_Disk_Drive_Maintenance_Manual_Nov76.pdf#page=18) makes a single sweep. [DEC’s specifications](https://bitsavers.org/pdf/dec/disc/rk05/DEC-00-HRK05-C-D_Nov74.pdf#page=9) set the spindle modulation at 25 Hz and the head travel at 10 ms for one cylinder and 85 ms for 200. Intermediate times and cabinet resonances are estimates. |
| [Altair 8800](../machines/altair-8800/README.md) | Metal toggles, a [Shugart 8-inch latch](https://freesound.org/people/micropolis/sounds/637059/) and a separate head-load impact. The [Pertec drive in the MITS specification](https://vtda.org/docs/computing/MITS/MITS_AltairFloppyDisk88-DCDD_Specs.pdf#page=2) sets the 10 ms step and 360 rpm modulation. The [Roytron](https://www.worldradiohistory.com/Archive-Electronic-Design/1977/Electronic-Design-V25-N22-1977-1025.pdf#page=89) feed and punch bursts use 240 and 60 characters per second. |
| [IMSAI 8080](../machines/imsai-8080/MODEL.md) | Separate plastic contacts and a power rocker. Listen for a return stroke on a momentary control and a single detent on each [latching switch](https://www.parastream.com/support/imsai-cp-a.aspx). |
| [PET 2001](../machines/pet-2001/MODEL.md) | Individual calculator keys stand in for the chiclet board. Amstrad and Sony buttons, a TEAC deck and a separate rewind motor represent the built-in cassette. |
| [Apple II](../machines/apple-ii/MODEL.md) | A later [Apple M0118](https://freesound.org/people/robni7/sounds/680714/) stands in for the [original keyboard](https://www.apple2history.org/history/ah03/). The [IIe recording](https://freesound.org/people/SavageFX/sounds/388192/) supplies spindle, short step and long seek. No formatting or calibration rattle is played during normal reads. Rotary friction is synthesized. |
| [Osborne 1](../machines/osborne-1/MODEL.md) | A PC-1600 keyboard and real briefcase catches. The case is cooled by convection, so no fan runs. Both drives use edited [IBM 5150 sounds](https://freesound.org/people/nakkivene66/sounds/551405/) with an estimated 20 ms track interval. Unit B runs at a slightly different pitch. |
| [Commodore 64](../machines/c64/MODEL.md) | Five excerpts from a [C64 keyboard recording](https://api.openverse.org/v1/audio/919fb8be-3be4-4222-831a-39a3a5e233dd/). The joystick uses a subdued modern lever. IBM and Apple drive sounds supply the [1541](https://www.zimmers.net/anonftp/pub/cbm/schematics/drives/new/1541/service/Page_04.html) with two half-steps per track and a 300 rpm modulation. The acceleration curve is an estimate. |

Shared accessories keep the same sound wherever they appear. The ASR-33 now rotates five key strikes and three carriage returns recorded by [Hugh Pyle](https://github.com/hughpyle/ASR33/tree/041a3e939251ba289fcbc1f8e777f9e3bafc7e19/sounds). Its paper reader uses a Lorenz teleprinter. The [ADM-3A](ADM3A.md) uses a LANE telephone keyboard and a synthesized 3.6 kHz [BEL](https://deramp.com/downloads/mfe_archive/030-Terminals/LearSiegler/ADM-3A/Lear%20Siegler%20ADM3A%20operators%20manual.pdf#page=38). Drawing text on a CRT makes no typebar noise. The 5¼-inch drives use a Micropolis sliding disk and latch. The sounds suggest the machines at a desk. Microphone placements, room sound, pitch and level vary between sources.

## Picture tubes

Every screen [warms up and collapses](../src/tube.ts) with its power switch. Opening an exhibit for the first time plays the warm-up, with sound once the browser allows it. The picture takes about two seconds instead of the fifteen or more that a cold heater needs. Visitors who prefer reduced motion see an instant change.

- Any tube can crackle as high voltage charges the glass. Smaller faces crackle more quietly.
- The Apple II's color television and the C64's monitor also fire a degaussing coil, which clears stray magnetism from the shadow mask. Two monitor recordings supply the thump and hum. A synthesized layer adds even harmonics of 60 Hz mains, decaying within half a second.
- The PET, Osborne and ADM-3A have one-color tubes without a shadow mask, so they have nothing to degauss.
- Switching off gives a short, quieter crackle while the picture shrinks to a line and a fading spot.

The recordings are of later computer monitors. Levels, timing and the number of crackles are estimates.

The ADM-3A bell follows the 3.6 kHz figure in its maintenance manual. That manual names a 1.8 kHz counter output as the source, so the two statements disagree.

## Program-controlled sound

The [speaker model](../src/acoustics-tone.ts) filters each machine's electrical signal through its own approximate enclosure response. Try `SOUND 720,2` at a BASIC prompt. The museum provides `SOUND` and `BEEP` for all four interpreters. A speaker pulse is limited to two seconds and 12 kHz.

- The [Apple II reference manual](https://apple2history.org/dl/Apple_II_Redbook.pdf#page=39) describes the speaker switch. The simulator estimates a frequency from consecutive accesses and makes short square-wave bursts. The [monitor bell loop](https://apple2history.org/dl/Apple_II_Redbook.pdf#page=91) toggles 192 times at about 546 cycles per toggle. At the exhibit clock that gives 96 periods at about 937 Hz on power-up, physical reset or BASIC BEL.
- The [Osborne video port](../machines/osborne-1/README.md) triggers a short alarm. The museum approximates it with a 1,562.5 Hz pulse.
- The [original PET](https://zimmers.net/anonftp/pub/cbm/pet/html/Commodore%20PET%20FAQ.html) can use an external amplifier. Its sound output here represents that extension.
- The [Commodore 64 Programmer’s Reference Guide](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-07-appendices.pdf#page=94) gives the SID envelope rates. On a rising gate the museum samples the voice’s frequency, waveform, pulse width, attack, decay, sustain, release and master volume. Three independent channels can overlap. Gate events play short bursts with a bounded release. Slow envelopes are compressed into the available time. The pulse waveform is band-limited and noise follows the oscillator rate. Combined waveforms, oscillator sync, ring modulation, continuous changes after the gate, and the original analog filter circuit are outside this simulation.

## Implementation and checks

The [field player](../src/field-recordings.ts) unpacks individual takes on demand from six embedded WAV banks. The [mixer](../src/hardware-audio.ts) combines those takes with the [procedural layers](../src/acoustics.ts) into short 32 kHz buffers. The [media observer](../src/media-sound.ts) follows actual drive state independently of WebGL. Same-track transfers use motor sound alone. Head movements use signed track distances, including all four 1541 sector zones. A floppy seek plays at most 40 tracks. An RK05 seek spans up to 200 cylinders, with no head motion between sectors on the same cylinder. These audio envelopes never delay the CPU.

[Mechanics](../src/mechanics.ts) owns one audio context for the museum. Rapid transfers are grouped, and a compressor limits peaks. Muting, switching exhibits or leaving the page retires active sounds and invalidates pending sample decodes. The gallery and automatic media setup cannot start an audio session. Browser autoplay policies may require a tap before sound.

- `node --import tsx --test tests/acoustics.test.ts machines/c64/machine.test.ts` checks the signal envelopes, peak levels, distinct machine profiles and SID register events.
- `node tests/acoustics-smoke.mjs` renders the actual Web Audio graph into memory using a headless browser. The test compares signal levels and checks silence, pulse width, noise and release.
- `node tests/audio-smoke.mjs` and `node tests/tape-smoke.mjs` exercise the built exhibit, including touch, interruption recovery, real sample decoding and mute.
- `node tests/panel-audio-smoke.mjs` and `node tests/micro-audio-smoke.mjs` check the actual front panels, terminal selection, BASIC speaker, controller buttons, keyboard and drives in the gallery build.
- `node tests/listening-smoke.mjs` checks all 36 previews, including first-tap sound, silent guide entry, the PDP-11’s ASR-33 keyboard, credit links and mute at 320 pixels.
