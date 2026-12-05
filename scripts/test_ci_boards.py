#!/usr/bin/env python3
"""CI board list for this fork (E1004-only)."""

import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "ci_boards.py"


class TestCiBoards(unittest.TestCase):
    def run_list(self, *args: str) -> str:
        out = subprocess.run(
            [sys.executable, str(SCRIPT), "list", *args],
            cwd=ROOT,
            check=True,
            capture_output=True,
            text=True,
        )
        return out.stdout.strip()

    def test_esp32s3_fork_builds_e1004_only(self):
        self.assertEqual(
            self.run_list("--target", "esp32s3"),
            "seeedstudio_reterminal_e1004",
        )

    def test_esp32_fork_builds_nothing(self):
        self.assertEqual(self.run_list("--target", "esp32"), "")

    def test_subset_ignored_when_fork_boards_fixed(self):
        self.assertEqual(
            self.run_list("--target", "esp32s3", "--subset"),
            "seeedstudio_reterminal_e1004",
        )

    def test_list_all(self):
        out = subprocess.run(
            [sys.executable, str(SCRIPT), "list-all"],
            cwd=ROOT,
            check=True,
            capture_output=True,
            text=True,
        )
        self.assertEqual(out.stdout.strip(), "seeedstudio_reterminal_e1004")


if __name__ == "__main__":
    unittest.main()
