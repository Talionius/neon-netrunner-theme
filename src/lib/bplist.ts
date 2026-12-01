// Minimal binary property list ("bplist00") writer. Supports what NSKeyedArchiver output needs:
// dict, array, ASCII string, non-negative integer, data (Buffer) and UID. Pure: returns a Buffer.
// Format reference: CoreFoundation CFBinaryPList.c. Tests decode the output with bplist-parser.

export class Uid {
  constructor(readonly value: number) {}
}
export type BValue = string | number | Buffer | Uid | BValue[] | { [k: string]: BValue };

function intBytes(n: number): Buffer {
  if (!Number.isInteger(n) || n < 0) throw new Error(`bplist: only non-negative integers supported (${n})`);
  if (n < 0x100) return Buffer.from([0x10, n]);
  if (n < 0x10000) { const b = Buffer.alloc(3); b[0] = 0x11; b.writeUInt16BE(n, 1); return b; }
  if (n < 0x100000000) { const b = Buffer.alloc(5); b[0] = 0x12; b.writeUInt32BE(n, 1); return b; }
  const b = Buffer.alloc(9); b[0] = 0x13; b.writeBigUInt64BE(BigInt(n), 1); return b;
}

/** Marker byte with a length nibble; lengths >= 15 are followed by an int object. */
function sized(type: number, len: number): Buffer {
  return len < 15 ? Buffer.from([(type << 4) | len]) : Buffer.concat([Buffer.from([(type << 4) | 0x0f]), intBytes(len)]);
}

function uintBE(n: number, size: number): Buffer {
  const b = Buffer.alloc(size);
  b.writeUIntBE(n, 0, size);
  return b;
}

export function encodeBplist(root: BValue): Buffer {
  // Flatten the object graph: each value gets an index; containers refer to children by index.
  const objects: BValue[] = [];
  const collect = (v: BValue): number => {
    const i = objects.length;
    objects.push(v);
    if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object" && !(v instanceof Uid) && !Buffer.isBuffer(v)) {
      Object.keys(v).forEach((k) => collect(k));
      Object.values(v).forEach(collect);
    }
    return i;
  };
  collect(root);
  if (objects.length > 0xffff) throw new Error("bplist: too many objects");
  const refSize = objects.length <= 0xff ? 1 : 2;

  // Re-walk in the same order to know each container's child indexes.
  let next = 0;
  const parts: Buffer[] = [];
  const encode = (v: BValue): number => {
    const idx = next++;
    const slot = parts.length;
    parts.push(Buffer.alloc(0)); // placeholder, filled once children are indexed
    let body: Buffer;
    if (typeof v === "string") {
      if (!/^[\x00-\x7f]*$/.test(v)) throw new Error(`bplist: only ASCII strings supported (${v})`);
      body = Buffer.concat([sized(0x5, v.length), Buffer.from(v, "ascii")]);
    } else if (typeof v === "number") {
      body = intBytes(v);
    } else if (Buffer.isBuffer(v)) {
      body = Buffer.concat([sized(0x4, v.length), v]);
    } else if (v instanceof Uid) {
      const size = v.value < 0x100 ? 1 : v.value < 0x10000 ? 2 : 4;
      body = Buffer.concat([Buffer.from([0x80 | (size - 1)]), uintBE(v.value, size)]);
    } else if (Array.isArray(v)) {
      const refs = v.map(encode);
      body = Buffer.concat([sized(0xa, refs.length), ...refs.map((r) => uintBE(r, refSize))]);
    } else {
      const keys = Object.keys(v).map((k) => encode(k));
      const vals = Object.values(v).map(encode);
      body = Buffer.concat([sized(0xd, keys.length), ...[...keys, ...vals].map((r) => uintBE(r, refSize))]);
    }
    parts[slot] = body;
    return idx;
  };
  encode(root);

  const header = Buffer.from("bplist00", "ascii");
  const offsets: number[] = [];
  let pos = header.length;
  for (const p of parts) { offsets.push(pos); pos += p.length; }
  const offsetTableStart = pos;
  const offsetSize = pos < 0x100 ? 1 : pos < 0x10000 ? 2 : 4;
  const offsetTable = Buffer.concat(offsets.map((o) => uintBE(o, offsetSize)));
  const trailer = Buffer.alloc(32);
  trailer[6] = offsetSize;
  trailer[7] = refSize;
  trailer.writeBigUInt64BE(BigInt(parts.length), 8);
  trailer.writeBigUInt64BE(0n, 16); // top object = index 0
  trailer.writeBigUInt64BE(BigInt(offsetTableStart), 24);
  return Buffer.concat([header, ...parts, offsetTable, trailer]);
}
