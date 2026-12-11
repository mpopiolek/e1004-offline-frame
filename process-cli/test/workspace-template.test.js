/**
 * User-facing offline SD workspace: ASCII batch files, Polish instructions,
 * and the README shortcut section. No HTTP.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { describe, expect, test } from "@jest/globals";

const processCliDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const templateDir = path.join(processCliDir, "templates", "frame-sd-workspace");

function readTemplate(rel) {
  return fs.readFileSync(path.join(templateDir, rel));
}

function assertAsciiCrlf(rel) {
  const text = readTemplate(rel).toString("latin1");
  expect(text.length).toBeGreaterThan(0);
  expect(text.replace(/\r\n/g, "")).not.toContain("\n");
  expect(text).toContain("\r\n");
  expect([...text].some((ch) => ch.charCodeAt(0) > 127)).toBe(false);
}

describe("frame-sd-workspace template", () => {
  test("ships the shortcut, setup script, and album folders", () => {
    for (const rel of [
      "JAK-UZYC.txt",
      "Konwertuj-na-ramke.bat",
      "Ustaw-sciezke-cli.bat",
      "inbox/README.txt",
      "inbox/Default/.gitkeep",
      "images/.gitkeep",
    ]) {
      expect(fs.existsSync(path.join(templateDir, rel))).toBe(true);
    }
  });

  test("batch files stay ASCII CRLF and do not upload or watch", () => {
    assertAsciiCrlf("Konwertuj-na-ramke.bat");
    assertAsciiCrlf("Ustaw-sciezke-cli.bat");

    const convert = readTemplate("Konwertuj-na-ramke.bat").toString("ascii");
    expect(convert).toContain('cd /d "%~dp0"');
    expect(convert).toContain("cli-path.txt");
    expect(convert).toContain('set "ROOT=%~dp0."');
    expect(convert).toContain('sync "!ROOT!"');
    expect(convert).toContain("EnableDelayedExpansion");
    expect(convert).toContain('"!CLI_PATH!"');
    expect(convert).not.toContain('%CLI_PATH:"=%');
    expect(convert).toContain("--orientation portrait");
    expect(convert).toContain("pause");
    expect(convert).toContain("inbox\\_failed");
    expect(convert).toContain("Gotowe. Skopiuj folder images na karte SD.");
    expect(convert).not.toContain("--upload");
    expect(convert).not.toContain("--serve");
    expect(convert).not.toContain("--host");
    expect(convert.toLowerCase()).not.toContain("chokidar");
    expect(convert.toLowerCase()).not.toContain("watch");

    const setup = readTemplate("Ustaw-sciezke-cli.bat").toString("ascii");
    expect(setup).toContain('cd /d "%~dp0"');
    expect(setup).toContain("cli-path.txt");
    expect(setup).toContain("cli.js");
    expect(setup).toContain("photoframe-process.cmd");
    expect(setup).toContain("EnableDelayedExpansion");
    expect(setup).toContain('"!INPUT!"');
    expect(setup).not.toContain('%INPUT:"=%');
    expect(setup).toContain("pause");
  });

  test("JAK-UZYC.txt walks inbox, Default, images, and the shortcut", () => {
    const text = readTemplate("JAK-UZYC.txt").toString("utf8");
    expect(text).toContain("inbox");
    expect(text).toContain("Default");
    expect(text).toContain("images");
    expect(text).toContain("Konwertuj-na-ramke.bat");
    expect(text).toContain("Ustaw-sciezke-cli.bat");
    expect(text).toContain("storage\\images");
    expect(text.toLowerCase()).not.toContain("chokidar");
  });
});

describe("process-cli README offline SD section", () => {
  test("documents the shortcut workflow and leaves watch for later", () => {
    const readme = fs.readFileSync(
      path.join(processCliDir, "README.md"),
      "utf8",
    );
    expect(readme).toContain("### Offline SD (sync + skrót)");
    expect(readme).toContain(
      "photoframe-process sync ./Ramka-zdjecia -d 1200x1600 --auto-orient",
    );
    expect(readme).toContain("A background watch mode may be added later.");
    expect(readme).toContain("templates/frame-sd-workspace/JAK-UZYC.txt");
  });
});

describe("package files list", () => {
  test("publishes the workspace template and not chokidar", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(processCliDir, "package.json"), "utf8"),
    );
    expect(pkg.files).toContain("templates");
    expect(pkg.dependencies.chokidar).toBeUndefined();
  });
});
