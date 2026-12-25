"""Correct the pinned firebase_auth 5.7.0 provider lifetime; keep /WX enabled."""
import json
import re
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import url2pathname

configuration = Path('.dart_tool/package_config.json').resolve()
packages = json.loads(configuration.read_text())['packages']
package = next(item for item in packages if item['name'] == 'firebase_auth')
uri = urlparse(package['rootUri'])
root = Path(url2pathname(uri.path)) if uri.scheme == 'file' else (configuration.parent / package['rootUri']).resolve()
if not re.search(r'^version:\s*5\.7\.0\s*$', (root / 'pubspec.yaml').read_text(), re.M):
    raise SystemExit('The reviewed Windows patch only applies to firebase_auth 5.7.0')
file = root / 'windows/firebase_auth_plugin.cpp'
source = file.read_text()
if 'faradProviderLifetime' in source:
    raise SystemExit('This build source has already been patched; refusing a second edit')
for name in ['SignInWithProvider', 'LinkWithProvider', 'ReauthenticateWithProvider']:
    pattern = r'(void FirebaseAuthPlugin::' + name + r'\([\s\S]*?)(?=\nvoid FirebaseAuthPlugin::|\Z)'
    match = re.search(pattern, source)
    if not match:
        raise SystemExit('Expected pinned provider function missing')
    chunk = match.group(1)
    old = '&getProviderFromArguments(sign_in_provider)'
    if chunk.count(old) != 1 or chunk.count('[result]') != 1:
        raise SystemExit('Pinned provider source differs from the reviewed form')
    marker = '  firebase::Future<firebase::auth::AuthResult>'
    if chunk.count(marker) != 1:
        raise SystemExit('Expected provider future missing')
    lifetime = ('  auto faradProviderLifetime = std::make_shared<firebase::auth::FederatedOAuthProvider>(\n'
                '      getProviderFromArguments(sign_in_provider));\n\n')
    corrected = chunk.replace(marker, lifetime + marker, 1).replace(old, 'faradProviderLifetime.get()', 1).replace('[result]', '[result, faradProviderLifetime]', 1)
    source = source[:match.start()] + corrected + source[match.end():]
include = source.index('#include')
source = source[:include] + '#include <memory>\n' + source[include:]
file.write_text(source)
print('Corrected three pinned Windows provider lifetimes; compiler warnings remain enforced.')
