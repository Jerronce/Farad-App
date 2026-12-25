"""Audit actual new phone packages; never print matched private bytes."""
from pathlib import Path
import hashlib,json,os,re,struct,subprocess,zipfile,base64
root=Path('remediation-output');sdk=Path(os.environ['ANDROID_HOME'])/'build-tools'
tools=max((p for p in sdk.iterdir() if p.is_dir()),key=lambda p:[int(v) if v.isdigit() else 0 for v in re.split(r'[.\-]',p.name)])
expected='9aec6ad8e161a6d96d2b95108c326a258a84e9491b4b77181e4daac0562e79ac'
patterns=[rb'FLWSECK(?:_TEST)?-[A-Za-z0-9_-]{16,}',rb'gsk_[A-Za-z0-9]{25,}',rb'sbp_[A-Za-z0-9]{20,}',rb'-----BEGIN (?:RSA |EC )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{128,}']
forbidden=['READ_CONTACTS','READ_SMS','SEND_SMS','READ_CALL_LOG','QUERY_ALL_PACKAGES','MANAGE_EXTERNAL_STORAGE','ACCESS_BACKGROUND_LOCATION']
results=[]
for file in sorted(root.iterdir()):
 if file.suffix not in ['.apk','.aab'] or 'WearOS' in file.name:continue
 row={'file':file.name,'bytes':file.stat().st_size,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()};native=0;total=0
 with zipfile.ZipFile(file) as z:
  names=[a.filename for a in z.infolist()]
  if len(names)!=len(set(names)):raise SystemExit('Duplicate package entry')
  for a in z.infolist():
   total+=a.file_size
   if total>1500000000 or a.file_size>300000000:raise SystemExit('Expanded package exceeds review bounds')
   if re.search(r'(^|/)(\.env(?:\.[^/]*)?|[^/]+\.(?:jks|keystore|p12)|android-signing\.private\.json)$',a.filename):raise SystemExit('Private package file found; value withheld')
   if a.is_dir():continue
   data=z.read(a)
   if any(re.search(p,data) for p in patterns):raise SystemExit('Server credential pattern found; value withheld')
   if '/arm64-v8a/' in a.filename and a.filename.endswith('.so'):
    if data[:6]!=b'\x7fELF\x02\x01':raise SystemExit('Invalid arm64 ELF')
    offset=struct.unpack_from('<Q',data,32)[0];size,count=struct.unpack_from('<HH',data,54)
    for i in range(count):
     p=offset+size*i
     if struct.unpack_from('<I',data,p)[0]==1 and struct.unpack_from('<Q',data,p+48)[0]<16384:raise SystemExit('arm64 library is not 16 KB aligned')
    native+=1
  if file.suffix=='.aab':
   manifest=z.read('META-INF/MANIFEST.MF').decode().replace('\r\n','\n').replace('\n ','')
   signed=set(re.findall(r'^Name: (.+)$',manifest,re.M))
   if any(n not in signed for n in names if not n.endswith('/') and not n.startswith('META-INF/')):raise SystemExit('Unsigned AAB payload entry')
 if file.suffix=='.apk':
  proof=subprocess.check_output([str(tools/'apksigner'),'verify','--verbose','--print-certs',str(file)],text=True)
  if expected not in proof.lower() or 'Android Debug' in proof:raise SystemExit('Original APK signer mismatch')
  subprocess.check_call([str(tools/'zipalign'),'-c','-P','16','4',str(file)],stdout=subprocess.DEVNULL)
  badging=subprocess.check_output([str(tools/'aapt'),'dump','badging',str(file)],text=True)
  package=re.search(r"package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'",badging)
  version='2025' if 'arm64' in file.name else '1025'
  if not package or package.groups()!=('com.example.farad',version,'2.2.3'):raise SystemExit('Phone identity or update version mismatch')
  permissions=subprocess.check_output([str(tools/'aapt'),'dump','permissions',str(file)],text=True)
  if any('android.permission.'+p in permissions for p in forbidden):raise SystemExit('Unexpected sensitive permission')
  row.update({'packageId':package.group(1),'versionCode':package.group(2),'targetSdk':re.search(r"targetSdkVersion:'([^']+)'",badging).group(1)})
 else:
  proof=subprocess.check_output(['jarsigner','-verify',str(file)],text=True)
  if 'jar verified.' not in proof:raise SystemExit('AAB signature verification failed')
  pem=subprocess.check_output(['keytool','-printcert','-jarfile',str(file),'-rfc'],text=True)
  cert=re.search(r'-----BEGIN CERTIFICATE-----\s*([A-Za-z0-9+/=\s]+?)-----END CERTIFICATE-----',pem)
  if not cert or hashlib.sha256(base64.b64decode(cert.group(1))).hexdigest()!=expected:raise SystemExit('Original AAB signer mismatch')
 row.update({'privateCredentialScan':'passed','originalSignatureVerified':True,'arm64Libraries16KBAligned':native});results.append(row)
if len(results)!=3:raise SystemExit('Expected exactly two phone APKs and one AAB')
(root/'android-package-audit.json').write_text(json.dumps({'source':os.environ['GITHUB_SHA'],'files':results,'allPassed':True,'storeApproved':False,'physicalDeviceTested':False},indent=2))
print('Three actual phone packages passed identity, signature, permission, credential and 16 KB alignment audits.')
