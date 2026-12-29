"""Verify the exact AppImage's embedded transport and zsync metadata.
No network calls or update execution. SHA-1 is format integrity only;
SHA256 release evidence and publisher verification remain independent gates.
"""
from pathlib import Path
import hashlib, subprocess, sys, json
FEED='zsync|https://farad.praetechnologies.online/downloads/linux/offline/Farad-x86_64.AppImage.zsync'
ASSET='Farad-2.2.5-x86_64.AppImage'
TARGET='https://github.com/Jerronce/Farad-App/releases/download/v2.2.5-linux-preview.1/'+ASSET
def verify_headers(raw, image_bytes):
    header, separator, blocks = raw.partition(b'\n\n')
    if not separator or not blocks or len(header)>8192: raise ValueError('Invalid zsync format')
    fields={}
    for line in header.decode('ascii').splitlines():
        key, sep, value = line.partition(': ')
        if not sep or key in fields: raise ValueError('Invalid/ambiguous zsync header')
        fields[key]=value
    expected={'Filename':ASSET,'Length':str(len(image_bytes)),'URL':TARGET,'SHA-1':hashlib.sha1(image_bytes).hexdigest()}
    if any(fields.get(k)!=val for k,val in expected.items()): raise ValueError('Unexpected update asset metadata')
    if not fields.get('zsync') or not fields.get('Blocksize'): raise ValueError('Missing zsync algorithm metadata')
    return expected
def main():
    image,metadata=map(Path,sys.argv[1:])
    if image.name!=ASSET or metadata.name!=ASSET+'.zsync': raise ValueError('Unexpected file identity')
    observed=subprocess.check_output([str(image.resolve()),'--appimage-updateinformation'],text=True).strip()
    if observed!=FEED: raise ValueError('Unexpected embedded update feed')
    data=image.read_bytes();headers=verify_headers(metadata.read_bytes(),data)
    print(json.dumps({'embeddedUpdateInfo':observed,'zsyncMetadataVerified':True,'immutableTarget':headers['URL'],'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'feedPublished':False,'trustedPublisherSigned':False,'remoteUpdaterVerified':False}))
if __name__=='__main__': main()
