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
