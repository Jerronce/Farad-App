"""Remove inactive legacy auth callback and location/keychain declarations from the
disposable macOS packaging tree. Keep existing bundle identifier, explicit audio
input/recovery behavior and sandbox settings; no signing entitlement is added.
"""
from pathlib import Path
import plistlib
paths = [("macos/Runner/Info.plist", ["NSLocationUsageDescription","CFBundleURLTypes"]),
         ("macos/Runner/Release.entitlements", ["com.apple.security.personal-information.location","keychain-access-groups"]),
         ("macos/Runner/DebugProfile.entitlements", ["com.apple.security.personal-information.location","keychain-access-groups"])]
for name,keys in paths:
    p=Path(name); obj=plistlib.loads(p.read_bytes())
    for key in keys:obj.pop(key,None)
    p.write_bytes(plistlib.dumps(obj,sort_keys=False))
