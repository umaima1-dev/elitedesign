import { readFileSync } from "node:fs";
import { join } from "node:path";

export const fx = (n: string) => readFileSync(join(__dirname, "../../src/lib/scrapers/__fixtures__", n), "utf8");
