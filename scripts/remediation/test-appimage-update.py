import importlib.util,hashlib,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('verifier',Path(__file__).with_name('check-appimage-update.py'))
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class MetadataTests(unittest.TestCase):
    def setUp(self):
        self.data=b'synthetic-file-for-format-test'
        self.raw=f'zsync: 0.6.2\nFilename: {mod.ASSET}\nBlocksize: 2048\nLength: {len(self.data)}\nURL: {mod.TARGET}\nSHA-1: {hashlib.sha1(self.data).hexdigest()}\n\n'.encode()+b'fixture'
    def test_exact_metadata(self): self.assertEqual(mod.verify_headers(self.raw,self.data)['URL'],mod.TARGET)
    def test_wrong_bytes(self):
        with self.assertRaises(ValueError): mod.verify_headers(self.raw,self.data+b'x')
    def test_wrong_url(self):
        with self.assertRaises(ValueError): mod.verify_headers(self.raw.replace(mod.TARGET.encode(),b'https://other.invalid/fake'),self.data)
    def test_path_traversal(self):
        with self.assertRaises(ValueError): mod.verify_headers(self.raw.replace(b'Filename: ',b'Filename: ../'),self.data)
    def test_duplicate_url(self):
        with self.assertRaises(ValueError): mod.verify_headers(self.raw.replace(b'SHA-1:',b'URL: https://other.invalid/fake\nSHA-1:'),self.data)
    def test_missing_body(self):
        with self.assertRaises(ValueError): mod.verify_headers(self.raw.split(b'\n\n')[0],self.data)
if __name__=='__main__': unittest.main()
