import { fixtureToAtelier, canonicalize, exportJson, computeDuration, computeCoverage } from "../../../src/domain/index.ts";
import * as store from "../../../src/storage/store.ts";

(window as any).__api = { ...store, canonicalize, exportJson, computeDuration, computeCoverage, fixtureToAtelier };
document.getElementById("status")!.textContent = "prêt";
