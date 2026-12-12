# Jonathan C. Kao — source reading

Official UCLA faculty role and the lab joining page were verified on 13 December 2026. No surname or alias match appeared in the original 294 owner-reported contacted records or the existing new campaign. No connected Gmail or outreach was used.

## Paper coverage

LightBeam: An Accurate and Memory-Efficient CTC Decoder for Speech Neuroprostheses, Ebrahim Feghhi, Junlin Hu, Nima Hadidi and Jonathan C. Kao, arXiv:2603.14002v1.

The complete PDF has fourteen pages: five main pages including acknowledgements, disclosure, contributions and references, followed by nine supplement pages. All 885 extracted physical lines were read in three bounded ranges to EOF. Sections1–9 and supplementaryA–K, all tables/captions, the GEC prompt and both reference lists were read. Rendered PDF page2 (Algorithm1) and page10 (supplementE.2–E.4) were inspected; other plots have text/caption coverage, not a complete rendered-figure audit.

## Mechanism and reported findings

The encoder emits39 phonemes, blank and word boundary. A dense lexicon transition table constrains a CTC beam; blank and repeated tokens do not advance the word prefix. Each acoustic beam retains several orthographic interpretations, preserving homophones. A4-gram model handles cheap word-boundary expansion, while a fine-tuned Llama3.2 1B periodically replaces those scores with full-sequence language-model scores. End-of-sentence rescoring considers punctuation. The paper additionally trains bounded-left-context Transformers and uses a separate fine-tuned8B model for generative correction.

The reported main comparison is roughly320GB to10GB host RAM with better word error rates, but greater decoding RTF than WFST. Those are the authors’ measurements on their benchmark pipeline and RTX5090; they are not results reproduced here. Ablations support intermediate rescoring and next-word adaptation. Larger3B rescoring improves one benchmark at additional memory/latency cost. Discussion acknowledges output jitter and adaptation dependence.

## Details requiring care

- Main Section3.4.2 says1.25seconds for B2T25; Figure2/TableA5 specify15 frames at80ms (1.2seconds), matching the later discussion. Preserve the discrepancy rather than silently selecting a value for a purported replication.
- SupplementF prose says one training epoch while TableA6 lists three. Main text says combined training/validation adaptation; supplement prose describes training sentences and validation tuning. Do not claim a resolved training recipe.
- Main B2T24 dataset description says12100 sentences/25sessions; supplement split counts and24days do not directly reconcile. Do not invent missing allocations.
- This paper concerns patient intracranial data, but the current project has acquired no patient recordings or model weights and has performed no clinical evaluation.

## Code inspected

The paper links https://github.com/ebrahimfeghhi/brainaudio at pinned head90e0ac086d4dee643be154f446a6c374600575d7. Its complete non-truncated API tree contains2384blobs. An initial unbounded path listing was truncated; the complete tree was then saved and filtered locally. This is an inventory, not complete repository reading.

README.md (130lines), pyproject.toml (48lines) and lexicon_constraint.py (782lines) were read to EOF. No package was installed or executed. README requires an external4.9GB4-gram LM and participant-trained models; these were not acquired. The full package has CUDA/NeMo/KenLM/training dependencies that are not assumed available.

The repository has no root license file or package license declaration in the inspected tree, but the selected lexicon_constraint.py explicitly carries NVIDIA copyright and Apache2.0 terms. A future reuse of that file must retain its header and supply the license; the header does not establish permission for all other repository files or data. Sources currently remain private/ignored.

The vectorized class allocates an int64 dense table plus sink state and word-end metadata, gathers masks by state, permits blank/last labels, and resets a completed-word boundary to root. A compressed representation must preserve exact sink, blank, repeat, inactive-beam and homophone behavior, not merely word acceptance.

## Next hypothesis — not run or registered

A lossless compact transition representation may reduce the lexicon-table allocation while preserving the native constraint behavior. Compare against both native int64 dense storage and a stronger int32 dense control, plus a sparse baseline. An exhaustive state/token equivalence check and targeted CTC sequence replay could establish correctness on a pinned licensed lexicon. Count only explicitly stored array bytes; exclude no shared payload silently. CPU-only experiments cannot establish GPU speed, total pipeline RAM, word-error improvement or clinical suitability.

No protocol, benchmark, result, implementation, repository or website for this extension exists yet. Freeze scope, source/license, input selection, controls and independent checks before collecting scores.

## Advising route

The lab permits PhD-interest email but requires admission first and does not promise replies. MS/undergraduate positions require UCLA enrollment or recent graduation, a year commitment and an institutional-login application. External eligibility is not assumed. No application or message was submitted.
