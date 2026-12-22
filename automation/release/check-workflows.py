"""Small deterministic safety checks; actionlint performs full validation in CI."""
from pathlib import Path
import re

files=list(Path('.github/workflows').glob('prae-*.yml'))
assert files, 'No release workflows found'
for file in files:
    text=file.read_text()
    assert '\t' not in text, file
    assert 'pull_request_target:' not in text, file
    assert 'secrets: inherit' not in text, file
    assert not re.search(r'uses:\s*[\w.-]+/[\w.-]+@(?:main|master|v\d)\s*$',text,re.M), file
    assert 'permissions:' in text, file
    assert 'self-hosted' not in text, file
    assert 'timeout-minutes:' in text or 'uses: Jerronce/Farad-App/.github/workflows/' in text, file
print(f'Workflow guard checks passed for {len(files)} files; no production operation executed.')
