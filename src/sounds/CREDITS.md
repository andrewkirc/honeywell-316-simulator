# Mechanical sound credits

These WAV files are adaptations of modern recordings of period hardware. Each retains the Creative Commons license indicated below. The simulator's MIT license covers its original code separately.

The simulator contributors cut individual events from the source recordings, mixed the channels to mono, filtered low-frequency rumble, adjusted levels and faded the edges. Each clip is 24 kHz, 16-bit PCM. Offsets below are in seconds from the start of the source file.

## Teletype Model 33 ASR

Hugh Pyle recorded [Sounds of the Teletype](https://github.com/hughpyle/ASR33/tree/041a3e939251ba289fcbc1f8e777f9e3bafc7e19/sounds) with a Zoom H3-VR microphone. The originals and the following adaptations are licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/).

| Clip | Original in `sounds/1648_mastered` | Interval |
| --- | --- | --- |
| print1.wav | down-print-chars.wav | 0.760–0.860 |
| print2.wav | down-print-chars.wav | 1.063–1.163 |
| print3.wav | down-print-chars.wav | 1.369–1.469 |
| space.wav | down-print-spaces.wav | 0.759–0.859 |
| key1.wav | down-key-05.wav | 0.004–0.164 |
| key2.wav | down-key-06.wav | 0.004–0.164 |
| return.wav | down-cr-01.wav | 0.008–0.308 |
| feed.wav | down-platen.wav | 0.088–0.306 |
| bell.wav | down-bell.wav | 0.195–1.695 |
| on.wav | down-motor-on.wav | 0.620–1.500 |
| off.wav | down-motor-off.wav | 0.082–0.852 |
| motor.wav | down-hum.wav | 1.000–2.110 |
| punch.wav | up-print-spaces.wav and up-key-07.wav | 0.152–0.252 and 0.006–0.106 |

The motor loop crossfades its last 110 ms into the beginning. The tape punch is an approximation made by layering a spacing cycle with a key strike. The platen recording represents a line feed.

## Paper tape reader

Konrad Gutkowski recorded [Teleprinter: automatic printing](https://www.soundsofchanges.eu/sound/konrad-gutkowski-63/) for Sounds of Changes at the Historische Sammlung Polizei Essen, Germany, on 25 February 2015. The recording captures a Lorenz Automatik Lo 133 reading punched tape and printing. The simulator uses one short excerpt to represent the ASR-33 reader.

`read.wav` uses 1.991–2.091 seconds of the [original WAV](https://www.soundsofchanges.eu/soundfiles/565/56542913349fb.wav). The [source recording](https://www.soundsofchanges.eu/use-the-sounds/) and this adaptation are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

## Additional ASR-33 takes

The same Hugh Pyle archive and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) apply to the five extra ASR-33 edits. In the same mastered folder, key3.wav through key5.wav use down-key-02.wav through down-key-04.wav respectively (0.004–0.164 seconds). The two extra carriage returns, return2.wav and return3.wav, use down-cr-02.wav and down-cr-03.wav (0.008–0.308 seconds).

## Field recordings for the other mechanisms

The following excerpts are from the credited recordists on Freesound. Each bank in `field/` is a collection of separate takes. The credits and terms below apply to the named takes individually. [Cue offsets](field/cues.json) give each take's bank, first frame and frame count. The [editing script](../../scripts/cut-sounds.py) lists the source identifiers, precise intervals in the public HQ MP3 previews and filters. Input MP3s use the numeric sound ID as the filename. The edited excerpts are mixed to mono, band-limited, resampled to 24 kHz, trimmed, faded and normalized. Playback varies level, pitch and timing, layers different takes and adds simulated resonances. See [Hardware sounds](../../docs/AUDIO.md) for which devices use the clips and where a different mechanism stands in.

### Creative Commons Attribution 3.0

The five cbm takes retain [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The hardware identification comes from the uploader.

- ooguz, [Commodore 64 keyboard sound](https://freesound.org/people/ooguz/sounds/517432/) ([catalog and license record](https://api.openverse.org/v1/audio/919fb8be-3be4-4222-831a-39a3a5e233dd/)).

### Creative Commons Attribution 4.0

The following takes retain [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- tim.kahn, [switch_01.aif](https://freesound.org/people/tim.kahn/sounds/91512/) (toggle1–2), [push_button_01.aif](https://freesound.org/people/tim.kahn/sounds/91509/) (plastic1–2), [push_button_02.aif](https://freesound.org/people/tim.kahn/sounds/91510/) (button1–2) and [push_button_03.aif](https://freesound.org/people/tim.kahn/sounds/91511/) (plunger and return).
- SavageFX, [Apple IIe Computer Boot and Load a ProDOS 5.25" Disk](https://freesound.org/people/SavageFX/sounds/388192/) (appleMotor, appleStep and appleSeek).
- crz1990, [Reel-to-Reel Tape Recorder Rewind + Stop](https://freesound.org/people/crz1990/sounds/135871/) (reelStart, reelSlow, reelFast and reelStop).
- blouhond, [SFX - various briefcase latch sounds](https://freesound.org/people/blouhond/sounds/440710/) (catch1–2).
- charonfaustinus, [Cassette tape machine various interaction](https://freesound.org/people/charonfaustinus/sounds/751057/) (cassetteIn, cassetteDoor, cassetteOut and capstan).
- constructabeat, [Stop Start Tape. Player](https://freesound.org/people/constructabeat/sounds/258392/) (play and stop).

### Public domain dedications

The recordists released these sounds under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- nodzSound, [Calculator_Press_Keys.wav](https://freesound.org/people/nodzSound/sounds/506529/) (pet1–4).
- robni7, [Typing on Apple Standard Keyboard (ALPS SKCM Orange)](https://freesound.org/people/robni7/sounds/680714/) (apple1–4).
- zrrion, [Typing sounds: PC-1600 XT keyboard](https://freesound.org/people/zrrion/sounds/618596/) (osborne1–4), [Keyboard Typing Sounds](https://freesound.org/people/zrrion/sounds/469014/) (adm1–4) and [Typewriter typing test (typewriter turned off)](https://freesound.org/people/zrrion/sounds/586853/) (supply1–2).
- TheTechTinkerer, [toggle switch 1](https://freesound.org/people/TheTechTinkerer/sounds/795663/) (metal1–2).
- Joao_Janz, [Amplifier Snap Button 1_4](https://freesound.org/people/Joao_Janz/sounds/477510/) (snap1), [Amplifier Snap Button 1_3](https://freesound.org/people/Joao_Janz/sounds/477511/) (snap2) and [Sony Vintage Casette Player Button Snap 1_1](https://freesound.org/people/Joao_Janz/sounds/477684/) (record).
- FOSSarts, [switch on power surge outlet 1](https://freesound.org/people/FOSSarts/sounds/740268/) (rocker).
- corkob, [CRT computer monitor startup](https://freesound.org/people/corkob/sounds/415594/) (degauss, thump and static).
- Darklanlan, [CRT monitor turns on.ogg](https://commons.wikimedia.org/wiki/File:CRT_monitor_turns_on.ogg) on Wikimedia Commons (coil). The editing script expects it as `commons-crt.ogg`.
- KlickQuik, [JoyStick Sound](https://freesound.org/people/KlickQuik/sounds/761550/) (joystick1–2).
- micropolis, [Inserting 8-inch floppy-disk and closing drive-latch](https://freesound.org/people/micropolis/sounds/637059/) (slide8, shut8 and fan8) and [Inserting floppy disk and closing drive latch](https://freesound.org/people/micropolis/sounds/636260/) (slide5, shut5 and load5).
- nakkivene66, [Old PC startup, idle & shutdown](https://freesound.org/people/nakkivene66/sounds/551405/) (pcSeek and pcFan).
- stecman, [Automatic tapedeck rewind, fastforward, play](https://freesound.org/people/stecman/sounds/376058/) (rewind).
- Ev-Dawg, [Reel-to-Reel Tape On Fast Forward](https://freesound.org/people/Ev-Dawg/sounds/361058/) (wind).
