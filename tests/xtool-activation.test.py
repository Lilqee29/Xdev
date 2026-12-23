"""Linux-side unit test: never installs a real xtool or touches the real home."""
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location("activation",Path(__file__).parent.parent/"src-tauri/src/activate_xtool.py")
activation=importlib.util.module_from_spec(spec)
spec.loader.exec_module(activation)
class ActivationTests(unittest.TestCase):
    def test_digest_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            source=root/"download"
            payload=b"test-verified-payload"
            source.write_bytes(payload)
            digest=hashlib.sha256(payload).hexdigest()
            with patch.object(activation.Path,"home",return_value=root),patch.object(activation.shutil,"which",return_value=None):
                self.assertEqual(activation.activate(source,"0"*64,len(payload)),"UNSAFE")
                dest=root/".local/bin/xtool"
                self.assertFalse(dest.exists())
                self.assertEqual(activation.activate(source,digest,len(payload)),"INSTALLED")
                self.assertEqual(dest.read_bytes(),payload)
                self.assertEqual(dest.stat().st_mode&0o777,0o755)
                self.assertEqual(activation.activate(source,digest,len(payload)),"EXISTS")
                self.assertEqual(dest.read_bytes(),payload)
                self.assertEqual(list(dest.parent.iterdir()),[dest])
    def test_refuses_linked_destination(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/".local").symlink_to(root)
            with patch.object(activation.Path,"home",return_value=root),patch.object(activation.shutil,"which",return_value=None):
                self.assertEqual(activation.activate("not-read","0"*64,1),"UNSAFE")
if __name__=="__main__":unittest.main()
