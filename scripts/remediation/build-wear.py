"""Build a dedicated Wear OS APK with the existing phone signing identity."""
from pathlib import Path
import os,subprocess,shutil,zipfile,json,hashlib
sdk=Path(os.environ['ANDROID_HOME']);tools=max((sdk/'build-tools').iterdir(),key=lambda p:p.name);android=sdk/'platforms/android-36/android.jar'
if not android.exists():raise SystemExit('Android 36 SDK is required')
out=Path(os.environ['RUNNER_TEMP'])/'wear-build';out.mkdir()
def run(args):return subprocess.check_output([str(a) for a in args],text=True,stderr=subprocess.STDOUT)
source=Path('platforms/wear');res=out/'res/drawable';res.mkdir(parents=True);shutil.copy2('assets/icon/logo.png',res/'icon.png')
run([tools/'aapt2','compile','--dir',out/'res','-o',out/'resources.zip'])
run([tools/'aapt2','link','-I',android,'--manifest',source/'AndroidManifest.xml','-o',out/'unsigned.apk',out/'resources.zip'])
classes=out/'classes';classes.mkdir();run(['javac','-source','8','-target','8','-bootclasspath',android,'-d',classes,source/'MainActivity.java'])
dex=out/'dex';dex.mkdir();run([tools/'d8','--lib',android,'--min-api','26','--output',dex,*classes.rglob('*.class')])
with zipfile.ZipFile(out/'unsigned.apk','a',zipfile.ZIP_DEFLATED) as z:z.write(dex/'classes.dex','classes.dex')
run([tools/'zipalign','-p','4',out/'unsigned.apk',out/'aligned.apk'])
dest=Path('remediation-output');dest.mkdir(exist_ok=True);apk=dest/'Farad-2.2.3-WearOS-EXPERIMENTAL.apk'
run([tools/'apksigner','sign','--ks',os.environ['FARAD_UPLOAD_STORE_FILE'],'--ks-key-alias',os.environ['FARAD_UPLOAD_KEY_ALIAS'],'--ks-pass','env:FARAD_UPLOAD_STORE_PASSWORD','--key-pass','env:FARAD_UPLOAD_KEY_PASSWORD','--out',apk,out/'aligned.apk'])
proof=run([tools/'apksigner','verify','--verbose','--print-certs',apk]);expected='9aec6ad8e161a6d96d2b95108c326a258a84e9491b4b77181e4daac0562e79ac'
if expected not in proof.lower():raise SystemExit('Wear signer changed')
badge=run([tools/'aapt','dump','badging',apk])
if "name='com.example.farad.wear'" not in badge:raise SystemExit('Wear identity mismatch')
(dest/'wear-receipt.json').write_text(json.dumps({'source':os.environ['GITHUB_SHA'],'packageId':'com.example.farad.wear','signedWithOriginalKey':True,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest(),'physicalDeviceTested':False,'storeReady':False,'functionality':'Local public-place journey notes; no account, booking or navigation'},indent=2))
print('Dedicated Wear OS APK built and original signature verified; physical-device and store review remain.')
