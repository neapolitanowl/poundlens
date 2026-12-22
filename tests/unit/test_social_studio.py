"""Offline social account routing and approval/image integrity tests."""
import importlib.util
import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

try:
    import PIL
    import requests
except ImportError:
    PIL = None

@unittest.skipIf(PIL is None, "Install pillow and requests for social studio tests")
class SocialStudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        script = Path(__file__).resolve().parents[2] / "scripts/social-studio.py"
        spec = importlib.util.spec_from_file_location("social_studio", script)
        cls.studio = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.studio)

    def test_verify_destinations(self):
        with patch.dict(os.environ, {"META_PAGE_ID": "61597697770186"}), patch("requests.get") as get:
            get.return_value.ok = True
            get.return_value.json.return_value = {"id": "61597697770186"}
            self.assertEqual(self.studio.verify_account("facebook", "dummy", "v27.0"), "61597697770186")
            get.return_value.json.return_value = {"id": "wrong"}
            with self.assertRaises(ValueError):
                self.studio.verify_account("facebook", "dummy", "v27.0")
            get.return_value.json.return_value = {"data": {"username": "NoctuaNorma"}}
            self.assertEqual(self.studio.verify_account("x", "dummy", "v27.0"), "noctuanorma")
            get.return_value.json.return_value = {"data": {"username": "other"}}
            with self.assertRaises(ValueError):
                self.studio.verify_account("x", "dummy", "v27.0")

    def test_x_artwork_is_independently_approved(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "1234567890abcdef"
            folder.mkdir()
            for name in self.studio.APPROVAL_FILES:
                (folder / name).write_bytes(b"approved content")
            self.studio.save(folder / "post.json", {"record": {"source": "https://www.gov.uk/"}})
            self.studio.approve(SimpleNamespace(queue=Path(temp), id=folder.name))
            self.assertTrue(self.studio.approved(folder))
            (folder / "x-card-1080.jpg").write_bytes(b"modified content")
            self.assertFalse(self.studio.approved(folder))
            (folder / "x-card-1080.jpg").unlink()
            self.assertFalse(self.studio.approved(folder))

    def test_social_image_has_channel_specific_brand(self):
        from PIL import Image
        record = {"person": "Example Minister", "amount": 123456,
                  "amountLabel": "Reported public cost", "category": "Ministerial travel",
                  "what": "Official meeting", "date": "2024-08-01",
                  "kind": "ministerial", "source": "https://www.gov.uk/example", "sourceRow": 15}
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            self.studio.render(record, folder, self.studio.DEFAULT_SITE)
            self.studio.render_x(record, folder, self.studio.DEFAULT_SITE)
            with Image.open(folder / "x-card-1080.jpg") as im:
                self.assertEqual(im.size, (1080, 1080))
                self.assertTrue(all(v < 20 for v in im.getpixel((0, 0))))
            with Image.open(folder / "card-1080.jpg") as im:
                self.assertEqual(im.size, (1080, 1080))
                self.assertGreater(im.getpixel((0, 0))[1], 30)
