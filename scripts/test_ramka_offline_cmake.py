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


class TestRamkaOfflineKconfig(unittest.TestCase):
    def test_offline_defaults_on_in_this_fork(self):
        text = (ROOT / "main" / "Kconfig.projbuild").read_text(encoding="utf-8")
        self.assertRegex(
            text,
            r"config RAMKA_OFFLINE\s+bool .*?\s+default y",
        )


if __name__ == "__main__":
    unittest.main()
