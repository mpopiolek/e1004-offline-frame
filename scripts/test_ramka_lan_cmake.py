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

    def test_lan_embed_adds_gallery_chunks_the_offline_core_does_not(self):
        before, marker, after = self.text.partition("set(WEBAPP_EMBED_GALLERY")
        self.assertTrue(marker)
        self.assertNotIn("index2.js.gz", before)
        gallery, _, rest = after.partition("set(WEBAPP_EMBED ${WEBAPP_EMBED_CORE})")
        for name in (
            "index2.js.gz",
            "exif-reader.js.gz",
            "measurement_sample.jpg",
        ):
            self.assertIn(name, gallery)
        self.assertNotIn("index2.js.gz", rest.split("if(CONFIG_RAMKA_LAN)")[0])
        lan_branch, _, upstream = rest.partition("elseif(NOT CONFIG_RAMKA_OFFLINE)")
        self.assertIn("if(CONFIG_RAMKA_LAN)", lan_branch)
        self.assertIn("WEBAPP_EMBED_GALLERY", lan_branch)
        self.assertIn("WEBAPP_EMBED_GALLERY", upstream)

    def test_full_upstream_still_lists_cloud_sources(self):
        _, _, rest = self.text.partition("set(SOURCES_NETWORK")
        network, _, _ = rest.partition("set(SOURCES")
        self.assertIn('"http_server.c"', network)
        for src in CLOUD_SOURCES:
            self.assertIn(src, network)


class TestRamkaLanHttpSurface(unittest.TestCase):
    """Cloud HTTP routes in http_server.c follow ramka_http_surface.h."""

    CLOUD_URIS = (
        '"/api/trust-certificate"',
        '"/api/ota/status"',
        '"/api/ota/check"',
        '"/api/ota/update"',
    )
    LOCAL_URIS = (
        '"/api/rotate"',
        '"/api/config"',
        '"/api/upload"',
        '"/api/albums"',
        '"/api/images"',
        '"/api/display"',
    )
    CLOUD_FIELDS = (
        '"auto_update"',
        '"image_url"',
        '"ha_url"',
        '"openai_api_key"',
        '"google_api_key"',
        '"save_downloaded_images"',
    )

    def setUp(self):
        self.lines = (
            (ROOT / "main" / "http_server.c").read_text(encoding="utf-8").splitlines()
        )

    def _stack_at(self, index):
        stack = []
        for line in self.lines[:index]:
            stripped = line.strip()
            if stripped.startswith("#if"):
                stack.append(stripped)
            elif stripped.startswith("#elif") or stripped.startswith("#else"):
                if stack:
                    stack[-1] = stripped
            elif stripped.startswith("#endif"):
                if stack:
                    stack.pop()
        return stack

    def _lines_with(self, needle):
        return [i for i, line in enumerate(self.lines) if needle in line]

    def test_server_includes_the_surface_header(self):
        self.assertTrue(self._lines_with('#include "ramka_http_surface.h"'))

    def test_cloud_routes_sit_under_the_cloud_guard(self):
        for uri in self.CLOUD_URIS:
            hits = self._lines_with(f"register_uri({uri}")
            self.assertTrue(hits, uri)
            for index in hits:
                stack = self._stack_at(index)
                self.assertTrue(
                    any("RAMKA_HTTP_CLOUD_ROUTES" in guard for guard in stack),
                    f"{uri} guard stack: {stack}",
                )

    def test_local_routes_stay_outside_the_cloud_guard(self):
        for uri in self.LOCAL_URIS:
            hits = self._lines_with(f"register_uri({uri}")
            self.assertTrue(hits, uri)
            for index in hits:
                stack = self._stack_at(index)
                self.assertFalse(
                    any("RAMKA_HTTP_CLOUD_ROUTES" in guard for guard in stack),
                    f"{uri} guard stack: {stack}",
                )

    def test_cloud_config_fields_sit_under_the_cloud_guard(self):
        for field in self.CLOUD_FIELDS:
            hits = self._lines_with(field)
            self.assertTrue(hits, field)
            for index in hits:
                stack = self._stack_at(index)
                self.assertTrue(
                    any("RAMKA_HTTP_CLOUD_ROUTES" in guard for guard in stack),
                    f"{field} guard stack: {stack}",
                )

    def test_ha_notify_from_handlers_is_cloud_only(self):
        hits = self._lines_with("ha_notify_update()")
        self.assertGreaterEqual(len(hits), 1)
        for index in hits:
            stack = self._stack_at(index)
            self.assertTrue(any("RAMKA_HTTP_CLOUD_ROUTES" in guard for guard in stack))

    def test_local_config_still_reports_storage_rotation(self):
        hits = self._lines_with(
            'cJSON_AddStringToObject(root, "rotation_mode", "storage")'
        )
        self.assertEqual(len(hits), 1)
        stack = self._stack_at(hits[0])
        self.assertFalse(any("RAMKA_HTTP_CLOUD_ROUTES" in guard for guard in stack))


class TestRamkaLanKconfig(unittest.TestCase):
    def test_lan_depends_on_not_offline(self):
        text = KCONFIG.read_text(encoding="utf-8")
        self.assertRegex(
            text,
            r"config RAMKA_LAN\s+bool .*?\s+depends on !RAMKA_OFFLINE",
        )


if __name__ == "__main__":
    unittest.main()
