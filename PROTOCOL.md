# Prospective protocol — compact lexicon transitions

Frozen before executing the native lexicon or collecting representation outcomes.

## Question and boundary

Can a compact breadth-first transition representation preserve LightBeam's selected native lexicon API while storing fewer transition-array bytes than a 32-bit dense table? This adapts a conventional succinct-trie idea to the pinned implementation; no algorithmic novelty or state-of-the-art compression claim is made.

This is a CPU lexicon-component experiment. It does not train an encoder, load an N-gram/LLM, run a CTC beam search, decode patient recordings, measure word error rate, measure GPU throughput, estimate total pipeline RAM or establish clinical suitability. No data/model services or GPU will be used.

## Frozen source and input

Use the unchanged Apache2.0-header lexicon_constraint.py from BrainAudio90e0ac086d4dee643be154f446a6c374600575d7. Invoke VectorizedLexiconConstraint on CPU with torch2.10.0, numpy2.4.2 and one CPU thread. No AST or constructor bypass.

Use every pronunciation entry in CMUdict74790861f652b15e4ac49015a90074ad62a27690. Remove inline comments and stress digits0/1/2; preserve each spelling/pronunciation entry and its row order. Map sorted39phoneme symbols to1..39, blank0, word boundary40; append boundary to every entry. Keep duplicate pronunciations and homophone indices. This dictionary is a component input, not the paper's100k-word ImagineVille vocabulary. All source/data hashes and trace selection are in STUDY_INPUTS.json.

## Representations and controls

1. Native int64 dense table, end-state mask and metadata unchanged.
2. Stronger int32 dense control, checked to hold all values exactly. Its transition payload is four bytes per state/token cell.
3. Conventional CSR: uint32 row offsets, uint8 token labels and int32 child IDs, representing the complete native table including terminal boundary-to-root edges.
4. Candidate: sort each trie's child tokens and assign breadth-first state IDs. Store uint32 row offsets and uint8 child labels. Since each node's children occupy a contiguous range, infer child IDs from the global edge offset and rank. Terminal boundary-to-root edges use the same end-state mask. Keep the native sink, blank/repeat rules, completed-word reset and inactive reset behavior. Word payload indices stay exactly equal under state renumbering.

Report each representation's transition arrays separately, the common end-state mask separately, and a normalized packed homophone index payload separately. These are array-payload counts, not resident memory, allocator overhead, Python dict/trie cost, temporary compilation memory or total decoder memory. Native construction and the full trie remain present during the experiment; no process-memory saving is claimed. A state mapping is validation-only and must be counted separately rather than hidden if used in a runtime deployment.

## Correctness requirements

- Exhaustively check every state/token transition against the unchanged native table under the reversible state mapping.
- For every state and last-label value−1..40, compare all41native constraint-mask entries with the compact representation's mask, including blank/repeat overrides and sink.
- Check every state/token update with previous label blank; check every repeat branch and every inactive−1 reset. The native API takes previous-label tensors; no uninspected caller semantics are inferred.
- Compare all state homophone lookups under the mapping, preserving order and duplicate word indices.
- Select64dictionary rows by the smallestSHA256raw-line digests, row index tie break. For each, replay five authored traces: ordinary pronunciation+boundary, immediate token repetitions, blanks between phones, doubled boundary, and invalid phone after a word boundary; append an inactive reset to each. Record masks, raw emitted labels, previous labels, pre/post states, word alternatives and equalities at every frame. These are authored traces over real dictionary entries, not patient trials.
- An independent checker builds a separate prefix dictionary directly from the pinned lexical input, checks all states/edges/payloads against saved arrays, reconstructs trace transitions without invoking the candidate runner, and independently recomputes byte counts and native correspondence.
- A full fresh run must reproduce all deterministic result files byte for byte. Keep the first run and any first failure; repair plumbing only with a recorded reason, never select favorable outcomes or change controls after seeing results.

## Reporting rule

This is a finite deterministic census, so report exact counts and differences rather than a population confidence interval. Any mismatch fails correctness and remains visible. Memory reduction follows the specified representation and does not imply faster mask generation. Even complete equivalence of this component does not establish whole-decoder or clinical equivalence. Preserve stronger-control comparisons and any representation tradeoff in the application.

## Application after results

Build a source-bound lexicon review tool: choose one saved pronunciation/trace, step through blank/repeat/word-boundary/reset decisions, inspect valid next tokens and homophones, compare actual payload sizes, and export the trace and a reviewer note. Explain the question/finding first and disclose deeper study detail on demand. No fresh speech simulation or device control will be presented as measured data.
