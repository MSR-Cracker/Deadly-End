// Generates assets/ from embedded base64 (snapshot push is text-only).
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { ASSETS as A1 } from "./assets-1.mjs";
import { ASSETS as A2 } from "./assets-2.mjs";
import { ASSETS as A3 } from "./assets-3.mjs";
import { ASSETS as A4 } from "./assets-4.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "assets"), { recursive: true });
let n = 0;
for (const ASSETS of [A1, A2, A3, A4])
  for (const [name, b64] of Object.entries(ASSETS)) { writeFileSync(join(root, "assets", name), Buffer.from(b64, "base64")); n++; }
console.log("generated", n, "assets");
