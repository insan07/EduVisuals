import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(path) {
  const source = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
const { safeReturnPath } = await load("lib/navigation.ts");
for (const value of ["https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)", "/\n/evil", null, ""]) {
  assert.equal(safeReturnPath(value), "/dashboard");
}
assert.equal(safeReturnPath("/uploader/upload?subject=Biology"), "/uploader/upload?subject=Biology");
assert.equal(safeReturnPath("/visuals?q=plant%20cells#results"), "/visuals?q=plant%20cells#results");
console.log("PASS: return URLs reject external destinations, backslashes and control characters");

const { serializeCsv } = await load("lib/csv.ts");
const csv = serializeCsv([["Title", "Count"], ['Cells, "labelled"', 3], ["=HYPERLINK(\"unsafe\")", 2], ["  +SUM(A1:A2)", 0]]);
assert.ok(csv.startsWith("\uFEFF"));
assert.ok(csv.includes('"Cells, ""labelled"""'));
assert.ok(csv.includes('"\'=HYPERLINK(""unsafe"")"'));
assert.ok(csv.includes('"\'  +SUM(A1:A2)"'));
console.log("PASS: CSV export quotes user text and neutralises spreadsheet formulas");
