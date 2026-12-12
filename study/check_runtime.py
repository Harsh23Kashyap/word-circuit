"""Prospective compact-runtime comparisons against saved, sealed native outputs."""
import json,sys
from pathlib import Path
import numpy as np
from compact import CompactLexicon
z=np.load('results/first/arrays.npz');a={k:z[k] for k in z.files};c=CompactLexicon(a['offsets'],a['labels'],a['end'],a['word_offsets'],a['word_indices']);T=a['native_table'];p=a['native_to_compact'];inv=a['compact_to_native'];N=len(inv);counts={'raw_transitions':0,'base_mask_entries':0,'blank_previous_updates':0,'repeat_updates':0,'inactive_resets':0,'trace_last_label_mask_entries':0,'trace_frames':0,'trace_word_lookups':0}
for start in range(0,N,4096):
 s=np.arange(start,min(start+4096,N));tok=np.arange(41);old=T[inv[s]];expected=np.where(old>=0,p[np.maximum(old,0)],-1);got=c.transitions(s[:,None],tok);assert np.array_equal(got,expected);counts['raw_transitions']+=got.size
 expected_mask=expected>=0;expected_mask[:,0]=True;assert np.array_equal(c.mask(s,np.full_like(s,-1)),expected_mask);counts['base_mask_entries']+=expected_mask.size
 nxt=np.where(expected<0,c.sink,expected);nxt=np.where(a['end'][nxt],0,nxt);nxt[:,0]=s;assert np.array_equal(c.update(s[:,None],tok,0),nxt);counts['blank_previous_updates']+=nxt.size
 assert np.array_equal(c.update(s[:,None],tok,tok),np.broadcast_to(s[:,None],nxt.shape));counts['repeat_updates']+=nxt.size
 assert not c.update(s,-1,-1).any();counts['inactive_resets']+=len(s)
traces=json.loads(Path('results/first/traces.json').read_text())['traces']
for t in traces:
 for f in t['frames']:
  s=f['state'];base=T[int(inv[s])] >= 0;base[0]=True
  for last in range(-1,41):
   expected=base.copy()
   if last>=0:expected[last]=True
   assert np.array_equal(c.mask(np.array(s),np.array(last)),expected);counts['trace_last_label_mask_entries']+=41
  assert int(c.update(np.array(s),np.array(f['emitted']),np.array(f['last'])))==f['next_state'];assert c.words([s])[0]==f['word_indices'];counts['trace_frames']+=1;counts['trace_word_lookups']+=1
result={'mismatches':0,'checks':counts,'candidate_backing_arrays':{name:int(getattr(c,name).nbytes) for name in ['offsets','labels','end','word_offsets','word_indices']},'dense_lookup_used_by_candidate':False,'scope':'CPU compact API validation only, no timing/GPU/decoder/clinical claim'}
out=Path(sys.argv[1] if len(sys.argv)>1 else 'results/runtime.json');out.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('Compact-array runtime terminal complete; all registered comparisons passed')
