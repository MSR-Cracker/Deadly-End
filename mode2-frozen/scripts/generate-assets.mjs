// Generates assets/ from embedded base64 (snapshot push is text-only).
import { mkdirSync, writeFileSync, copyFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { ASSETS as A1 } from "./assets-1.mjs";
import { ASSETS as A2 } from "./assets-2.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ALIASES = {"door1.webp": "door.webp", "loading-bg.webp": "bg-lake.webp", "map-bg-1.webp": "bg-map.webp", "map-bg-2.webp": "bg-cave.webp", "map-bg-3.webp": "bg-peak.webp", "menu-bg.webp": "bg-menu.webp", "pause-bg.webp": "bg-peak.webp", "settings-bg.webp": "bg-cave.webp"};
mkdirSync(join(root, "assets"), { recursive: true });
for (const ASSETS of [A1, A2])
  for (const [n, b] of Object.entries(ASSETS)) writeFileSync(join(root, "assets", n), Buffer.from(b, "base64"));
for (const [n, src] of Object.entries(ALIASES)) copyFileSync(join(root, "assets", src), join(root, "assets", n));
console.log("generated assets");
