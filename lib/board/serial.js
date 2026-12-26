// The USB connection to a real board, with the Web Serial API of the browser.
export const canConnect = () => typeof navigator !== 'undefined' && 'serial' in navigator;

export class SerialPortIO {
  constructor(port) {
    this.port = port;
    this.queue = [];
    this.wake = null;
    this.reader = null;
  }
  async open(baud) {
    if (this.reader) await this.close();
    await this.port.open({ baudRate: baud, bufferSize: 4096 });
    this.queue = [];
    this.lost = false;
    this.loop = this.listen();
  }
  async listen() {
    try {
      while (this.port.readable && !this.closing) {
        this.reader = this.port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await this.reader.read();
            if (done) return;
            this.queue.push(value);
            this.wake?.();
          }
        } catch (e) {
          if (e.name === 'NetworkError') {
            this.lost = true; // The person pulled the cable out.
            return;
          }
        } finally {
          this.reader.releaseLock();
        }
      }
    } finally {
      this.reader = null;
      this.wake?.();
    }
  }
  /** The next bytes. Gives no bytes if none come in ms milliseconds. */
  async read(ms) {
    if (!this.queue.length && !this.lost)
      await new Promise(r => {
        const t = setTimeout(r, ms);
        this.wake = () => {
          clearTimeout(t);
          r();
        };
      });
    this.wake = null;
    if (!this.queue.length && this.lost) throw new Error('The cable is not connected.');
    return this.queue.shift() ?? new Uint8Array();
  }
  async write(bytes) {
    const w = this.port.writable.getWriter();
    try {
      await w.write(bytes);
    } finally {
      w.releaseLock();
    }
  }
  signals({ dtr, rts }) {
    return this.port.setSignals({ dataTerminalReady: dtr, requestToSend: rts });
  }
  async close() {
    this.closing = true;
    try {
      await this.reader?.cancel();
      await this.loop;
      await this.port.close();
    } catch {
      /* The port is closed already. */
    }
    this.closing = false;
  }
}
