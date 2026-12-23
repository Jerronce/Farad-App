"""Generate isolated native SwiftUI simulator targets without paid enrollment."""
from pathlib import Path
import os,subprocess,plistlib,shutil,json,hashlib
out=Path('remediation-output');out.mkdir(exist_ok=True)
def project(name,source,sdk,family,deployment,identifier):
    root=Path(os.environ['RUNNER_TEMP'])/('Farad-'+name);root.mkdir()
    shutil.copy2(source,root/'App.swift')
    images=root/'Assets.xcassets/FaradMark.imageset';images.mkdir(parents=True);shutil.copy2('assets/icon/logo.png',images/'mark.png')
    (images/'Contents.json').write_text(json.dumps({'images':[{'filename':'mark.png','idiom':'universal'}],'info':{'author':'xcode','version':1}}))
    info={'CFBundleDevelopmentRegion':'en','CFBundleExecutable':'Farad','CFBundleIdentifier':'$(PRODUCT_BUNDLE_IDENTIFIER)','CFBundleInfoDictionaryVersion':'6.0','CFBundleName':'Farad','CFBundleDisplayName':'Farad','CFBundlePackageType':'APPL','CFBundleShortVersionString':'2.2.3','CFBundleVersion':'25'}
    if name=='watchOS':info.update({'WKApplication':True,'WKWatchOnly':True})
    else:info['UIApplicationSceneManifest']={'UIApplicationSupportsMultipleScenes':True}
    with (root/'Info.plist').open('wb') as f:plistlib.dump(info,f)
    ids=[f'{i:024X}' for i in range(1,24)]
    a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w=ids
    settings=f'PRODUCT_NAME = Farad; PRODUCT_BUNDLE_IDENTIFIER = {identifier}; INFOPLIST_FILE = Info.plist; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "{family}"; {deployment}; CODE_SIGNING_ALLOWED = NO; CODE_SIGNING_REQUIRED = NO; GENERATE_INFOPLIST_FILE = NO; SDKROOT = {sdk};'+(' ARCHS = arm64; ONLY_ACTIVE_ARCH = YES;' if name=='visionOS' else '')
    text=f'''// !$*UTF8*$!
{{archiveVersion=1;classes={{}};objectVersion=56;objects={{
{a}={{isa=PBXProject;attributes={{LastUpgradeCheck=2600;}};buildConfigurationList={b};compatibilityVersion="Xcode 14.0";developmentRegion=en;knownRegions=(en,Base);mainGroup={c};productRefGroup={d};projectDirPath="";projectRoot="";targets=({e});}};
{b}={{isa=XCConfigurationList;buildConfigurations=({f},{g});defaultConfigurationIsVisible=0;defaultConfigurationName=Release;}};
{c}={{isa=PBXGroup;children=({h},{i},{j},{d});sourceTree="<group>";}};
{d}={{isa=PBXGroup;children=({k});name=Products;sourceTree="<group>";}};
{e}={{isa=PBXNativeTarget;buildConfigurationList={l};buildPhases=({m},{n},{o});buildRules=();dependencies=();name=Farad;productName=Farad;productReference={k};productType="com.apple.product-type.application";}};
{f}={{isa=XCBuildConfiguration;buildSettings={{CLANG_ENABLE_MODULES=YES;}};name=Debug;}};
{g}={{isa=XCBuildConfiguration;buildSettings={{CLANG_ENABLE_MODULES=YES;}};name=Release;}};
{h}={{isa=PBXFileReference;lastKnownFileType=sourcecode.swift;path=App.swift;sourceTree="<group>";}};
{i}={{isa=PBXFileReference;lastKnownFileType=folder.assetcatalog;path=Assets.xcassets;sourceTree="<group>";}};
{j}={{isa=PBXFileReference;lastKnownFileType=text.plist.xml;path=Info.plist;sourceTree="<group>";}};
{k}={{isa=PBXFileReference;explicitFileType=wrapper.application;includeInIndex=0;path=Farad.app;sourceTree=BUILT_PRODUCTS_DIR;}};
{l}={{isa=XCConfigurationList;buildConfigurations=({p},{q});defaultConfigurationIsVisible=0;defaultConfigurationName=Release;}};
{m}={{isa=PBXSourcesBuildPhase;buildActionMask=2147483647;files=({r});runOnlyForDeploymentPostprocessing=0;}};
{n}={{isa=PBXFrameworksBuildPhase;buildActionMask=2147483647;files=();runOnlyForDeploymentPostprocessing=0;}};
{o}={{isa=PBXResourcesBuildPhase;buildActionMask=2147483647;files=({s});runOnlyForDeploymentPostprocessing=0;}};
{p}={{isa=XCBuildConfiguration;buildSettings={{{settings} SWIFT_OPTIMIZATION_LEVEL="-Onone";}};name=Debug;}};
{q}={{isa=XCBuildConfiguration;buildSettings={{{settings} SWIFT_OPTIMIZATION_LEVEL="-O";}};name=Release;}};
{r}={{isa=PBXBuildFile;fileRef={h};}};
{s}={{isa=PBXBuildFile;fileRef={i};}};
}};rootObject={a};}}
'''
    proj=root/'Farad.xcodeproj';proj.mkdir();(proj/'project.pbxproj').write_text(text)
    subprocess.check_call(['xcrun','--sdk',sdk,'--show-sdk-path'],stdout=subprocess.DEVNULL)
    build=root/'build'
    subprocess.check_call(['xcodebuild','-project',str(proj),'-target','Farad','-configuration','Release','-sdk',sdk,'CONFIGURATION_BUILD_DIR='+str(build),'CODE_SIGNING_ALLOWED=NO','CODE_SIGNING_REQUIRED=NO','build'])
    app=build/'Farad.app'
    if not (app/'Farad').exists():raise RuntimeError('Actual '+name+' executable missing')
    archive=out/('Farad-2.2.3-'+name+'-SIMULATOR-UNSIGNED.zip')
    subprocess.check_call(['ditto','-c','-k','--sequesterRsrc','--keepParent',str(app),str(archive)])
    return {'platform':name,'source':os.environ['GITHUB_SHA'],'file':archive.name,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'compiled':True,'simulatorOnly':True,'deviceSigned':False,'physicalDeviceTested':False,'storeReady':False,'packageId':identifier}
rows=[]
for args in [('watchOS','platforms/apple/Watch.swift','watchsimulator','4','WATCHOS_DEPLOYMENT_TARGET = 10.0','com.example.farad.watchkitapp'),('visionOS','platforms/apple/Vision.swift','xrsimulator','7','XROS_DEPLOYMENT_TARGET = 2.0','com.example.farad.vision')]:
    rows.append(project(*args))
    (out/'apple-companions.json').write_text(json.dumps(rows,indent=2))
(out/'apple-companions.json').write_text(json.dumps(rows,indent=2))
