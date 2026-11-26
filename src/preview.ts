// npm run preview: writes preview/index.html (rendered by src/lib/preview.ts). Colors come only from the palette.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT, loadVariants } from "./lib/palette.js";
import { renderPreview } from "./lib/preview.js";

const out = path.join(ROOT, "preview", "index.html");
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, renderPreview(loadVariants()));
console.log("wrote", path.relative(ROOT, out));
