// Pure helpers for inspecting the packaged VS Code extension (.vsix = zip).
// zipEntries reads the central directory only; no decompression, no dependency.

/** Entry names in a zip file, in central-directory order. Throws if the buffer is not a zip. */
export function zipEntries(buf: Buffer): string[] {
  const EOCD = 0x06054b50;
  const CEN = 0x02014b50;
  // The end-of-central-directory record is 22 bytes plus an optional comment of up to 65535 bytes.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file: no end-of-central-directory record");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const names: string[] = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CEN) throw new Error(`corrupt zip: bad central header #${n}`);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    names.push(buf.toString("utf8", p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

/**
 * The exact file list the .vsix must contain, derived from the generated `vscode/` files:
 * vsce's two metadata files, plus package.json, the README (vsce stores it as readme.md),
 * the LICENSE (stored as LICENSE.txt) and one theme JSON per variant. Nothing else.
 */
export function expectedVsixEntries(generated: Record<string, string>): string[] {
  const themes = Object.keys(generated)
    .filter((f) => /^vscode\/themes\/[^/]+\.json$/.test(f))
    .map((f) => `extension/${f.slice("vscode/".length)}`);
  return [
    "[Content_Types].xml",
    "extension.vsixmanifest",
    "extension/LICENSE.txt",
    "extension/package.json",
    "extension/readme.md",
    ...themes,
  ].sort();
}
