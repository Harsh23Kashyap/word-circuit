"""Independent prefix-tuple oracle; does not import the runner or native class."""
import hashlib,json,re,sys
from pathlib import Path
import numpy as np
out=Path(sys.argv[1] if len(sys.argv)>1 else 'results/first');summary=json.loads((out/'summary.json').read_text());traces=json.loads((out/'traces.json').read_text());z=np.load(out/'arrays.npz');a={k:z[k] for k in z.files};vocab=traces['vocab'];lookup={x:i for i,x in enumerate(vocab)}
rows=[];prefixset={()};ends={}
for lineno,line in enumerate(Path('data/cmudict.dict').read_text().splitlines()):
 p=line.split('#',1)[0].split()
 if not p:continue
 tokens=tuple(lookup[re.sub('[012]','',x)] for x in p[1:])+(40,);row={'row':lineno,'word':p[0],'tokens':tokens,'digest':hashlib.sha256(line.encode()).hexdigest()};idx=len(rows);rows.append(row);ends.setdefault(tokens,[]).append(idx)
 for j in range(1,len(tokens)+1):prefixset.add(tokens[:j])
prefixes=sorted(prefixset,key=lambda p:(len(p),p));ids={p:i for i,p in enumerate(prefixes)};N=len(prefixes);children=[{} for _ in range(N+1)]
for p,i in ids.items():
 if p:children[ids[p[:-1]]][p[-1]]=i
for p in ends:children[ids[p]][40]=0
assert N==summary['prefix_states_without_sink'] and len(rows)==summary['dictionary_rows']
assert list(a['native_to_compact'][a['compact_to_native']])==list(range(N+1))
T=a['native_table'];off=a['offsets'];labels=a['labels'];ce=a['end'];p=a['native_to_compact'];inverse=a['compact_to_native'];wo=a['word_offsets'];wi=a['word_indices'];csr_o=a['csr_offsets'];csr_l=a['csr_labels'];csr_t=a['csr_targets']
checks=0
for i in range(N+1):
 prefix=prefixes[i] if i<N else None;actual_end=prefix in ends;assert bool(ce[i])==actual_end
 if i<N:assert wi[int(wo[i]):int(wo[i+1])].tolist()==ends.get(prefix,[])
 normal={} if prefix is None else {t:s for t,s in children[i].items() if not (actual_end and t==40)}
 lo,hi=int(off[i]),int(off[i+1]);assert labels[lo:hi].tolist()==sorted(normal)
 for j,t in enumerate(labels[lo:hi]):assert lo+j+1==normal[int(t)]
 native=T[int(inverse[i])]
 for t in range(41):
  expected=children[i].get(t,-1);observed=int(native[t]);assert (-1 if observed<0 else int(p[observed]))==expected;checks+=1
 assert csr_l[int(csr_o[i]):int(csr_o[i+1])].tolist()==sorted(children[i]);assert csr_t[int(csr_o[i]):int(csr_o[i+1])].tolist()==[children[i][t] for t in sorted(children[i])]
selected=sorted(rows,key=lambda r:(r['digest'],r['row']))[:64];allowed_rows={r['row']:r for r in selected};assert len(traces['traces'])==320 and {t['row'] for t in traces['traces']}==set(allowed_rows)
frames=0
for trace in traces['traces']:
 r=allowed_rows[trace['row']];assert trace['tokens']==list(r['tokens']) and trace['word']==r['word'];state=0;last=-1
 raw=list(r['tokens']);variants={'plain':raw,'repeat':[t for t in raw for _ in range(2)],'blank-separated':[t for x in raw for t in (x,0)],'double-boundary':raw+[40],'invalid-after-word':raw+[40,39,40]};assert [f['emitted'] for f in trace['frames']]==variants[trace['variant']]+[-1]
 for f in trace['frames']:
  assert f['state']==state and f['last']==last and f['equal'];valid=set(children[state])|{0}
  if last>=0:valid.add(last)
  assert f['valid_tokens']==sorted(valid);token=f['emitted'];assert f['allowed']==(token>=0 and token in valid)
  boundary_target=children[state].get(40,-1);expected_indices=[] if boundary_target<0 or boundary_target==N else ends.get(prefixes[boundary_target],[]);assert f['word_indices']==expected_indices and f['words']==[rows[j]['word'] for j in expected_indices]
  if token<0:state=0
  elif token!=0 and token!=last:
   state=children[state].get(token,N)
   if state<N and prefixes[state] in ends:state=0
  assert f['next_state']==state;last=token;frames+=1
edges=sum(map(len,children));normal_edges=N-1
sizes={'native_dense64':(N+1)*41*8,'dense32':(N+1)*41*4,'csr32':(N+2)*4+edges*5,'implicit_bfs':(N+2)*4+normal_edges}
assert sizes==summary['transition_payload_bytes'];assert summary['common_endmask_bytes']==N+1;assert summary['normalized_word_payload_bytes']==(N+2)*4+len(rows)*4;assert summary['validation_mapping_bytes']==(N+1)*8
assert summary['native_raw_transition_checks']==checks and summary['mask_entry_checks']==(N+1)*41*42 and summary['update_checks']==(N+1)*83 and summary['homophone_state_checks']==N+1 and summary['trace_frames']==frames and summary['mismatches']==0
for control in ['native64','dense32','csr32']:
 key='native_dense64' if control=='native64' else control;assert summary[f'{control}_minus_candidate_bytes']==sizes[key]-sizes['implicit_bfs']
print(f'Independent tuple oracle passed: {N+1}states, {checks}transitions, all compressed edges/payloads, {len(traces["traces"])}traces/{frames}frames and exact byte counts')
