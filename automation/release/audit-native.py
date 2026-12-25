"""Audit actual packages without exposing private byte matches or changing keys."""
from pathlib import Path
import hashlib,json,os,re,struct,subprocess,sys,zipfile

folder=Path(sys.argv[1]).resolve()
manifest=json.loads((folder/'native.json').read_text())
catalog=json.loads((Path(__file__).parent/'products.json').read_text())['products']
p=catalog[manifest['product']]
assert manifest['repository']==p['repository'] and manifest['product']=='farad'
bad_permissions=['READ_CONTACTS','READ_SMS','SEND_SMS','READ_CALL_LOG','QUERY_ALL_PACKAGES','MANAGE_EXTERNAL_STORAGE','ACCESS_BACKGROUND_LOCATION']
patterns=[re.compile(rb'-----BEGIN (?:RSA |EC )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{128,}'),re.compile(rb'FLWSECK(?:_TEST)?[-_][A-Za-z0-9_-]{16,}'),re.compile(rb'gsk_[A-Za-z0-9]{25,}'),re.compile(rb'sbp_[A-Za-z0-9]{20,}')]
results=[]
def capture(args):
    r=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    if r.returncode: raise RuntimeError('Package verification command failed; output withheld')
    return r.stdout
for item in manifest['files']:
    assert Path(item['file']).name==item['file']
    file=folder/item['file']
    assert file.stat().st_size==item['bytes'] and hashlib.sha256(file.read_bytes()).hexdigest()==item['sha256']
    expanded=0; native64=0
    with zipfile.ZipFile(file) as archive:
        for member in archive.infolist():
            expanded+=member.file_size
            assert expanded<1500000000 and member.file_size<300000000
            assert not re.search(r'(^|/)(\.env(?:\.[^/]*)?|[^/]+\.(?:jks|keystore|p12|p8)|[^/]*private[^/]*\.pem)$',member.filename,re.I),'Private file in package'
            if member.is_dir(): continue
            data=archive.read(member)
            assert not any(rx.search(data) for rx in patterns),'Private credential pattern found; value withheld'
            if '/arm64-v8a/' in member.filename and member.filename.endswith('.so'):
                assert data[:6]==b'\x7fELF\x02\x01'
                offset=struct.unpack_from('<Q',data,32)[0]; size,count=struct.unpack_from('<HH',data,54)
                for index in range(count):
                    seg=offset+size*index
                    if struct.unpack_from('<I',data,seg)[0]==1: assert struct.unpack_from('<Q',data,seg+48)[0]>=16384,'Missing 16 KB ELF alignment'
                native64+=1
    row={'file':item['file'],'hashVerified':True,'privateCredentialScan':'passed','arm64Libraries16KBAligned':native64}
    if file.suffix=='.apk':
        sdk=Path(os.environ['ANDROID_HOME'])/'build-tools'; tools=max((x for x in sdk.iterdir() if x.is_dir()),key=lambda x:[int(n) if n.isdigit() else 0 for n in re.split(r'[.\-]',x.name)])
        proof=capture([str(tools/'apksigner'),'verify','--verbose','--print-certs',str(file)])
        assert p['certificateSha256'].lower() in proof.lower() and 'Android Debug' not in proof
        capture([str(tools/'zipalign'),'-c','-P','16','4',str(file)])
        permissions=capture([str(tools/'aapt'),'dump','permissions',str(file)])
        assert not any('android.permission.'+v in permissions for v in bad_permissions)
        badge=capture([str(tools/'aapt'),'dump','badging',str(file)])
        actual=re.search(r"package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'",badge)
        expected=manifest['build']+(2000 if '-arm64.apk' in file.name else 1000 if '-armv7.apk' in file.name else 0)
        assert actual and actual.group(1)==item['packageId'] and int(actual.group(2))==expected and actual.group(3)==manifest['version'],'Package identity/version mismatch'
        row.update(signatureVerified=True,apk16KBPackagingVerified=True,packageId=actual.group(1),versionCode=expected)
    elif file.suffix=='.aab':
        assert 'jar verified.' in capture(['jarsigner','-verify',str(file)])
        row['signatureVerified']=True
    results.append(row)
(folder/'PACKAGE_AUDIT.json').write_text(json.dumps({'packages':results,'allPassed':bool(results),'storeApprovalClaimed':False,'physicalDeviceTested':False},indent=2)+'\n')
print(json.dumps({'verifiedPackageCount':len(results),'privateCredentialValuesPrinted':False,'storeApprovalClaimed':False}))
