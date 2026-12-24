"""Recheck the existing exact Snap bytes; do not rebuild a valid native package for test fixes."""
from pathlib import Path
import hashlib, json, subprocess, sys

files = {
 'amd64': [
  ('farad-ai_2.2.3_amd64.snap',934161457,'21f7765ec9f0aebfa306b2500a8a89068a82852ed183ffa641b3fa4bccbde857',12890112),
  ('input-amd64.json',934161479,'edee73e74d4c5d0a5d469f82345aee5ad36c8b4e069230a761b6b73bef6ac802',4115)],
 'arm64': [
  ('farad-ai_2.2.3_arm64.snap',934161158,'ff0c9831bc85121b2ee8f83fc070b04bbd1b8dc0ef98001d745fb22da1e6bd86',12185600),
  ('input-arm64.json',934161198,'665ebaee54a79d90bd97726cd973c71c254b8934d052cf0eeaef4f7facc12662',4311)]}
arch=sys.argv[1]
if arch not in files:
    raise SystemExit('Unsupported architecture')
out=Path('snap-output');out.mkdir(exist_ok=True)
for name, asset, expected, size in files[arch]:
    target=out/name
    with target.open('wb') as stream:
        subprocess.run(['gh','api',f'repos/Jerronce/Farad-App/releases/assets/{asset}',
                        '-H','Accept: application/octet-stream'],stdout=stream,check=True)
    if target.stat().st_size != size or hashlib.sha256(target.read_bytes()).hexdigest()!=expected:
        raise SystemExit('Previously built asset integrity mismatch')
    if name.endswith('.json'):
        receipt=json.loads(target.read_text())
        assert receipt['architecture']==arch and receipt['version']=='2.2.3'
print('Exact existing Snap and input receipt verified; no native or Snap rebuild.')
