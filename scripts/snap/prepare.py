"""Prepare the exact audited amd64 bundle, or build the same source natively on ARM64."""
from pathlib import Path
import hashlib, json, os, platform, shutil, struct, subprocess, sys, tarfile
import yaml

ROOT = Path.cwd()
OUT = ROOT / 'snap-output'
OLD_DEB_SHA = 'a43e41470f3a25918ad47b5a9b542070b8b19999b9ff4342447d65650d0f6d5c'
OLD_SOURCE = '3851817bf4d4774816454c3bae76f38bb8cda27d'
FLUTTER_COMMIT = '3b62efc2a3da49882f43c372e0bc53daef7295a6'
def run(*args, **kw):
    return subprocess.run(args, check=True, **kw)
def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def elf_arch(path):
    value = Path(path).read_bytes()[:20]
    if value[:4] != b'\x7fELF' or value[4:6] != b'\x02\x01':
        raise ValueError('Expected a 64-bit little-endian ELF')
    return {62: 'amd64', 183: 'arm64'}.get(struct.unpack('<H', value[18:20])[0])
def main():
    arch = sys.argv[1]
    if arch not in ('amd64', 'arm64') or platform.machine() != {'amd64':'x86_64', 'arm64':'aarch64'}[arch]:
        raise SystemExit('A matching native Linux runner is required')
    OUT.mkdir(exist_ok=True)
    bundle = ROOT / 'snap/local/bundle'
    if bundle.exists():
        raise SystemExit('Refusing to overwrite an existing prepared bundle')
    if arch == 'amd64':
        deb = Path(os.environ['RUNNER_TEMP']) / 'farad-original-amd64.deb'
        with deb.open('wb') as target:
            run('gh', 'api', 'repos/Jerronce/Farad-App/releases/assets/927543499',
                '-H', 'Accept: application/octet-stream', stdout=target)
        if digest(deb) != OLD_DEB_SHA:
            raise SystemExit('Existing DEB digest mismatch')
        unpacked = Path(os.environ['RUNNER_TEMP']) / 'farad-existing-deb'
        run('dpkg-deb', '-x', str(deb), str(unpacked))
        origin = unpacked / 'opt/farad'
        # Read only: the original DEB and AppImage assets are never replaced.
        reuse = {'reusedOriginalAmd64Binary': True, 'originalDebSha256': OLD_DEB_SHA,
                 'applicationSource': OLD_SOURCE, 'nativeRebuild': False}
    elif os.environ.get('FARAD_REBUILD_ARM64') == 'true':
        # Official release archives only provide x64 for this pinned Flutter version.
        # Bootstrap the exact official framework commit on the native ARM runner.
        sdk = Path(os.environ['RUNNER_TEMP']) / 'farad-flutter-arm64'
        run('git', 'init', str(sdk))
        run('git', '-C', str(sdk), 'remote', 'add', 'origin', 'https://github.com/flutter/flutter.git')
        run('git', '-C', str(sdk), 'fetch', '--depth=1', 'origin',
            'refs/tags/3.38.7:refs/tags/3.38.7')
        run('git', '-C', str(sdk), 'checkout', '--detach', 'refs/tags/3.38.7')
        actual = subprocess.check_output(['git', '-C', str(sdk), 'rev-parse', 'HEAD'], text=True).strip()
        if actual != FLUTTER_COMMIT:
            raise SystemExit('Official Flutter source commit mismatch')
        flutter = str(sdk / 'bin/flutter')
        run(flutter, '--version')
        run(flutter, 'config', '--enable-linux-desktop', '--no-analytics')
        # The previous reviewed pubspec added integration_test without updating
        # its lockfile. Resolve only the missing SDK/test dependencies; refuse
        # to change any existing hosted package version or verified checksum.
        before = yaml.safe_load((ROOT / 'pubspec.lock').read_text())['packages']
        run(flutter, 'pub', 'get')
        after = yaml.safe_load((ROOT / 'pubspec.lock').read_text())['packages']
        for name, old in before.items():
            if old.get('source') == 'hosted':
                for field in ('version', 'source', 'description'):
                    if after.get(name, {}).get(field) != old.get(field):
                        raise SystemExit(f'Existing dependency changed: {name}/{field}')
        additions = sorted(set(after) - set(before))
        allowed = {'flutter_driver','fuchsia_remote_debug_protocol','integration_test',
                   'process','sync_http','webdriver'}
        if set(additions) - allowed:
            raise SystemExit('Unexpected new dependency')
        run(flutter, 'pub', 'get', '--enforce-lockfile')
        run(flutter, 'build', 'linux', '--release', '--target', 'lib/journey/main.dart',
            '--build-name', '2.2.3', '--build-number', '25')
        origin = ROOT / 'build/linux/arm64/release/bundle'
        reuse = {'reusedOriginalAmd64Binary': False, 'applicationSource': os.environ['GITHUB_SHA'],
                 'frameworkCommit': actual, 'nativeRebuild': True,
                 'existingHostedDependenciesPreserved': True,
                 'missingTestDependenciesResolved': additions}
    else:
        # A native ARM64 bundle has now been compiled and independently retained.
        # Reuse it for packaging-only changes instead of downloading an SDK again.
        comparison=json.loads(subprocess.check_output(['gh','api',
            'repos/Jerronce/Farad-App/compare/1a8aca632af9147c850d4b5b5276bb1801f4fe2f...'+os.environ['GITHUB_SHA']],text=True))
        allowed_prefixes=('snap/','scripts/snap/','docs/','.github/')
        if comparison.get('status') not in ('ahead','identical') or len(comparison.get('files',[]))>=300:
            raise SystemExit('Native input ancestry or comparison completeness could not be verified')
        if any(not (f['filename'].startswith(allowed_prefixes) or f['filename']=='.gitignore')
               for f in comparison.get('files', [])):
            raise SystemExit('Native source changed; an explicit new native build is required')
        temp=Path(os.environ['RUNNER_TEMP'])
        specs=[('farad-native-arm64.tar.gz',934161201,'abcb0b162f3e2900533255946fe281af1a154fb67702fe27b6664353deec21a5'),
               ('farad-native-arm64.json',934161198,'665ebaee54a79d90bd97726cd973c71c254b8934d052cf0eeaef4f7facc12662')]
        for name, asset, expected in specs:
            with (temp/name).open('wb') as stream:
                run('gh','api',f'repos/Jerronce/Farad-App/releases/assets/{asset}',
                    '-H','Accept: application/octet-stream',stdout=stream)
            if digest(temp/name)!=expected:
                raise SystemExit('Previously compiled ARM64 input digest mismatch')
        previous=json.loads((temp/'farad-native-arm64.json').read_text())
        origin=temp/'farad-existing-arm64';origin.mkdir()
        with tarfile.open(temp/'farad-native-arm64.tar.gz') as archive:
            for member in archive.getmembers():
                relative=Path(member.name)
                if relative.is_absolute() or '..' in relative.parts or not (member.isdir() or member.isfile()):
                    raise SystemExit('Unsafe native input archive entry')
            archive.extractall(origin,filter='data')
        for row in previous['bundleFiles']:
            if digest(origin/row['path'])!=row['sha256']:
                raise SystemExit('Previously compiled ARM64 file mismatch')
        reuse={'reusedOriginalAmd64Binary':False,'nativeInputReused':True,
               'applicationSource':previous['applicationSource'], 'nativeRebuild':False,
               'frameworkCommit':previous['frameworkCommit'],
               'existingHostedDependenciesPreserved':True,
               'originalNativeInputSha256':specs[0][2]}
    if elf_arch(origin / 'farad') != arch or elf_arch(origin / 'lib/libflutter_linux_gtk.so') != arch:
        raise SystemExit('Native architecture mismatch')
    shutil.copytree(origin, bundle)
    (ROOT / 'snap/launcher/farad-ai').chmod(0o755)
    files = [{'path':str(f.relative_to(bundle)), 'sha256':digest(f), 'bytes':f.stat().st_size}
             for f in sorted(bundle.rglob('*')) if f.is_file()]
    receipt = {'version':'2.2.3', 'architecture':arch, 'packagingSource':os.environ['GITHUB_SHA'],
               **reuse, 'bundleFiles':files, 'officialIconPath':'public/icons/Icon-512.png',
               'officialIconSha256':digest(ROOT / 'public/icons/Icon-512.png'),
               'previousAppImageAndDebModified':False, 'accountMode':'Existing website in external browser',
               'nativeAuthenticationImplemented':False, 'publicRelease':False}
    (OUT / f'input-{arch}.json').write_text(json.dumps(receipt, indent=2))
    print(json.dumps({k:v for k,v in receipt.items() if k != 'bundleFiles'}))
if __name__ == '__main__':
    main()
