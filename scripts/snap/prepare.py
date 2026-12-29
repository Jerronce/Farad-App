"""Prepare the newly built, architecture-matching native 2.2.5 planner bundle."""
from pathlib import Path
import hashlib, json, os, platform, shutil, struct, subprocess, sys
ROOT=Path.cwd()
OUT=ROOT/'snap-output'
VERSION='2.2.5'
ICON_SHA='03a7d78e07002c029bca52ca4c51f85672b7a86b448a86aaf994d5070393e082'
def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def elf_arch(path):
    value=Path(path).read_bytes()[:20]
    if value[:4]!=b'\x7fELF' or value[4:6]!=b'\x02\x01':
        raise ValueError('Expected 64-bit little-endian ELF')
    return {62:'amd64',183:'arm64'}.get(struct.unpack('<H',value[18:20])[0])
def main():
    arch=sys.argv[1]
    if arch not in ('amd64','arm64') or platform.machine()!={'amd64':'x86_64','arm64':'aarch64'}[arch]:
        raise SystemExit('Matching native runner required')
    OUT.mkdir(exist_ok=True)
    bundle=ROOT/'snap/local/bundle'
    origin=ROOT/'build/linux'/({'amd64':'x64','arm64':'arm64'}[arch])/'release/bundle'
    if bundle.exists(): raise SystemExit('Refusing to replace prepared bundle')
    if elf_arch(origin/'farad') != arch or elf_arch(origin/'lib/libflutter_linux_gtk.so')!=arch:
        raise SystemExit('Native architecture mismatch')
    icon=ROOT/'public/icons/Icon-512.png'
    if digest(icon)!=ICON_SHA: raise SystemExit('Existing published icon identity mismatch')
    shutil.copytree(origin,bundle)
    (ROOT/'snap/launcher/farad-ai').chmod(0o755)
    files=[{'path':str(f.relative_to(bundle)),'sha256':digest(f),'bytes':f.stat().st_size}
           for f in sorted(bundle.rglob('*')) if f.is_file()]
    receipt={'version':VERSION,'architecture':arch,'packagingSource':os.environ['GITHUB_SHA'],
        'applicationSource':os.environ['GITHUB_SHA'],'nativeRebuild':True,'bundleFiles':files,
        'officialIconPath':'public/icons/Icon-512.png','officialIconSha256':ICON_SHA,
        'nativeAuthenticationImplemented':False,'accountMode':'Official HTTPS website in external browser',
        'publicRelease':False}
    (OUT/f'input-{arch}.json').write_text(json.dumps(receipt,indent=2))
    print(json.dumps({k:v for k,v in receipt.items() if k!='bundleFiles'}))
if __name__=='__main__': main()
