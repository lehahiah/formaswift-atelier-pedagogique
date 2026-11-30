import { fixtureToAtelier, canonicalize, exportJson, computeDuration, computeCoverage } from "../../data-model/src/index.ts";
import * as store from "../src/store.ts";

(window as any).__api = { ...store, canonicalize, exportJson, computeDuration, computeCoverage, fixtureToAtelier };
document.getElementById("status")!.textContent = "prêt";
