$ErrorActionPreference = 'Stop'
$releaseRoot = $env:FARAD_WINDOWS_BRANDING
if (-not $releaseRoot) { throw 'Release workspace is required' }
$originalArchive = Join-Path $releaseRoot 'Farad-2.2.2-build24-Windows-Portable-UNSIGNED.zip'
$work = Join-Path $releaseRoot 'windows-branding'
New-Item -ItemType Directory -Path $work -Force | Out-Null
Expand-Archive -LiteralPath $originalArchive -DestinationPath $work -Force
$executables = @(Get-ChildItem -LiteralPath $work -Filter farad.exe -Recurse -File)
if ($executables.Count -ne 1) { throw 'Expected the one reviewed Farad executable' }
$executable = $executables[0].FullName
if (-not $executable.StartsWith($work + '\', [System.StringComparison]::OrdinalIgnoreCase)) { throw 'Executable outside release workspace' }
$originalCopy = Join-Path $releaseRoot 'Farad-Windows-before-icon.exe'
if (-not (Test-Path -LiteralPath $originalCopy)) { Copy-Item -LiteralPath $executable -Destination $originalCopy }
$iconFile = Join-Path (Get-Location).Path 'windows/runner/resources/app_icon.ico'
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class FaradOwnIconResources {
 [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)] static extern IntPtr BeginUpdateResourceW(string file, bool discard);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool UpdateResourceW(IntPtr update, IntPtr type, IntPtr name, ushort language, byte[] data, uint size);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool EndUpdateResourceW(IntPtr update, bool discard);
 public static void Apply(string exe, string ico) {
  byte[] pe=File.ReadAllBytes(exe); int header=BitConverter.ToInt32(pe,60); int optional=header+24;
  if(BitConverter.ToUInt16(pe,optional)!=0x20b) throw new Exception("Expected reviewed 64-bit executable");
  if(BitConverter.ToUInt32(pe,optional+112+32)!=0 || BitConverter.ToUInt32(pe,optional+112+36)!=0) throw new Exception("Signed executables must not be modified");
  byte[] icon=File.ReadAllBytes(ico); int count=BitConverter.ToUInt16(icon,4); if(count<1||count>10) throw new Exception("Unexpected icon set");
  byte[] group=new byte[6+count*14]; Buffer.BlockCopy(icon,0,group,0,6);
  IntPtr handle=BeginUpdateResourceW(exe,false); if(handle==IntPtr.Zero)throw new Win32Exception(Marshal.GetLastWin32Error());
  bool complete=false;
  try {
   for(int i=0;i<count;i++){
    int entry=6+i*16,size=BitConverter.ToInt32(icon,entry+8),offset=BitConverter.ToInt32(icon,entry+12);
    byte[] png=new byte[size]; Buffer.BlockCopy(icon,offset,png,0,size);
    ushort id=(ushort)(1000+i); Buffer.BlockCopy(icon,entry,group,6+i*14,12); Buffer.BlockCopy(BitConverter.GetBytes(id),0,group,6+i*14+12,2);
    foreach(ushort language in new ushort[]{0,1033}) if(!UpdateResourceW(handle,new IntPtr(3),new IntPtr(id),language,png,(uint)png.Length))throw new Win32Exception(Marshal.GetLastWin32Error());
   }
   foreach(ushort language in new ushort[]{0,1033}) if(!UpdateResourceW(handle,new IntPtr(14),new IntPtr(101),language,group,(uint)group.Length))throw new Win32Exception(Marshal.GetLastWin32Error());
   complete=true;
  } finally { if(!EndUpdateResourceW(handle,!complete))throw new Win32Exception(Marshal.GetLastWin32Error()); }
 }
}
'@
[FaradOwnIconResources]::Apply($executable, $iconFile)
'Farad icon compiled into the unsigned review executable; application code is checked separately.'
