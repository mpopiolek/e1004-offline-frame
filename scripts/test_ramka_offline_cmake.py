#!/usr/bin/env python3
"""CMake contracts for CONFIG_RAMKA_OFFLINE firmware cuts."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CMAKE = ROOT / "main" / "CMakeLists.txt"


class TestRamkaOfflineCmake(unittest.TestCase):
    def setUp(self):
        self.text = CMAKE.read_text(encoding="utf-8")
        core, sep, lan = self.text.partition("if(NOT CONFIG_RAMKA_OFFLINE)")
        self.assertTrue(sep, "missing LAN-only PRIV_REQUIRES block")
        self.core = core
        self.lan = lan

    def test_esp_http_client_is_lan_only(self):
        self.assertNotIn("esp_http_client", self.core)
        self.assertIn("esp_http_client", self.lan)

    def test_esp_https_ota_is_lan_only(self):
        self.assertNotIn("esp_https_ota", self.core)
        self.assertIn("esp_https_ota", self.lan)

    def test_http_server_c_is_lan_only(self):
        core_sources, _, rest = self.text.partition("set(SOURCES_NETWORK")
        self.assertNotIn('"http_server.c"', core_sources)
        network, _, _ = rest.partition("set(SOURCES")
        self.assertIn('"http_server.c"', network)


LAN_ONLY_EMBED_SYMBOLS = (
    "_binary_index2_js_gz_start",
    "_binary_exif_reader_js_gz_start",
    "_binary_browser_js_gz_start",
    "_binary___vite_browser_external_js_gz_start",
)


class TestWifiProvisioningOfflineEmbeds(unittest.TestCase):
    def test_lan_only_asset_symbols_are_inside_ifndef_offline(self):
        text = (ROOT / "main" / "wifi_provisioning.c").read_text(encoding="utf-8")
        marker = "#if !CONFIG_RAMKA_OFFLINE"
        for sym in LAN_ONLY_EMBED_SYMBOLS:
            pos = text.find(sym)
            self.assertGreater(pos, 0, sym)
            before = text[:pos]
            self.assertGreater(
                before.rfind(marker),
                before.rfind("#endif"),
                f"{sym} must be guarded by {marker}",
            )


class TestRamkaOfflineKconfig(unittest.TestCase):
    def test_offline_defaults_on_in_this_fork(self):
        text = (ROOT / "main" / "Kconfig.projbuild").read_text(encoding="utf-8")
        self.assertRegex(
            text,
            r"config RAMKA_OFFLINE\s+bool .*?\s+default y",
        )


if __name__ == "__main__":
    unittest.main()
