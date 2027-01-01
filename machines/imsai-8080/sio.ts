// Asynchronous, polled subset of one 8251 on the IMSAI SIO 2. The terminal
// and punch accept bytes immediately. External receive queues can have gaps.
export class SerialChannel {
  private mode?: number
  private command = 0
  private pending?: number
  private syncBytes = 0

  constructor(private receive: () => number | undefined, private send: (byte: number) => void) {}

  reset() {
    this.clearReader()
    this.mode = undefined
    this.syncBytes = this.command = 0
  }

  clearReader() { this.pending = undefined }

  control(byte: number) {
    if (this.mode === undefined) {
      this.mode = byte
      // Count the sync characters even though this installation only runs
      // asynchronous links. This permits the usual 00 00 00 40 reset sequence.
      if (!(byte & 3)) this.syncBytes = byte & 128 ? 1 : 2
    } else if (this.syncBytes) this.syncBytes--
    else if (byte & 64) this.reset()
    else this.command = byte
  }

  private get mask() { return 0xff >>> (3 - ((this.mode! >>> 2) & 3)) }

  private ready() {
    if (!(this.command & 4)) return false
    this.pending ??= this.receive()
    return this.pending !== undefined
  }

  status() {
    // DSR asserted, shift register empty and transmit buffer ready. Test
    // RxRDY without consuming a second tape frame until data is read.
    return 0x85 | (this.ready() ? 2 : 0)
  }

  read() {
    if (!this.ready()) return 0
    const value = this.pending! & this.mask
    this.clearReader()
    return value
  }

  write(byte: number) {
    if ((this.command & 9) === 1) this.send(byte & this.mask)
  }
}
