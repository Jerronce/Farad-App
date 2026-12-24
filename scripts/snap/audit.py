"""Inspect the actual SquashFS metadata and payload; never infer success from a build alone."""
from pathlib import Path
import hashlib, json, os, subprocess, sys
import yaml
from prepare import elf_arch, digest

def main():
    file, arch = Path(sys.argv[1]).resolve(), sys.argv[2]
    if not file.is_file() or arch not in ('amd64', 'arm64'):
        raise SystemExit('An actual snap and architecture are required')
    target = Path(os.environ['RUNNER_TEMP']) / f'farad-snap-audit-{arch}'
    subprocess.run(['unsquashfs', '-d', str(target), str(file)], check=True, stdout=subprocess.DEVNULL)
    meta = yaml.safe_load((target / 'meta/snap.yaml').read_text())
    assert meta['name'] == 'farad-ai' and str(meta['version']) == '2.2.3'
    assert meta['confinement'] == 'strict' and meta['base'] == 'core24'
    assert meta['architectures'] == [arch]
    app = meta['apps']['farad-ai']
    assert app['command'] == 'bin/farad-ai'
    forbidden = {'home','personal-files','system-files','camera','audio-record','network-bind',
                 'browser-support','process-control','hardware-observe','mount-observe','snapd-control'}
    declared = set(app.get('plugs', [])) | set(meta.get('plugs', {}))
    assert not declared & forbidden, f'Unexpected permission: {declared & forbidden}'
    assert elf_arch(target / 'app/farad') == arch
    assert elf_arch(target / 'app/lib/libflutter_linux_gtk.so') == arch
    receipt = json.loads((Path('snap-output') / f'input-{arch}.json').read_text())
    for row in receipt['bundleFiles']:
        assert digest(target / 'app' / row['path']) == row['sha256'], row['path']
    assert digest(target / 'meta/gui/icon.png') == receipt['officialIconSha256']
    desktop = target / 'meta/gui/farad-ai.desktop'
    assert desktop.exists() and 'Name=Farad AI' in desktop.read_text()
    # Snapd expands this documented Snap-specific placeholder at installation.
    # Validate the expanded desktop file, then validate snapd's actual installed
    # launcher in the runtime test. A literal ${SNAP} is not freedesktop syntax.
    desktop_text = desktop.read_text()
    assert 'Icon=${SNAP}/meta/gui/icon.png' in desktop_text
    expanded = target / 'meta/gui/farad-ai-expanded.desktop'
    expanded.write_text(desktop_text.replace('${SNAP}', str(target)))
    subprocess.run(['desktop-file-validate', str(expanded)], check=True)
    patterns = [b'-----BEGIN PRIVATE KEY-----', b'-----BEGIN RSA PRIVATE KEY-----',
                b'FLWSECK_TEST-', b'FLWSECK-', b'GROQ_API_KEY=gsk_', b'SUPABASE_ACCESS_TOKEN=sbp_']
    for f in target.rglob('*'):
        if f.is_file() and not f.is_symlink():
            data = f.read_bytes()
            assert not any(p in data for p in patterns), f'Credential pattern in {f.relative_to(target)}'
    result = {'file':file.name, 'bytes':file.stat().st_size, 'sha256':digest(file),
              'architecture':arch, 'version':'2.2.3', 'strictConfinement':True,
              'payloadMatchesPreparedBundle':True, 'officialIconVerified':True,
              'credentialPatternScanPassed':True, 'declaredInterfaces':sorted(declared),
              'storeUploaded':False, 'storeApproved':False}
    Path(f'snap-output/audit-{arch}.json').write_text(json.dumps(result, indent=2))
    print(json.dumps(result))
if __name__ == '__main__':
    main()
