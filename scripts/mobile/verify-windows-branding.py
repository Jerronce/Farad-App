import os
import hashlib
import json
import struct
import zipfile
from pathlib import Path

root=Path(os.environ["FARAD_WINDOWS_BRANDING"])
downloads=root
original=root/'Farad-Windows-before-icon.exe'
files=list((root/'windows-branding').rglob('farad.exe'))
assert len(files)==1
updated=files[0]
def sections(file):
    data=file.read_bytes()
    pe=struct.unpack_from('<I',data,60)[0]
    count=struct.unpack_from('<H',data,pe+6)[0]
    size=struct.unpack_from('<H',data,pe+20)[0]
    optional=pe+24
    assert data[pe:pe+4]==b'PE\0\0' and struct.unpack_from('<H',data,optional)[0]==0x20b
    assert struct.unpack_from('<II',data,optional+144)==(0,0)
    result={}
    for index in range(count):
        offset=optional+size+40*index
        name=data[offset:offset+8].rstrip(b'\0').decode()
        length,address=struct.unpack_from('<II',data,offset+16)
        result[name]=hashlib.sha256(data[address:address+length]).hexdigest()
    return result
before,after=sections(original),sections(updated)
preserved=[name for name in before if name!='.rsrc' and after.get(name)==before[name]]
assert set(preserved)==set(before)-{'.rsrc'}, 'A non-resource program section changed'
assert before['.rsrc']!=after['.rsrc']
old=downloads/'Farad-2.2.2-build24-Windows-Portable-UNSIGNED.zip'
backup=root/'before-branding'
backup.mkdir(exist_ok=True)
if not (backup/old.name).exists():
    (backup/old.name).write_bytes(old.read_bytes())
out=downloads/'Farad-2.2.2-build24-Windows-FARAD-UNSIGNED.zip'
replaced=0
with zipfile.ZipFile(old) as source,zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as destination:
    for item in source.infolist():
        if Path(item.filename).name=='farad.exe':
            destination.writestr(item,updated.read_bytes())
            replaced+=1
        else:
            destination.writestr(item,source.read(item))
assert replaced==1
with zipfile.ZipFile(out) as archive:
    assert archive.testzip() is None
result={'file':out.name,'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'executableCodeSectionsPreserved':preserved,'onlyExecutableIconResourcesChanged':True,'otherRuntimeFilesPreserved':True,'authenticodeSigned':False,'originalPreservedIn':'before-branding/'+old.name}
(root/'WINDOWS_BRANDING_VERIFICATION.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
