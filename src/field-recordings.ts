import cues from './sounds/field/cues.json'

export type Take = keyof typeof cues
export type Recording = (name: Take) => Float32Array
export const fieldRate = 24000

// The cutter writes canonical mono PCM WAVs, with cue offsets in frames.
// Slice just the requested take, so a first keypress has no fetch or decoder
// latency. Each frame uses two bytes and Base64 boundaries are three bytes.
export function recordingBank(files: Record<string, string>): Recording {
  const cache = new Map<Take, Float32Array>()
  return name => {
    const cached = cache.get(name)
    if (cached) return cached
    const [bank, start, count] = cues[name] as [string, number, number]
    const url = files['./sounds/field/' + bank + '.wav']
    const byte = 44 + 2 * start, skip = byte % 3
    const offset = url.indexOf(',') + 1 + 4 * Math.floor(byte / 3)
    const bytes = atob(url.slice(offset, offset + 4 * Math.ceil((skip + count * 2) / 3)))
    const pcm = new Float32Array(count)
    for (let i = 0, j = skip; i < count; i++, j += 2) {
      const word = bytes.charCodeAt(j) | (bytes.charCodeAt(j + 1) << 8)
      pcm[i] = (word >= 32768 ? word - 65536 : word) / 32768
    }
    cache.set(name, pcm)
    return pcm
  }
}
