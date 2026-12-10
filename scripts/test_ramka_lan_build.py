#!/usr/bin/env python3
"""build.py product selection for the E1004 LAN profile."""

import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_build():
    spec = importlib.util.spec_from_file_location("ramka_build", ROOT / "build.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestRamkaLanBuild(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.build = load_build()

    def test_e1004_defaults_to_offline_webapp(self):
        board = "seeedstudio_reterminal_e1004"
        self.assertEqual(self.build.resolve_product(board, None), "offline")
        self.assertEqual(
            self.build.webapp_npm_script("offline"), "npm run build:offline"
        )
        defaults = self.build.sdkconfig_defaults_for(board, "offline")
        self.assertNotIn(".lan", defaults)

    def test_product_lan_selects_lan_webapp_and_sdkconfig_overlay(self):
        board = "seeedstudio_reterminal_e1004"
        self.assertEqual(self.build.resolve_product(board, "lan"), "lan")
        self.assertEqual(self.build.webapp_npm_script("lan"), "npm run build:lan")
        defaults = self.build.sdkconfig_defaults_for(board, "lan")
        self.assertTrue(
            defaults.endswith(
                "boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan"
            )
        )
        overlay = (
            ROOT / "boards" / "sdkconfig.defaults.seeedstudio_reterminal_e1004.lan"
        )
        text = overlay.read_text(encoding="utf-8")
        self.assertIn("CONFIG_RAMKA_OFFLINE=n", text)
        self.assertIn("CONFIG_RAMKA_LAN=y", text)

    def test_other_boards_stay_upstream_unless_asked(self):
        board = "waveshare_photopainter_73"
        self.assertEqual(self.build.resolve_product(board, None), "upstream")
        self.assertEqual(self.build.webapp_npm_script("upstream"), "npm run build")
        self.assertNotIn(".lan", self.build.sdkconfig_defaults_for(board, "upstream"))

    def test_explicit_offline_still_available(self):
        self.assertEqual(
            self.build.resolve_product("waveshare_photopainter_73", "offline"),
            "offline",
        )
