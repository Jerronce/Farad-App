"""Local and CI packaging policy checks; no provider credential is required."""
from pathlib import Path
import sys, yaml

root=Path(__file__).resolve().parents[2]
spec=yaml.safe_load((root/'snap/snapcraft.yaml').read_text())
assert spec['name']=='farad-ai' and spec['version']=='2.2.3'
assert spec['base']=='core24' and spec['confinement']=='strict'
assert set(spec['platforms'])=={'amd64','arm64'}
app=spec['apps']['farad-ai']
assert app['extensions']==['gnome'] and app['plugs']==['network']
assert spec['parts']['farad-bundle']['plugin']=='dump'
assert spec['parts']['farad-bundle']['source']=='snap/local/bundle'
assert spec['license']=='Proprietary'
assert (root/spec['icon']).read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
assert spec['icon']=='public/icons/Icon-512.png'
assert 'no live transport' in spec['description'].lower()
assert 'does not book' in spec['description'].lower()
launcher=(root/'snap/launcher/farad-ai').read_text()
assert 'SNAP_USER_COMMON' in launcher and 'umask 077' in launcher
assert 'exec "$SNAP/app/farad" "$@"' in launcher
for name in ('prepare.py','audit.py','test-ui.py'):
    compile((root/'scripts/snap'/name).read_text(), name, 'exec')
print('Snap metadata, strict permissions, exact version, official icon, launcher and script syntax passed.')
