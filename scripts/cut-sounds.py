"""Optional offline editing step. See src/sounds/CREDITS.md for origins and terms.

Pass a directory of Freesound HQ MP3 previews named <id>.mp3 plus the ASR
master WAVs. Run with numpy, scipy and soundfile. The app and npm build use
only the checked-in mono clips. No downloads, original masters or codecs needed.
"""
from functools import lru_cache
from pathlib import Path
import sys
import json
import numpy as np
import soundfile as sf
from scipy import signal

rate = 24000
source = Path(sys.argv[1])
sounds = Path(__file__).resolve().parents[1] / 'src/sounds'
output = sounds / 'field'
output.mkdir(exist_ok=True)
cues = {}


@lru_cache(maxsize=1)
def mono(filename):
    audio, hz = sf.read(source / filename, always_2d=True)
    return audio.mean(axis=1), hz


def cut(filename, start, end, low=70, high=10300, fade=.009):
    samples, hz = mono(filename)
    excerpt = samples[round(start * hz):round(end * hz)]
    band = signal.butter(3, (low, high), 'bandpass', fs=hz, output='sos')
    x = signal.resample_poly(signal.sosfiltfilt(band, excerpt), rate, hz)
    x[:36] *= np.linspace(0, 1, 36)
    n = round(rate * fade)
    x[-n:] *= np.linspace(1, 0, n)
    return x / np.max(np.abs(x))


def bank(name, edits):
    # Frame offsets, never MP3 byte positions or device-dependent seconds.
    clips = []
    pos = 0
    for label, ref, start, end, *filters in edits:
        clip = cut(ref if isinstance(ref, str) else f'{ref}.mp3', start, end, *filters)
        assert label not in cues and len(clip) > 250
        cues[label] = [name, pos, len(clip)]
        clips.append(clip * .92)
        pos += len(clip)
    sf.write(output / f'{name}.wav', np.concatenate(clips), rate, subtype='PCM_16')


bank('keys', [
    ('pet1', 506529, .491, .729), ('pet2', 506529, .985, 1.244),
    ('pet3', 506529, 3.484, 3.729), ('pet4', 506529, 4.488, 4.727),
    ('apple1', 680714, 5.452, 5.668), ('apple2', 680714, 5.885, 6.064),
    ('apple3', 680714, 4.544, 4.692), ('apple4', 680714, 2.814, 2.970),
    ('osborne1', 618596, 52.938, 53.081), ('osborne2', 618596, 97.197, 97.361),
    ('osborne3', 618596, 4.422, 4.590), ('osborne4', 618596, 125.407, 125.605),
    ('adm1', 469014, 2.865, 3.019), ('adm2', 469014, 6.064, 6.212),
    ('adm3', 469014, 6.224, 6.378), ('adm4', 469014, .050, .210),
])
bank('commodore', [
    ('cbm1', 517432, 7.765, 7.889, 180), ('cbm2', 517432, 7.897, 8.055, 180),
    ('cbm3', 517432, 8.107, 8.25, 180), ('cbm4', 517432, 8.625, 8.795, 160),
    ('cbm5', 517432, 41.234, 41.42, 160),
])
bank('switches', [
    ('metal1', 795663, .018, .2), ('metal2', 795663, .878, 1.055),
    ('snap1', 477510, 0, .19), ('snap2', 477511, 0, .19),
    ('rocker', 740268, .598, .75), ('toggle1', 91512, .318, .477),
    ('toggle2', 91512, 1.913, 2.055), ('plunger', 91511, 4.839, 4.979),
    ('return', 91511, 5.063, 5.245), ('button1', 91510, .623, .755),
    ('button2', 91510, .898, 1.035), ('plastic1', 91509, 2.833, 3.043),
    ('plastic2', 91509, .875, 1.017), ('supply1', 586853, 1.176, 1.376),
    ('supply2', 586853, 2.133, 2.288),
    ('joystick1', 761550, .890, 1.070), ('joystick2', 761550, 1.446, 1.615),
    ('catch1', 440710, .743, 1.093), ('catch2', 440710, 3.633, 3.805),
])
bank('disk', [
    ('slide8', 637059, .46, .89, 320), ('shut8', 637059, 1.57, 1.88, 165),
    ('fan8', 637059, 2.21, 2.955, 43, 7700, .048),
    ('slide5', 636260, .97, 1.69, 240), ('shut5', 636260, 1.91, 2.33, 100),
    ('load5', 636260, .556, .745, 170),
    ('appleMotor', 388192, 2.12, 2.95, 85, 8100, .04),
    ('appleStep', 388192, 7.379, 7.474, 155, 8500, .017),
    ('appleSeek', 388192, 5.433, 5.903, 62, 8000, .030),
    ('pcSeek', 551405, 21.58, 21.936, 72, 7600, .023),
    ('pcFan', 551405, 9, 9.85, 56, 6800, .042),
])
bank('tape', [
    ('cassetteIn', 751057, 52.60, 53.237, 180),
    ('cassetteDoor', 751057, 54.052, 54.465, 80),
    ('cassetteOut', 751057, 43.321, 43.998, 80),
    ('play', 258392, 14, 14.173, 130), ('stop', 258392, 15.187, 15.383, 130),
    ('record', 477684, 0, .165), ('capstan', 751057, 4.037, 4.781, 90, 8200, .038),
    ('rewind', 376058, 1.99, 3.375, 130, 8800, .074),
    ('reelStart', 135871, 1.041, 1.277), ('reelSlow', 135871, 9.3, 10.6, 48, 7100, .061),
    ('reelFast', 135871, 24.0, 25.32, 48, 7100, .061),
    ('reelStop', 135871, 28.055, 28.47, 110),
    ('wind', 361058, 3.06, 4.354, 90, 6750, .068),
])
# Picture tubes. Color sets demagnetize the shadow mask at a cold start.
# 415594 comes from 50 Hz mains. Playback raises it to the 60 Hz harmonics.
bank('tube', [
    ('degauss', 415594, .335, .78, 70, 1900, .12),
    ('coil', 'commons-crt.ogg', 3.875, 4.60, 95, 900, .16),
    ('thump', 415594, 1.895, 2.13, 62, 700, .08),
    ('static', 415594, 2.19, 2.70, 900, 10800, .05),
])
(output / 'cues.json').write_text(json.dumps(cues, indent=None).replace('], ', '],\n') + '\n', encoding='utf8')

# Separate ASR-33 WAVs retain the source archive's ShareAlike terms.
for i in (2, 3, 4):
    key = cut(f'down-key-0{i}.wav', .004, .164)
    sf.write(sounds / f'key{i+1}.wav', key * .75, rate, subtype='PCM_16')
for i in (2, 3):
    carriage = cut(f'down-cr-0{i}.wav', .008, .308)
    sf.write(sounds / f'return{i}.wav', carriage * .76, rate, subtype='PCM_16')
print(len(cues), 'field takes and 5 additional Teletype takes')
