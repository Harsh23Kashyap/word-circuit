# Prospective runtime follow-up

The first storage census has completed. Before collecting any follow-up runtime outcomes, implement an actual compact-array lookup API. The first runner materialized a dense comparison table while validating encoded child IDs; it did not integrate a compact lookup into LightBeam. Preserve that boundary and the first protocol/results unchanged.

Load only the frozen compact offsets, token labels, end mask and word payload. Use vectorized per-row binary search to infer child IDs; do not consult a dense table in candidate methods. Supply mask, update and ordered homophone lookup methods. No tuning, timing or GPU claim.

Compare every state/token raw transition, every state/token update with previous blank, every repeat branch, all inactive resets and every base mask against the saved native table under the existing mapping. Check all42last-label overrides on every saved trace-frame state, and every saved trace transition/word lookup. A separate validation process may load native comparison arrays; they are not candidate state. Save exact check counts and backing array bytes. No further data selection is allowed. Failures remain recorded; any correctness repair is reported before re-execution. This follow-up is a deterministic validation, not new efficacy evidence.
