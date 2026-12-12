import hashlib,json
from pathlib import Path
count=0
for seal in ['EVIDENCE_SEAL.json','RUNTIME_SEAL.json']:
    for file,expected in json.loads(Path(seal).read_text()).items():
        assert hashlib.sha256(Path(file).read_bytes()).hexdigest()==expected,file
        count+=1
print(f'All {count} original and runtime scientific seals unchanged')
