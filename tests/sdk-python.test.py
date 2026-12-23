import importlib.util
import unittest
from pathlib import Path
spec = importlib.util.spec_from_file_location('prae_sdk', Path(__file__).parents[1] / 'sdk/python/prae_sdk.py')
sdk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sdk)

class SdkSafety(unittest.TestCase):
    def test_redirects_never_forward_customer_credentials(self):
        handler = sdk._NoRedirect()
        self.assertIsNone(handler.redirect_request(None, None, 302, 'redirect', {}, 'https://other.invalid'))

    def test_constructor_rejects_userinfo_and_insecure_remote_hosts(self):
        for address in ('https://user:password@example.invalid', 'http://example.invalid'):
            with self.assertRaises((ValueError, TypeError)):
                sdk.PraeClient(base_url=address)

if __name__ == '__main__':
    unittest.main()
