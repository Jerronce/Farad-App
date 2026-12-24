"""Prepare the exact audited amd64 bundle, or build the same source natively on ARM64."""
from pathlib import Path
import hashlib, json, os, platform, shutil, struct, subprocess, sys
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
    else:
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
    if elf_arch(origin / 'farad') != arch or elf_arch(origin / 'lib/libflutter_linux_gtk.so') != arch:
        raise SystemExit('Native architecture mismatch')
    shutil.copytree(origin, bundle)
    (ROOT / 'snap/launcher/farad-ai').chmod(0o755)
    files = [{'path':str(f.relative_to(bundle)), 'sha256':digest(f), 'bytes':f.stat().st_size}
             for f in sorted(bundle.rglob('*')) if f.is_file()]
    receipt = {'version':'2.2.3', 'architecture':arch, 'packagingSource':os.environ['GITHUB_SHA'],
               **reuse, 'bundleFiles':files, 'officialIconSha256':digest(ROOT / 'assets/icon/logo.png'),
               'previousAppImageAndDebModified':False, 'accountMode':'Existing website in external browser',
               'nativeAuthenticationImplemented':False, 'publicRelease':False}
    (OUT / f'input-{arch}.json').write_text(json.dumps(receipt, indent=2))
    print(json.dumps({k:v for k,v in receipt.items() if k != 'bundleFiles'}))
if __name__ == '__main__':
    main()
