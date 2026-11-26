// npm run screenshots: render the preview once per variant and capture it, full page, to
// docs/screenshots/<key>.png with headless Edge/Chrome (driven over the DevTools protocol).
// Exits 1 with a clear message when no browser is found (set NETRUNNER_BROWSER to override).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, loadVariants } from "../src/lib/palette.js";
import { renderPreview } from "../src/lib/preview.js";
import { findBrowser, pngSize } from "../src/lib/browser.js";

// section max-width 1400 + 2 * 24px margin
const WIDTH = 1448;
const OUT_DIR = path.join(ROOT, "docs", "screenshots");
const PAGE_DIR = path.join(ROOT, "preview");

const browser = findBrowser(process.platform, process.env, existsSync);
if (!browser.ok) {
  console.error(browser.message);
  process.exit(1);
}

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void };

class Cdp {
  private id = 0;
  private pending = new Map<number, Pending>();
  private listeners: { method: string; sessionId?: string; fn: (p: any) => void }[] = [];
  private constructor(private ws: WebSocket) {
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p?.reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else p?.resolve(msg.result);
        return;
      }
      for (const l of this.listeners) if (l.method === msg.method && l.sessionId === msg.sessionId) l.fn(msg.params);
    });
  }
  static open(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new Cdp(ws)), { once: true });
      ws.addEventListener("error", () => reject(new Error(`could not connect to ${url}`)), { once: true });
    });
  }
  send(method: string, params: object = {}, sessionId?: string): Promise<any> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  once(method: string, sessionId?: string): Promise<any> {
    return new Promise((resolve) => {
      const l = { method, sessionId, fn: (p: any) => { this.listeners.splice(this.listeners.indexOf(l), 1); resolve(p); } };
      this.listeners.push(l);
    });
  }
  close() { this.ws.close(); }
}

function launch(exe: string, profile: string): Promise<{ wsUrl: string; kill: () => void }> {
  const proc = spawn(exe, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--force-device-scale-factor=1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  return new Promise((resolve, reject) => {
    let err = "";
    const timer = setTimeout(() => { proc.kill(); reject(new Error(`browser did not start within 30s:\n${err}`)); }, 30_000);
    proc.on("error", (e) => { clearTimeout(timer); reject(new Error(`could not start ${exe}: ${e.message}`)); });
    proc.on("exit", (code) => { clearTimeout(timer); reject(new Error(`browser exited (code ${code}) before DevTools was ready:\n${err}`)); });
    proc.stderr.on("data", (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) { clearTimeout(timer); proc.removeAllListeners("exit"); resolve({ wsUrl: m[1], kill: () => proc.kill() }); }
    });
  });
}

async function capture(cdp: Cdp, url: string): Promise<Buffer> {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = cdp.once("Page.loadEventFired", sessionId);
  await cdp.send("Page.navigate", { url }, sessionId);
  await loaded;
  await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => 0)", awaitPromise: true }, sessionId);
  const { cssContentSize } = await cdp.send("Page.getLayoutMetrics", {}, sessionId);
  const height = Math.ceil(cssContentSize.height);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }, sessionId);
  await cdp.send("Target.closeTarget", { targetId });
  return Buffer.from(data, "base64");
}

const profile = mkdtempSync(path.join(os.tmpdir(), "netrunner-shots-"));
let kill = () => {};
try {
  console.log("browser:", browser.path);
  const b = await launch(browser.path, profile);
  kill = b.kill;
  const cdp = await Cdp.open(b.wsUrl);
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(PAGE_DIR, { recursive: true });
  for (const v of loadVariants()) {
    const page = path.join(PAGE_DIR, `${v.key}.html`);
    writeFileSync(page, renderPreview([v]));
    const png = await capture(cdp, pathToFileURL(page).href);
    const size = pngSize(png);
    if (!size) throw new Error(`browser returned something that is not a PNG for ${v.key}`);
    const out = path.join(OUT_DIR, `${v.key}.png`);
    writeFileSync(out, png);
    console.log(`wrote ${path.relative(ROOT, out)} (${size.width}x${size.height})`);
  }
  cdp.close();
} catch (e) {
  console.error(`screenshots: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  kill();
  // the browser may hold the profile briefly after kill
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
