"""Verify actual Android packages, without logging private byte matches."""
import hashlib
import json
import os
import re
import subprocess
import struct
import zipfile
from pathlib import Path

folder=Path(os.environ['FARAD_PACKAGE_OUTPUT'])
manifest=json.loads((folder/'ANDROID_PACKAGES.json').read_text())
certificate=json.loads((folder/'ANDROID_CERTIFICATE.json').read_text())
sdk=Path(os.environ['ANDROID_HOME'])/'build-tools'
version=max((p for p in sdk.iterdir() if p.is_dir()),key=lambda p:[int(x) if x.isdigit() else 0 for x in re.split(r'[.\-]',p.name)])
patterns=[re.compile(rb'FLWSECK(?:_TEST)?-[A-Za-z0-9_-]{16,}'),re.compile(rb'gsk_[A-Za-z0-9]{25,}'),re.compile(rb'sbp_[A-Za-z0-9]{20,}'),re.compile(rb'-----BEGIN (?:RSA |EC )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{128,}-----END (?:RSA |EC )?PRIVATE KEY-----')]
forbidden=['android.permission.READ_CONTACTS','android.permission.READ_SMS','android.permission.SEND_SMS','android.permission.READ_CALL_LOG','android.permission.QUERY_ALL_PACKAGES','android.permission.MANAGE_EXTERNAL_STORAGE','android.permission.ACCESS_BACKGROUND_LOCATION']
results=[]
for entry in manifest['files']:
    name=entry['file']
    if Path(name).name!=name or not name.endswith(('.apk','.aab')):
        raise SystemExit('Unexpected package entry')
    file=folder/name
    row={'file':name,'bytes':file.stat().st_size,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
    if row['bytes']!=entry['bytes'] or row['sha256']!=entry['sha256']:
        raise SystemExit('Package hash mismatch')
    total=0
    native64=0
    with zipfile.ZipFile(file) as archive:
        for asset in archive.infolist():
            total+=asset.file_size
            if total>1500000000 or asset.file_size>300000000:
                raise SystemExit('Unexpected expanded package size')
            if re.search(r'(^|/)(\.env(?:\.[^/]*)?|[^/]+\.(?:jks|keystore|p12)|android-signing\.private\.json|release-recovery-private\.pem)$',asset.filename):
                raise SystemExit('Private file found in package; bytes are not printed')
            if not asset.is_dir():
                data=archive.read(asset)
                if any(pattern.search(data) for pattern in patterns):
                    raise SystemExit('Server credential pattern found in package; value is not printed')
                if '/arm64-v8a/' in asset.filename and asset.filename.endswith('.so'):
                    if data[:5]!=b'\x7fELF\x02' or data[5]!=1:
                        raise SystemExit('Unexpected arm64 native library format')
                    offset=struct.unpack_from('<Q',data,32)[0]
                    size,count=struct.unpack_from('<HH',data,54)
                    for index in range(count):
                        segment=offset+size*index
                        if struct.unpack_from('<I',data,segment)[0]==1 and struct.unpack_from('<Q',data,segment+48)[0]<16384:
                            raise SystemExit('arm64 native library lacks 16 KB page alignment')
                    native64+=1
    row['privateCredentialScan']='passed'
    if native64:
        row['arm64Libraries16KBAligned']=native64
    if name.endswith('.apk'):
        proof=subprocess.check_output([str(version/'apksigner'),'verify','--verbose','--print-certs',str(file)],text=True)
        if certificate['sha256'].replace(':','').lower() not in proof.lower() or 'Android Debug' in proof:
            raise SystemExit('Unexpected APK signing certificate')
        row['signatureVerified']=True
        subprocess.check_call([str(version/'zipalign'),'-c','-P','16','4',str(file)],stdout=subprocess.DEVNULL)
        row['apk16KBPackagingVerified']=True
        permissions=subprocess.check_output([str(version/'aapt'),'dump','permissions',str(file)],text=True)
        row['permissions']=re.findall(r"uses-permission: name='([^']+)'",permissions)
        if any(value in row['permissions'] for value in forbidden):
            raise SystemExit('Unexpected sensitive permission')
        badging=subprocess.check_output([str(version/'aapt'),'dump','badging',str(file)],text=True)
        package=re.search(r"package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'",badging)
        # Flutter's pinned split-ABI builder adds 1000 * ABI code to base build 24.
        expected_version='2024' if 'Android-arm64' in name else '1024' if 'Android-armv7' in name else '24'
        if not package or package.group(1)!=('com.example.farad.xr' if 'Quest' in name else 'com.example.farad') or package.group(2)!=expected_version:
            raise SystemExit('Unexpected package identity/version: '+json.dumps({'file':name,'actual':package.groups() if package else badging.splitlines()[:2]}))
        row['packageId']=package.group(1)
        row['versionName']=package.group(3)
        row['androidVersionCode']=package.group(2)
        row['minSdk']=re.search(r"sdkVersion:'([^']+)'",badging).group(1)
        row['targetSdk']=re.search(r"targetSdkVersion:'([^']+)'",badging).group(1)
        if 'Quest' not in name and row['targetSdk']!='36':
            raise SystemExit('Unexpected phone target API')
    else:
        proof=subprocess.check_output(['jarsigner','-verify',str(file)],text=True)
        if 'jar verified.' not in proof:
            raise SystemExit('AAB signature did not verify')
        row['signatureVerified']=True
    results.append(row)
report={'packages':results,'allPassed':bool(results),'storeApprovalClaimed':False,'physicalDeviceTested':False}
(folder/'PACKAGE_SECURITY_VERIFICATION.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'verifiedPackages':len(results),'allPassed':report['allPassed'],'storeApprovalClaimed':False}))
