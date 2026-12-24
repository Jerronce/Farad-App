"""Recheck the existing exact Snap bytes; do not rebuild a valid native package for test fixes."""
from pathlib import Path
import hashlib, json, subprocess, sys

files = {
 'amd64': [
  ('farad-ai_2.2.3_amd64.snap',934255238,'c89a113cee8a48c1d82c0c734aff5004f2e46f65303eef5124b6e44162ed1ae7',13004800),
  ('input-amd64.json',934255239,'9b776f1c2f26423e664fa5c78af42598262b8e1949690e524299d2dce107028d',4166)],
 'arm64': [
  ('farad-ai_2.2.3_arm64.snap',934258815,'c64599e4326ac8375db7da6199f81c096ec1c6483a0f0e27f14af6c895ebd43e',12304384),
  ('input-arm64.json',934258901,'119478069208b999fee68c30ff47aa10ff75462de3c80f2d85cb6dc8a44542de',4316)]}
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
