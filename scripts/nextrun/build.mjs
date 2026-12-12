// NextRun · genera la web estática en _site/ (la publica GitHub Pages cada hora).
import { cp, mkdir, writeFile } from "node:fs/promises";
import { fetchAnswer } from "./strava.mjs";
import { compute, resumen } from "./engine.mjs";

const { answer } = await fetchAnswer();
const store = await compute(answer);
await mkdir("_site/nextrun/data", { recursive: true });
await cp("nextrun", "_site/nextrun", { recursive: true });
await writeFile("_site/nextrun/data/acts.json", JSON.stringify(answer));
await writeFile("_site/nextrun/data/resumen.json", JSON.stringify(resumen(store), null, 1));
await writeFile("_site/index.html", '<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=nextrun/"><a href="nextrun/">NextRun</a>');
console.log("OK · web generada"); // el registro de Actions es público: no imprimimos cifras
