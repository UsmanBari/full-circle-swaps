// A small zip writer (stored, not compressed), so make.html can hand over a whole site
// without a server or a library.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c;
});
const crc = data => {
  let c = 0xffffffff;
  for (const byte of data) c = TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const record = (signature, fields) => {
  const view = new DataView(new ArrayBuffer(4 + fields.reduce((sum, [size]) => sum + size, 0)));
  view.setUint32(0, signature, true);
  let at = 4;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
};

/** @param files Map of path to Uint8Array. @return a zip Blob. */
export function zip(files) {
  const parts = [];
  const index = [];
  let offset = 0;
  const day = (46 << 9) | (12 << 5) | 24; // 24 December 2026, so equal sites give equal zips.
  for (const [path, data] of files) {
    const name = new TextEncoder().encode(path);
    const common = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, day], [4, crc(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    parts.push(record(0x04034b50, common), name, data);
    index.push(record(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
    offset += 30 + name.length + data.length;
  }
  const size = index.reduce((sum, part) => sum + part.length, 0);
  return new Blob([...parts, ...index, record(0x06054b50, [[2, 0], [2, 0], [2, files.size], [2, files.size], [4, size], [4, offset], [2, 0]])], { type: "application/zip" });
}
