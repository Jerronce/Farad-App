"""Fail on unexpected changes to any existing locked hosted package."""
import sys,yaml
from pathlib import Path
before=yaml.safe_load(Path(sys.argv[1]).read_text())['packages']
after=yaml.safe_load(Path(sys.argv[2]).read_text())['packages']
for name,old in before.items():
    if name in after and old.get('source')=='hosted':
        for field in ('version','source','description'):
            if after.get(name,{}).get(field)!=old.get(field):
                raise SystemExit(f'Unexpected dependency change: {name}/{field}')
additions=set(after)-set(before)
allowed={'flutter_driver','fuchsia_remote_debug_protocol','integration_test','process','sync_http','webdriver'}
if additions-allowed: raise SystemExit(f'Unexpected added package: {sorted(additions-allowed)}')
print('Locked hosted package versions/checksums preserved')
