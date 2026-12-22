"""Compile the existing Farad logo into unsigned Apple review archives."""
import hashlib
import json
import os
import plistlib
import subprocess
import zipfile
from pathlib import Path

root=Path(os.environ['FARAD_APPLE_BRANDING'])
source=Path.cwd()
logo=source/'public/icons/Icon-512.png'
swift=root/'compile-icons.swift'
swift.write_text('''import CoreGraphics
import ImageIO
import Foundation
guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, nil), let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { fatalError("The approved logo could not be read") }
let list = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))) as! [[String: Any]]
for item in list {
 let size = item["size"] as! Int
 guard let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: size * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { fatalError("Icon bitmap could not be created") }
 let rect = CGRect(x: 0, y: 0, width: size, height: size)
 context.setFillColor(CGColor(gray: 1, alpha: 1)); context.fill(rect)
 context.interpolationQuality = .high; context.draw(image, in: rect)
 guard let result = context.makeImage(), let destination = CGImageDestinationCreateWithURL(URL(fileURLWithPath: item["file"] as! String) as CFURL, "public.png" as CFString, 1, nil) else { fatalError("Icon output could not be created") }
 CGImageDestinationAddImage(destination, result, nil)
 guard CGImageDestinationFinalize(destination) else { fatalError("Icon could not be saved") }
}
''')
report_file=root/'APPLE_BRANDING_VERIFICATION.json'
reports=json.loads(report_file.read_text()) if report_file.exists() else []
for platform,label in [('ios','iPhone-iPad'),('macos','macOS')]:
    if os.environ.get('FARAD_APPLE_PLATFORM') and os.environ['FARAD_APPLE_PLATFORM']!=platform:
        continue
    original=root/f'Farad-2.2.2-build24-{label}-UNSIGNED.zip'
    if not original.exists():
        continue
    destination=root/platform
    destination.mkdir(exist_ok=True)
    subprocess.run(['ditto','-x','-k',str(original),str(destination)],check=True)
    apps=list(destination.glob('*.app'))
    if len(apps)!=1:
        raise SystemExit('Expected one unsigned Apple app')
    app=apps[0]
    resources=app if platform=='ios' else app/'Contents/Resources'
    info=app/'Info.plist' if platform=='ios' else app/'Contents/Info.plist'
    signature=app/'_CodeSignature/CodeResources' if platform=='ios' else app/'Contents/_CodeSignature/CodeResources'
    if signature.exists():
        raise SystemExit('A signed resource envelope must not be modified; rebuild with authorized signing instead')
    before={str(file.relative_to(app)):hashlib.sha256(file.read_bytes()).hexdigest() for file in app.rglob('*') if file.is_file()}
    catalog=source/platform/'Runner/Assets.xcassets'
    iconset=catalog/'AppIcon.appiconset'
    entries=json.loads((iconset/'Contents.json').read_text())['images']
    icons=[]
    for item in entries:
        if item.get('filename') and item.get('size'):
            size=round(float(item['size'].split('x')[0])*float(item.get('scale','1x').replace('x','')))
            icons.append({'size':size,'file':str(iconset/item['filename'])})
    listing=root/(platform+'-icons.json')
    listing.write_text(json.dumps(icons))
    subprocess.run(['swift',str(swift),str(logo),str(listing)],check=True)
    partial=root/(platform+'-icon-info.plist')
    command=['xcrun','actool',str(catalog),'--compile',str(resources),'--app-icon','AppIcon','--platform','iphoneos' if platform=='ios' else 'macosx','--minimum-deployment-target','13.0' if platform=='ios' else '11.0','--output-partial-info-plist',str(partial),'--target-device','iphone' if platform=='ios' else 'mac']
    if platform=='ios':
        command+=['--target-device','ipad']
    subprocess.run(command,check=True)
    data=plistlib.loads(info.read_bytes())
    data.update(plistlib.loads(partial.read_bytes()))
    info.write_bytes(plistlib.dumps(data,fmt=plistlib.FMT_BINARY))
    changed=[]
    for file in app.rglob('*'):
        if file.is_file():
            relative=str(file.relative_to(app))
            digest=hashlib.sha256(file.read_bytes()).hexdigest()
            if before.get(relative)!=digest:
                if not (file==info or file.name=='Assets.car' or file.name.startswith('AppIcon')):
                    raise SystemExit('Unexpected non-icon app modification: '+relative)
                changed.append(relative)
    if not changed:
        raise SystemExit('No icon resource changed')
    output=root/f'Farad-2.2.2-build24-{label}-BRANDED-UNSIGNED.zip'
    subprocess.run(['ditto','-c','-k','--sequesterRsrc','--keepParent',str(app),str(output)],check=True)
    patch=root/f'Farad-{label}-branding-resources.zip'
    with zipfile.ZipFile(patch,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as bundle:
        for name in changed:
            bundle.write(app/name,arcname=app.name+'/'+name)
    reports=[item for item in reports if item['platform']!=platform]
    reports.append({'platform':platform,'file':output.name,'bytes':output.stat().st_size,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'changedResources':changed,'patch':patch.name,'patchSha256':hashlib.sha256(patch.read_bytes()).hexdigest(),'nonIconFilesPreserved':True,'signed':False})
report_file.write_text(json.dumps(reports,indent=2))
with zipfile.ZipFile(root/'FARAD_APPLE_SOURCE_ICONS.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as bundle:
    for platform in ['ios','macos']:
        for file in (source/platform/'Runner/Assets.xcassets/AppIcon.appiconset').glob('*.png'):
            bundle.write(file,arcname=str(file.relative_to(source)))
print(json.dumps(reports))
