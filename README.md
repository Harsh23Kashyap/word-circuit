# Word Circuit

A lossless compact lexicon-component extension related to [LightBeam](https://arxiv.org/abs/2603.14002), by Ebrahim Feghhi, Junlin Hu, Nima Hadidi and Jonathan C. Kao.

[Interactive review workbench](https://harsh23kashyap.github.io/word-circuit/) · [Frozen protocol](PROTOCOL.md) · [Paper reading](READING_NOTES.md)

## Result

Over every pronunciation in a pinned CMUdict release, the compact representation agreed with the unchanged native lexicon API. Transition-array payload was 1,835,342 bytes versus 60,199,152 for a 32-bit dense control and 3,878,141 for conventional CSR. This is 96.95% less than dense32 and 52.67% less than ordinary CSR for this input and accounting boundary.

These are stored array sizes. The validation process retains the native trie, mapping arrays and temporary dense comparisons. No process-memory, total-decoder RAM, GPU speed, speech accuracy or clinical improvement was established.

## What was executed

The selected native lexicon constructor and methods run unchanged on CPU, from BrainAudio commit `90e0ac086d4dee643be154f446a6c374600575d7`. The input is all 135,166 CMUdict pronunciation entries, with stress digits removed, 39 phonemes, blank and boundary. It differs from the paper's ImagineVille vocabulary. Sorted breadth-first node numbering allows child IDs to be inferred from edge offsets and token rank; this is an engineering adaptation of a conventional succinct-trie idea, not a new compression-theory claim.

The census checks 15,049,788 raw transitions, 632,091,096 mask entries, 30,466,644 update cases and 367,068 homophone-state lookups. There were zero mismatches. An independent prefix-tuple oracle reconstructs every edge and payload and 320 authored traces/3,775 frames. A fresh complete run reproduced all three saved output files byte for byte. Fourteen original scientific file seals preserve the protocol, inputs, source and first outputs.

Each representation also needs a 367,068-byte end mask. A normalized packed word-index payload uses 2,008,940 bytes. The two validation-only state mappings use 2,936,544 bytes. Transition byte counts exclude these equally shared or separately reported items, Python objects, allocator overhead, beam state and model memory. See the protocol for the exact boundary.

## Standalone compact API

A separately registered follow-up executes `study/compact.py` directly from compact arrays, with no dense table consulted by candidate methods. All state/token raw transitions, base masks, previous-blank updates, repeat updates and inactive resets passed against the saved native outputs. All 42 last-label overrides were checked on every saved trace-frame state (6,500,550 mask entries), along with trace updates and ordered homophone lookups. `RUNTIME_SEAL.json` protects this four-file follow-up separately from the original study. It remains a CPU component API, without CUDA-loop integration or a timing claim.

```python
import numpy as np
from study.compact import CompactLexicon

with np.load('results/first/arrays.npz') as saved:
    lexicon = CompactLexicon(*(saved[key] for key in
        ['offsets', 'labels', 'end', 'word_offsets', 'word_indices']))
allowed = lexicon.mask(np.array([0]), np.array([-1]))
```

## Application

Find one of 64 hash-selected pronunciations, compare five authored CTC-style traces, step through saved prefix decisions, inspect allowed tokens and homophones, and export a source-bound JSON review or CSV trace. Notes are local to the browser. It is a review tool; no language model or patient recording is run in the page.

## Reproduce

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python study/check_seals.py
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python study/check.py results/first
node study/check_site.mjs
# Full fresh native run, preserving results/first:
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python study/run.py results/fresh
```

The recorded environment was Python 3.12.12, NumPy 2.4.2, PyTorch 2.10.0 and one CPU thread. The native runner requires an output directory that does not already exist. Serve `website/` over HTTP to use the application. `LOCAL_QA.md` records interaction checks and manual gaps.

## Sources and limits

The complete 14-page paper and supplement were read. Selected README, package metadata and the 782-line lexicon file were read; the entire upstream repository was not read or installed. Only the selected Apache 2.0 file is vendored. No decoder, encoder training, N-gram model, delayed-fusion LLM, acoustic logits, benchmark patient data or GPU kernel was run. Component equivalence does not prove whole-decoder equivalence or integration readiness. In particular, compact mask generation and state updates have not been integrated or timed in LightBeam's CUDA loop.

Independent implementation is MIT-licensed. The unchanged native file retains NVIDIA copyright and Apache 2.0 terms in `vendor/`; CMUdict retains its own redistribution notice in `data/CMUDICT_LICENSE` and the website. The cited paper is not bundled. No affiliation or endorsement is implied.
