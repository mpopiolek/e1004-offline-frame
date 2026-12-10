#!/usr/bin/env python3
import argparse
import os
import shutil
import subprocess
import sys

# Add scripts to sys.path to import boards
sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
from boards import BOARD_TARGET, SUPPORTED_BOARDS

BOARDS = list(SUPPORTED_BOARDS.keys())

STEPS = ["webapp", "splash", "firmware"]

PRODUCTS = ("offline", "lan", "upstream")
E1004 = "seeedstudio_reterminal_e1004"


def resolve_product(board, product):
    """Default product: offline on E1004, upstream on every other board."""
    if product:
        return product
    if board == E1004:
        return "offline"
    return "upstream"


def webapp_npm_script(product):
    if product == "offline":
        return "npm run build:offline"
    if product == "lan":
        return "npm run build:lan"
    return "npm run build"


def sdkconfig_defaults_for(board, product):
    parts = ["sdkconfig.defaults", f"boards/sdkconfig.defaults.{board}"]
    if product == "lan":
        parts.append(f"boards/sdkconfig.defaults.{board}.lan")
    return ";".join(parts)


def build_webapp(board=None, product=None):
    """Build the webapp (npm install + npm run build)."""
    print("\n=== Building webapp ===")
    product = resolve_product(board, product)
    if product == "lan" and board != E1004:
        print(f"  ✗ --product lan is only supported for {E1004}")
        sys.exit(1)
    env = os.environ.copy()
    if product == "offline":
        env["VITE_RAMKA_OFFLINE"] = "true"
        env.pop("VITE_RAMKA_LAN", None)
        print("  Product mode: offline (VITE_RAMKA_OFFLINE=true)")
    elif product == "lan":
        env["VITE_RAMKA_LAN"] = "true"
        env.pop("VITE_RAMKA_OFFLINE", None)
        print("  Product mode: lan (VITE_RAMKA_LAN=true)")
    else:
        env.pop("VITE_RAMKA_OFFLINE", None)
        env.pop("VITE_RAMKA_LAN", None)
        print("  Product mode: upstream")
    try:
        # A native dependency's prebuilt binary download can fail transiently in
        # CI and fall into a compile that the runner can't do; one retry
        # fetches it.
        try:
            subprocess.run("npm install", shell=True, check=True, cwd="webapp", env=env)
        except subprocess.CalledProcessError:
            print("  npm install failed, retrying once...", flush=True)
            subprocess.run("npm install", shell=True, check=True, cwd="webapp", env=env)
        subprocess.run(
            webapp_npm_script(product), shell=True, check=True, cwd="webapp", env=env
        )
    except subprocess.CalledProcessError as e:
        print(f"  ✗ Webapp build failed with exit code {e.returncode}")
        sys.exit(e.returncode)
    except FileNotFoundError:
        print(
            "  ✗ 'npm' not found. Please ensure Node.js is installed and in your PATH."
        )
        sys.exit(1)


def generate_splash(board):
    """Generate splash screen EPDGZ for the target board."""
    print(f"\n=== Generating splash screen for {board} ===", flush=True)
    output_dir = os.path.join(os.path.dirname(__file__), "main", "splash_data")
    script = os.path.join(os.path.dirname(__file__), "scripts", "generate_splash.py")
    process_cli_dir = os.path.join(os.path.dirname(__file__), "process-cli")

    # Ensure process-cli dependencies are installed
    node_modules = os.path.join(process_cli_dir, "node_modules")
    if not os.path.isdir(node_modules):
        print("  Installing process-cli dependencies...")
        try:
            subprocess.run("npm ci", shell=True, check=True, cwd=process_cli_dir)
        except subprocess.CalledProcessError as e:
            print(f"  ✗ npm ci failed in process-cli with exit code {e.returncode}")
            sys.exit(e.returncode)

    try:
        subprocess.run(
            [sys.executable, script, "--board", board, "--output-dir", output_dir],
            check=True,
        )
    except subprocess.CalledProcessError as e:
        print(f"  ✗ Splash generation failed with exit code {e.returncode}")
        sys.exit(e.returncode)


def idf_py_command():
    """Return the argv prefix that runs idf.py.

    On Windows, CreateProcess cannot execute the idf.py script directly
    (WinError 193). Prefer the idf.py.exe wrapper that the Windows installers
    put on PATH; otherwise run $IDF_PATH/tools/idf.py through the ESP-IDF
    Python interpreter (IDF_PYTHON_ENV_PATH is set by the activation script).
    """
    if os.name != "nt":
        return ["idf.py"]
    found = shutil.which("idf.py")
    if found and found.lower().endswith(".exe"):
        return [found]
    idf_path = os.environ.get("IDF_PATH")
    script = os.path.join(idf_path, "tools", "idf.py") if idf_path else found
    if not script or not os.path.isfile(script):
        return ["idf.py"]  # let subprocess raise FileNotFoundError
    env_path = os.environ.get("IDF_PYTHON_ENV_PATH")
    python = os.path.join(env_path, "Scripts", "python.exe") if env_path else ""
    if not os.path.isfile(python):
        python = sys.executable
    return [python, script]


def build_firmware(board, extra_args, product=None):
    """Build firmware with idf.py."""
    print(f"\n=== Building firmware for {board} ===")
    product = resolve_product(board, product)
    if product == "lan" and board != E1004:
        print(f"  ✗ --product lan is only supported for {E1004}")
        sys.exit(1)
    sdkconfig_defaults = sdkconfig_defaults_for(board, product)
    if product == "lan":
        overlay = sdkconfig_defaults.split(";")[-1]
        if not os.path.isfile(overlay):
            print(f"  ✗ LAN sdkconfig overlay not found: {overlay}")
            sys.exit(1)
        print(f"  Product mode: lan ({overlay})")

    # Boards differ in target chip (the M5Paper is a plain ESP32, everything
    # else is an ESP32-S3). Pass it explicitly: idf.py resolves the target
    # before it merges the defaults files, so CONFIG_IDF_TARGET in the board's
    # sdkconfig.defaults alone is not enough on a clean tree.
    target = BOARD_TARGET[board]

    idf_base = idf_py_command() + [
        f"-DIDF_TARGET={target}",
        f"-DSDKCONFIG_DEFAULTS={sdkconfig_defaults}",
    ]

    cmake_defines = [a for a in extra_args if a.startswith("-D")]
    post_build_args = [a for a in extra_args if not a.startswith("-D")]

    build_cmd = idf_base + cmake_defines + ["build"]
    print(f"Running: {' '.join(build_cmd)}")

    try:
        subprocess.run(build_cmd, check=True)
    except subprocess.CalledProcessError as e:
        print(f"Build failed with exit code {e.returncode}")
        sys.exit(e.returncode)
    except FileNotFoundError:
        print(
            "Error: 'idf.py' not found. Please ensure ESP-IDF is correctly installed and activated."
        )
        sys.exit(1)

    # Run post-build commands (flash, monitor, etc.)
    if post_build_args:
        post_cmd = idf_base + post_build_args
        print(f"Running: {' '.join(post_cmd)}")
        try:
            subprocess.run(post_cmd, check=True)
        except subprocess.CalledProcessError as e:
            print(f"Post-build command failed with exit code {e.returncode}")
            sys.exit(e.returncode)


def main():
    parser = argparse.ArgumentParser(description="Build firmware for different boards")
    parser.add_argument(
        "--board",
        choices=BOARDS,
        default="seeedstudio_reterminal_e1004",
        help="Board type to build (fork default: reTerminal E1004)",
    )
    parser.add_argument(
        "--product",
        choices=PRODUCTS,
        default=None,
        help="Product profile. Default: offline on reTerminal E1004, upstream on "
        "other boards. lan builds the LAN webapp and appends "
        "boards/sdkconfig.defaults.<board>.lan.",
    )
    parser.add_argument(
        "--fullclean",
        action="store_true",
        help="Remove sdkconfig and run idf.py fullclean before building",
    )
    parser.add_argument(
        "--step",
        choices=STEPS,
        action="append",
        help="Run only specific step(s). Can be specified multiple times. "
        "If omitted, all steps run.",
    )
    # Allow passing extra arguments to idf.py
    args, extra_args = parser.parse_known_args()

    steps = args.step if args.step else STEPS

    if args.fullclean:
        print("Performing full clean...")
        for f in ["sdkconfig", "partitions.csv"]:
            if os.path.exists(f):
                os.remove(f)
                print(f"  ✓ Removed {f}")
        if os.path.isdir("build"):
            shutil.rmtree("build")
            print("  ✓ Removed build/")

    if "webapp" in steps:
        build_webapp(args.board, args.product)

    if "splash" in steps:
        generate_splash(args.board)

    if "firmware" in steps:
        build_firmware(args.board, extra_args, args.product)


if __name__ == "__main__":
    main()
