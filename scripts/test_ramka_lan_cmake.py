#!/usr/bin/env python3
"""CMake contracts for CONFIG_RAMKA_LAN firmware cuts."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CMAKE = ROOT / "main" / "CMakeLists.txt"
KCONFIG = ROOT / "main" / "Kconfig.projbuild"

CLOUD_SOURCES = (
    '"cert_pin.c"',
    '"ha_integration.c"',
    '"ota_manager.c"',
)


class TestRamkaLanCmake(unittest.TestCase):
    def setUp(self):
        self.text = CMAKE.read_text(encoding="utf-8")

    def test_lan_source_list_is_http_server_only(self):
        self.assertIn("set(SOURCES_LAN", self.text)
        _, _, rest = self.text.partition("set(SOURCES_LAN")
        block, _, _ = rest.partition("set(SOURCES")
        self.assertIn('"http_server.c"', block)
        for src in CLOUD_SOURCES:
            self.assertNotIn(src, block)

    def test_lan_branch_links_http_and_stubs_not_cloud(self):
        marker = "elseif(CONFIG_RAMKA_LAN)"
        self.assertIn(marker, self.text)
        _, _, after = self.text.partition(marker)
        branch, _, _ = after.partition("else()")
        self.assertIn("SOURCES_LAN", branch)
        self.assertIn("ramka_offline_stubs.c", branch)
        self.assertNotIn("SOURCES_NETWORK", branch)
        for src in CLOUD_SOURCES:
            self.assertNotIn(src, branch)

    def test_https_ota_is_skipped_for_lan(self):
        marker = "if(NOT CONFIG_RAMKA_LAN)"
        idx = self.text.find(marker)
        self.assertGreater(idx, 0, "missing nested LAN-negative PRIV_REQUIRES guard")
        window = self.text[idx : idx + 240]
        self.assertIn("esp_https_ota", window)
        self.assertNotIn("esp_http_client", window)

    def test_full_upstream_still_lists_cloud_sources(self):
        _, _, rest = self.text.partition("set(SOURCES_NETWORK")
        network, _, _ = rest.partition("set(SOURCES")
        self.assertIn('"http_server.c"', network)
        for src in CLOUD_SOURCES:
            self.assertIn(src, network)


class TestRamkaLanKconfig(unittest.TestCase):
    def test_lan_depends_on_not_offline(self):
        text = KCONFIG.read_text(encoding="utf-8")
        self.assertRegex(
            text,
            r"config RAMKA_LAN\s+bool .*?\s+depends on !RAMKA_OFFLINE",
        )


if __name__ == "__main__":
    unittest.main()
