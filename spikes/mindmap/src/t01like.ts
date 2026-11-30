import { readFileSync } from "node:fs";
import { fixtureToAtelier, type ProjectData } from "../../data-model/src/index.ts";

export const t01Like = (): ProjectData =>
  structuredClone(fixtureToAtelier(JSON.parse(readFileSync(new URL("../../../fixtures/T01_fixture.json", import.meta.url), "utf8"))));
