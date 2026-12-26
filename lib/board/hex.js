// Reads an Intel HEX file. The Arduino compiler makes this file, and the chip gets its bytes.
export const FLASH = 32256; // The Uno has 32768 bytes. Its start program uses 512 of them.

/** Returns the bytes from address 0. Throws an error if the file is damaged or too large. */
export function readHex(text) {
  const out = [];
  let high = 0,
    end = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (end || !/^:([0-9a-f]{2}){5,}$/i.test(line.trim())) throw new Error('The HEX file is damaged.');
    const b = line
      .trim()
      .slice(1)
      .match(/../g)
      .map(h => parseInt(h, 16));
    const [n, a1, a0, type] = b;
    if (b.length !== n + 5 || b.reduce((s, x) => s + x, 0) & 255) throw new Error('The HEX file is damaged.');
    const data = b.slice(4, 4 + n);
    if (type === 0) {
      const at = high + a1 * 256 + a0;
      if (at + n > FLASH) throw new Error('The sketch is too large for the Uno.');
      data.forEach((x, i) => {
        out[at + i] = x;
      });
    } else if (type === 1) end = true;
    else if (type === 2) high = (data[0] * 256 + data[1]) * 16;
    else if (type === 4) high = (data[0] * 256 + data[1]) * 65536;
    else if (type !== 3 && type !== 5) throw new Error('The HEX file is damaged.');
  }
  if (!end || !out.length) throw new Error('The HEX file is not complete.');
  return Uint8Array.from(out, x => x ?? 255);
}
