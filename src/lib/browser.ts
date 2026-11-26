// Pure helpers for scripts/screenshots.ts: locate a headless-capable Chromium browser (Edge/Chrome)
// and read PNG dimensions. No I/O here: callers pass `exists` and the environment in.
import path from "node:path";

export type Env = Record<string, string | undefined>;
export type BrowserLookup = { ok: true; path: string } | { ok: false; message: string };

export const BROWSER_ENV = "NETRUNNER_BROWSER";

/** Well-known install locations, most preferred first. */
export function browserCandidates(platform: NodeJS.Platform, env: Env): string[] {
  if (platform === "win32") {
    const roots = [env["ProgramFiles(x86)"], env.ProgramFiles, env.LOCALAPPDATA].filter((r): r is string => !!r);
    const rel = [
      ["Microsoft", "Edge", "Application", "msedge.exe"],
      ["Google", "Chrome", "Application", "chrome.exe"],
    ];
    return rel.flatMap((r) => roots.map((root) => path.win32.join(root, ...r)));
  }
  if (platform === "darwin") {
    return [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
  }
  return ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"].flatMap((b) =>
    ["/usr/bin", "/usr/local/bin", "/snap/bin"].map((d) => path.posix.join(d, b)),
  );
}

/** NETRUNNER_BROWSER wins (and must exist); otherwise the first existing candidate. */
export function findBrowser(platform: NodeJS.Platform, env: Env, exists: (p: string) => boolean): BrowserLookup {
  const override = env[BROWSER_ENV];
  if (override) {
    return exists(override)
      ? { ok: true, path: override }
      : { ok: false, message: `screenshots: ${BROWSER_ENV} is set to "${override}", but that file does not exist.` };
  }
  const candidates = browserCandidates(platform, env);
  const found = candidates.find(exists);
  if (found) return { ok: true, path: found };
  return {
    ok: false,
    message: [
      "screenshots: no Chromium-based browser (Microsoft Edge or Google Chrome) was found. Looked in:",
      ...candidates.map((c) => `  - ${c}`),
      `Install Edge or Chrome, or set ${BROWSER_ENV} to the browser executable, then re-run npm run screenshots.`,
    ].join("\n"),
  };
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width/height from a PNG's IHDR chunk, or null if the buffer is not a PNG. */
export function pngSize(buf: Uint8Array): { width: number; height: number } | null {
  if (buf.length < 24 || PNG_SIGNATURE.some((b, i) => buf[i] !== b)) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (String.fromCharCode(...buf.subarray(12, 16)) !== "IHDR") return null;
  return { width: dv.getUint32(16), height: dv.getUint32(20) };
}
