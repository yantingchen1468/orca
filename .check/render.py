import json,re,sys
from pathlib import Path
h=Path(__file__).resolve().parent
src=Path('src/main/agent-cli-update')
packages=re.findall(r"'(@[^']+)'",(src/'agent-cli-volta-package.ts').read_text())[:2]
a,b=[p.split('/')[1].split('-')[0] for p in packages]
manifest=json.loads(Path('package.json').read_text())
analytics=next(k[:-5] for k,v in (manifest['dependencies']|manifest['devDependencies']).items() if k.endswith('-node') and v=='^5.52.5')
host=re.search(r'https://([a-z]+)\.com/'+b,(src/'agent-cli-update-agents.ts').read_text())[1]
other=re.findall(r'^  (\w+): \[\],', (src/'agent-cli-volta-package.ts').read_text(),re.M)[-1]
model=re.search(r"id: '([a-z]+-5\.4)'",Path('src/shared/source-control/ai/generation/commit-message-agent-specs-primary.ts').read_text())[1]
words=[a,b,packages[0][1:].split('-')[0],packages[1][1:].split('/')[0],analytics,host,other,manifest['name'],model]
for file in h.glob('*.in'):
 s=file.read_text()
 for i,w in enumerate(words):
  for j,c in enumerate([w,w.upper(),w.capitalize()]):
   s=s.replace(f'__P{i}{j}__',c)
 (h/file.stem).write_text(s)
(h/'provider').write_text([a,b][int(sys.argv[1])])
(h/'tools.json').write_text(json.dumps({'private':True,'dependencies':dict(zip(packages,['2.1.358','0.177.3']))}))
