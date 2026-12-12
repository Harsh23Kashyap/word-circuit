"""Frozen full-dictionary component census; no acoustic model or patient data."""
import hashlib,importlib.util,io,json,os,re,sys,zipfile
from collections import deque
from pathlib import Path
import numpy as np
import torch

def write_json(p,x):p.write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n')
def archive(p,**items):
 with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for name,a in sorted(items.items()):
   b=io.BytesIO();np.lib.format.write_array(b,np.asarray(a),allow_pickle=False);info=zipfile.ZipInfo(name+'.npy',date_time=(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;z.writestr(info,b.getvalue(),compresslevel=6)
def load():
 rows=[]
 for lineidx,line in enumerate(Path('data/cmudict.dict').read_text().splitlines()):
  parts=line.split('#',1)[0].split()
  if not parts:continue
  rows.append({'row':lineidx,'word':parts[0],'phones':[re.sub('[012]','',x) for x in parts[1:]],'digest':hashlib.sha256(line.encode()).hexdigest()})
 symbols=sorted({x for r in rows for x in r['phones']});assert len(symbols)==39;vocab=['<blank>']+symbols+['|'];ids={x:i for i,x in enumerate(vocab)}
 for r in rows:r['tokens']=[ids[x] for x in r['phones']]+[40]
 return rows,vocab

def main(out):
 out=Path(out);out.mkdir(parents=True,exist_ok=False);torch.set_num_threads(1);torch.set_num_interop_threads(1)
 cfg=json.loads(Path('STUDY_INPUTS.json').read_text())
 for p,h in cfg['files'].items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==h,p
 rows,vocab=load();spec=importlib.util.spec_from_file_location('native_lexicon','vendor/lexicon_constraint.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
 native=mod.VectorizedLexiconConstraint(lexicon=[r['tokens'] for r in rows],blank_index=0,device=torch.device('cpu'),word_list=[r['word'] for r in rows],word_boundary_token=40)
 T=native.transition_table.numpy();end=native._end_state_mask.numpy();N=native._sink_state;assert T.shape==(N+1,41)
 # Recover native insertion-order BFS IDs without touching the native object.
 oldnodes=[native.trie]
 for node in oldnodes:oldnodes.extend(v for k,v in node.items() if k!='__end__')
 assert len(oldnodes)==N;oldids={id(n):i for i,n in enumerate(oldnodes)}
 # Sorted BFS makes every node's children contiguous in token order.
 nodes=[native.trie];offsets=[0];labels=[]
 for node in nodes:
  children=sorted((k,v) for k,v in node.items() if k!='__end__');labels.extend(k for k,v in children);nodes.extend(v for k,v in children);offsets.append(len(labels))
 offsets.append(len(labels));offsets=np.array(offsets,dtype=np.uint32);labels=np.array(labels,dtype=np.uint8)
 p=np.empty(N+1,dtype=np.int32);inverse=np.empty(N+1,dtype=np.int32)
 for i,node in enumerate(nodes):old=oldids[id(node)];p[old]=i;inverse[i]=old
 p[N]=N;inverse[N]=N;ce=end[inverse].copy();assert len(labels)==N-1 and len(offsets)==N+2
 base=np.zeros((N+1,41),dtype=bool);C=np.full((N+1,41),-1,dtype=np.int32);payloads=[];po=[0]
 for i,node in enumerate(nodes):
  a,b=int(offsets[i]),int(offsets[i+1]);ls=labels[a:b];C[i,ls]=np.arange(a+1,b+1,dtype=np.int32);base[i,ls]=True
  if ce[i]:C[i,40]=0;base[i,40]=True
  payloads.extend(node.get('__end__',[]));po.append(len(payloads))
 po.append(len(payloads));po=np.array(po,dtype=np.uint32);payloads=np.array(payloads,dtype=np.int32)
 # All raw transitions, including sink and the special end-state boundary edge.
 for a in range(0,N+1,4096):
  v=T[a:a+4096];mapped=np.where(v>=0,p[np.maximum(v,0)],-1);assert np.array_equal(C[p[a:a+4096]],mapped)
 assert np.array_equal(T.astype(np.int32).astype(np.int64),T)
 # Complete mask census for each last-label choice and each state/token cell.
 state=torch.arange(N+1).reshape(-1,1);cbase=base.copy();cbase[:,0]=True
 for last in cfg['mask_last_labels']:
  m=native.get_constraint_mask_with_state(state,41,torch.full_like(state,last)).numpy()[:,0,:];expected=cbase[p].copy()
  if last>=0:expected[:,last]=True
  assert np.array_equal(m,expected),('mask',last)
 # Every state/token update, then every repeat and inactive branch.
 updates=0
 for a in range(0,N+1,4096):
  old=np.arange(a,min(a+4096,N+1));s=np.repeat(old[:,None],41,axis=1);tok=np.broadcast_to(np.arange(41),s.shape).copy();pre=np.zeros_like(tok);got=native.update_state(torch.from_numpy(s),torch.from_numpy(tok),torch.from_numpy(pre)).numpy();cs=p[s];nxt=C[cs,tok].copy();nxt[nxt<0]=N;nxt=np.where(ce[nxt],0,nxt);expected=np.where(tok==0,cs,nxt);assert np.array_equal(p[got],expected);updates+=tok.size
  repeat=native.update_state(torch.from_numpy(s),torch.from_numpy(tok),torch.from_numpy(tok)).numpy();assert np.array_equal(repeat,s);updates+=tok.size
 reset=native.update_state(state,torch.full_like(state,-1),torch.full_like(state,-1));assert not reset.any();updates+=N+1
 # Homophones are an ordered payload, not just a set of accepted words.
 for old in range(N+1):
  s=int(p[old]);b=int(C[s,40]);expected=[] if b<0 else payloads[int(po[b]):int(po[b+1])].tolist();assert native.get_words_at_state(old)==expected
 # Ordinary CSR control includes all raw edges, including special end rows.
 rr,ll=np.nonzero(C>=0);counts=np.bincount(rr,minlength=N+1);csr_off=np.concatenate(([0],np.cumsum(counts))).astype(np.uint32);csr_labels=ll.astype(np.uint8);csr_targets=C[rr,ll].astype(np.int32)
 traces=[];selected=sorted(rows,key=lambda r:(r['digest'],r['row']))[:64]
 for r in selected:
  raw=r['tokens'];variants={'plain':raw,'repeat':[t for t in raw for _ in range(2)],'blank-separated':[t for x in raw for t in (x,0)],'double-boundary':raw+[40],'invalid-after-word':raw+[40,39,40]}
  for variant,seq in variants.items():
   seq=seq+[-1];s=0;last=-1;frames=[]
   for emitted in seq:
    old=int(inverse[s]);mask=native.get_constraint_mask_with_state(torch.tensor([[old]]),41,torch.tensor([[last]])).numpy()[0,0].copy();expected=base[s].copy();expected[0]=True
    if last>=0:expected[last]=True
    assert np.array_equal(mask,expected);words=native.get_words_at_state(old)
    got=int(native.update_state(torch.tensor([[old]]),torch.tensor([[emitted]]),torch.tensor([[last]])).item());nxt=s
    if emitted<0:nxt=0
    elif emitted!=0 and emitted!=last:
     nxt=int(C[s,emitted]);nxt=N if nxt<0 else (0 if ce[nxt] else nxt)
    assert int(p[got])==nxt
    frames.append({'state':s,'last':last,'emitted':emitted,'allowed':bool(emitted>=0 and expected[emitted]),'valid_tokens':np.flatnonzero(expected).tolist(),'next_state':nxt,'word_indices':words,'words':[rows[i]['word'] for i in words],'equal':True});s=nxt;last=emitted
   traces.append({'id':f"row{r['row']}-{variant}",'row':r['row'],'word':r['word'],'phones':r['phones'],'tokens':raw,'variant':variant,'frames':frames})
 common=int(ce.nbytes);wordpayload=int(po.nbytes+payloads.nbytes)
 sizes={'native_dense64':int(T.nbytes),'dense32':int(T.size*4),'csr32':int(csr_off.nbytes+csr_labels.nbytes+csr_targets.nbytes),'implicit_bfs':int(offsets.nbytes+labels.nbytes)}
 summary={'dictionary_rows':len(rows),'phonemes':39,'vocabulary':41,'prefix_states_without_sink':N,'states_including_sink':N+1,'native_raw_transition_checks':(N+1)*41,'mask_entry_checks':(N+1)*41*42,'update_checks':updates,'homophone_state_checks':N+1,'traces':len(traces),'trace_frames':sum(len(t['frames']) for t in traces),'mismatches':0,'transition_payload_bytes':sizes,'common_endmask_bytes':common,'normalized_word_payload_bytes':wordpayload,'validation_mapping_bytes':int(p.nbytes+inverse.nbytes),'native64_minus_candidate_bytes':sizes['native_dense64']-sizes['implicit_bfs'],'dense32_minus_candidate_bytes':sizes['dense32']-sizes['implicit_bfs'],'csr32_minus_candidate_bytes':sizes['csr32']-sizes['implicit_bfs'],'scope':'Lexicon transition component over CMUdict only; array payload, not process/GPU/total decoder memory; no WER/clinical/speed claim.','environment':{'python':sys.version.split()[0],'numpy':np.__version__,'torch':torch.__version__,'device':'CPU','threads':1}}
 write_json(out/'summary.json',summary);write_json(out/'traces.json',{'vocab':vocab,'traces':traces});archive(out/'arrays.npz',native_table=T,native_to_compact=p,compact_to_native=inverse,offsets=offsets,labels=labels,end=ce,word_offsets=po,word_indices=payloads,csr_offsets=csr_off,csr_labels=csr_labels,csr_targets=csr_targets)
 print('Terminal complete: full native lexicon, exhaustive masks/updates, traces and deterministic arrays saved',flush=True)
if __name__=='__main__':main(sys.argv[1] if len(sys.argv)>1 else 'results/first')
