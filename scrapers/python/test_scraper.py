import unittest
from pathlib import Path
from scraper import extract
class T(unittest.TestCase):
    def test_extract(self):
        h = (Path(__file__).parent.parent / "fixtures/sample.html").read_text()
        d = extract(h, "https://example.com/")
        self.assertEqual(d["title"], "Villa in Dubai Marina")
        self.assertEqual(d["jsonld"][0]["offers"]["price"], "2500000")
        self.assertEqual(d["og"]["title"], "Villa OG")
        self.assertEqual([l["url"] for l in d["listing_links"]],
            ["https://example.com/property/for-sale/villa-1", "https://example.com/properties/apt-2"])
        self.assertTrue(any("2,500,000" in p for p in d["prices"]))
unittest.main()
