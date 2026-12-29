"""Package the genuine Flutter local planner, not an unsupported Firebase Linux build."""
from pathlib import Path
import os,subprocess,shutil,json,hashlib,urllib.request
root=Path.cwd();out=root/'remediation-output';out.mkdir(exist_ok=True)
bundle=root/'build/linux/x64/release/bundle'
if not (bundle/'farad').exists():raise SystemExit('Actual native Linux build is missing')
stage=Path(os.environ['RUNNER_TEMP'])/'farad-deb';app=stage/'opt/farad';shutil.copytree(bundle,app)
icon=stage/'usr/share/icons/hicolor/256x256/apps';icon.mkdir(parents=True);shutil.copy2(root/'assets/icon/logo.png',icon/'farad.png')
desktop='[Desktop Entry]\nType=Application\nName=Farad\nComment=Local journey planning; no bookings\nExec=/opt/farad/farad\nIcon=farad\nCategories=Utility;\nTerminal=false\n'
launcher=stage/'usr/share/applications';launcher.mkdir(parents=True);(launcher/'farad.desktop').write_text(desktop)
control=stage/'DEBIAN';control.mkdir();(control/'control').write_text('Package: farad\nVersion: 2.2.5\nSection: utils\nPriority: optional\nArchitecture: amd64\nMaintainer: Prae Autonomous Systems <support@praetechnologies.online>\nDepends: libgtk-3-0 | libgtk-3-0t64, libstdc++6, libsecret-1-0\nDescription: Local public-place journey planner. No transport bookings.\n')
subprocess.check_call(['dpkg-deb','--root-owner-group','--build',str(stage),str(out/'Farad-2.2.5-Ubuntu-amd64.deb')])
appdir=Path(os.environ['RUNNER_TEMP'])/'Farad.AppDir';appdir.mkdir();shutil.copytree(bundle,appdir/'app');shutil.copy2(root/'assets/icon/logo.png',appdir/'farad.png')
(appdir/'farad.desktop').write_text(desktop.replace('/opt/farad/farad','farad'))
(appdir/'AppRun').write_text('#!/bin/sh\nset -eu\nHERE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"\nexec "$HERE/app/farad" "$@"\n');(appdir/'AppRun').chmod(0o755)
url='https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage';digest='e8c1169c4af66c3184d7ee110713d4be04befe671fa358e2c1591ee840553b03'
tool=Path(os.environ['RUNNER_TEMP'])/'appimagetool.AppImage';urllib.request.urlretrieve(url,tool)
if hashlib.sha256(tool.read_bytes()).hexdigest()!=digest:raise SystemExit('Official AppImage tool changed; re-review required')
tool.chmod(0o755);tools=Path(os.environ['RUNNER_TEMP'])/'appimage-tools';tools.mkdir();subprocess.check_call([str(tool),'--appimage-extract'],cwd=tools,stdout=subprocess.DEVNULL)
env={**os.environ,'ARCH':'x86_64'}
image=out/'Farad-2.2.5-x86_64.AppImage'
update_feed='zsync|https://farad.praetechnologies.online/downloads/linux/offline/Farad-x86_64.AppImage.zsync'
subprocess.check_call([str(tools/'squashfs-root/AppRun'),'-u',update_feed,str(appdir),str(image)],env=env)
# Candidate uses a dedicated fixed feed URL (not deployed), while release bytes
# must be served from the exact immutable versioned GitHub asset.
zsync=out/'Farad-2.2.5-x86_64.AppImage.zsync'
target='https://github.com/Jerronce/Farad-App/releases/download/v2.2.5-linux-preview.1/Farad-2.2.5-x86_64.AppImage'
subprocess.check_call(['zsyncmake','-u',target,'-o',zsync.name,image.name],cwd=out)
subprocess.check_call(['python3','scripts/remediation/check-appimage-update.py',str(image),str(zsync)])
files=[{'file':f.name,'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()} for f in out.iterdir() if f.suffix in ['.deb','.AppImage','.zsync']]
(out/'linux-receipt.json').write_text(json.dumps({'source':os.environ['GITHUB_SHA'],'files':files,'scope':'Local public-place planner; existing accounts and online verification use https://farad.praetechnologies.online only; no direct bookings, AI provider, payment or account migration','builtFor':Path('/etc/os-release').read_text().split('PRETTY_NAME=')[1].splitlines()[0].strip('\"')+' x86_64','otherDistributionsTested':False,'storeReady':False},indent=2))
