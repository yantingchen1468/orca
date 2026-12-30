from pathlib import Path
import re,json,sys
root=Path(sys.argv[1])
root.mkdir(exist_ok=True)
src=Path("src/main/agent-cli-update/agent-cli-volta-package.ts").read_text()
a,b=re.search(r"= '@([a-z]+)-ai/([a-z]+)-code'",src).groups()
c,d=re.search(r"\['@([a-z]+)/([a-z]+)'\]",src).groups()
endpoint=Path(f"src/main/rate-limits/providers/{d}/{d}-backend-usage-client.ts").read_text()
e=re.search(r'https://([a-z]+)\.com/backend-api/wham/usage',endpoint).group(1)
names=[b,d,a,c,e,json.loads(Path("package.json").read_text())["name"]]
for path in Path(".session-check").glob("*.in"):
 s=path.read_text()
 for k,name in enumerate(names):
  for suffix,val in zip(('lower','upper','title'),(name,name.upper(),name.title())):
   s=s.replace(f'@{k}_{suffix}@',val)
 (root/path.stem).write_text(s)
(root/'channels').write_text(b+'\n'+d+'\n')

(root/'labels').write_text('\n'.join(names))
