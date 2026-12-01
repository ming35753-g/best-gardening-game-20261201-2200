// Sunpatch Garden — hand-in program (make.fun program/v1).
//
// Copies game/ and screenshots/ from this repository to /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the kit's vendor/makefun-game.ts. Standard library
// only, no network, deterministic: two runs write the same bytes.

import { cp, mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

await mkdir(out, { recursive: true });
await cp(join(root, "game"), join(out, "game"), { recursive: true });
await cp(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });

const dossier = await buildDossier(root, { text_max_bytes: 163840 });
await writeFile(join(out, "dossier.json"), dossier);

console.log(`Sunpatch Garden handed in to ${out}`);
