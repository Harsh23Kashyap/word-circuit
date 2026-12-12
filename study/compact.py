"""Standalone NumPy compact-trie component, independent of dense transition storage."""
import numpy as np

class CompactLexicon:
    def __init__(self, offsets, labels, end, word_offsets, word_indices):
        self.offsets = offsets
        self.labels = labels
        self.end = end
        self.word_offsets = word_offsets
        self.word_indices = word_indices
        self.sink = len(end) - 1

    def transitions(self, states, tokens):
        states, tokens = np.broadcast_arrays(states, tokens)
        states = np.clip(states, 0, self.sink)
        lo = self.offsets[states].astype(np.int64)
        hi = self.offsets[states + 1].astype(np.int64)
        edge_end = hi.copy()
        while np.any(lo < hi):
            active = lo < hi
            middle = (lo + hi) // 2
            observed = self.labels[np.minimum(middle, len(self.labels) - 1)]
            lower = observed < tokens
            lo = np.where(active & lower, middle + 1, lo)
            hi = np.where(active & ~lower, middle, hi)
        match = (lo < edge_end) & (self.labels[np.minimum(lo, len(self.labels) - 1)] == tokens)
        result = np.where(match, lo + 1, -1).astype(np.int32)
        result = np.where(self.end[states] & (tokens == 40), 0, result)
        return np.where((tokens < 0) | (tokens >= 41), -1, result).astype(np.int32)

    def mask(self, states, last_labels):
        states, last_labels = np.broadcast_arrays(states, last_labels)
        result = self.transitions(states[..., None], np.arange(41)) >= 0
        result[..., 0] = True
        flat = result.reshape(-1, 41)
        last = last_labels.reshape(-1)
        valid = (last >= 0) & (last < 41)
        flat[np.flatnonzero(valid), last[valid]] = True
        return result

    def update(self, states, tokens, previous):
        states, tokens, previous = np.broadcast_arrays(states, tokens, previous)
        states = np.clip(states, 0, self.sink)
        target = self.transitions(states, tokens)
        target = np.where(target < 0, self.sink, target)
        target = np.where(self.end[target], 0, target)
        result = np.where((tokens != 0) & (tokens != previous), target, states)
        return np.where(tokens < 0, 0, result).astype(np.int32)

    def words(self, states):
        targets = self.transitions(np.asarray(states), 40).reshape(-1)
        return [self.word_indices[int(self.word_offsets[t]):int(self.word_offsets[t+1])].tolist() if t >= 0 else [] for t in targets]
