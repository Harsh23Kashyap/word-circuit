import fs from "node:fs";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  entries,
  variants,
  traceFor,
  csv,
  review,
  decision,
} from "../website/engine.mjs";
const data = JSON.parse(fs.readFileSync("website/data.json")),
  source = JSON.parse(fs.readFileSync("results/first/traces.json")),
  summary = JSON.parse(fs.readFileSync("results/first/summary.json"));
assert.deepEqual(data.traces, source.traces);
assert.deepEqual(data.summary, summary);
assert.equal(entries(data).length, 64);
assert.equal(entries(data, "zzzzzzz-does-not-exist").length, 0);
let count = 0;
for (const t of source.traces) {
  assert.deepEqual(traceFor(data, t.row, t.variant), t);
  const lines = csv(data, t).trim().split("\n");
  assert.equal(lines.length, t.frames.length + 1);
  for (let i = 0; i < t.frames.length; i++) {
    const r = review(data, t, i, "review note");
    assert.deepEqual(r.selected_saved_frame, t.frames[i]);
    assert.deepEqual(r.saved_trace, t);
    assert.equal(r.note, "review note");
    assert.ok(decision(t.frames[i], summary.prefix_states_without_sink));
    count++;
  }
}
assert.equal(count, 3775);
assert.equal(variants.length, 5);
assert.equal(
  crypto
    .createHash("sha256")
    .update(fs.readFileSync("website/data.json"))
    .digest("hex"),
  JSON.parse(fs.readFileSync("website/release.json")).data_sha256,
);
console.log(
  "All320source traces/3775frames,64entries,JSON/CSV exports,empty search and release pin checked",
);
