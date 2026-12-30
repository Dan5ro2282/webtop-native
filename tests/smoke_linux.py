"""Launch the real Linux app against the mock API and check the beta view."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from mock_webtop import serve  # noqa: E402


def main() -> int:
    os.environ["WEBTOP_MOCK_DELAY"] = "3"
    server = serve(0)
    frame = serve(0)
    frame.frame_origin = ""
    server.frame_origin = f"http://127.0.0.1:{frame.server_address[1]}"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    frame_thread = threading.Thread(target=frame.serve_forever, daemon=True)
    thread.start()
    frame_thread.start()
    port = server.server_address[1]
    artifacts = Path(os.environ.get("WEBTOP_SMOKE_OUT") or "/tmp/webtop-smoke-linux")
    artifacts.mkdir(parents=True, exist_ok=True)
    result = artifacts / "result.json"
    shot = artifacts / "linux-beta.png"
    if result.exists():
        result.unlink()
    if shot.exists():
        shot.unlink()
    home = tempfile.mkdtemp(prefix="wtn-home-")
    settings_dir = Path(home) / ".local" / "share" / "webtop-native"
    settings_dir.mkdir(parents=True)
    (settings_dir / "settings.json").write_text(json.dumps({"betaGui": True}), encoding="utf-8")
    env = os.environ.copy()
    env.update({
        "WEBTOP_MOCK_DELAY": "3",
        "WEBTOP_NATIVE_TEST": "1",
        "WEBTOP_NATIVE_HOME": f"http://127.0.0.1:{port}/",
        "WEBTOP_NATIVE_API": f"http://127.0.0.1:{port}",
        "WEBTOP_NATIVE_RESULT": str(result),
        "WEBTOP_NATIVE_SHOT": str(shot),
        "HOME": home,
    })
    proc = subprocess.Popen(["xvfb-run", "-a", "/usr/bin/python3", str(ROOT / "linux" / "webtop-native")], env=env)
    deadline = time.time() + 55
    while time.time() < deadline and not (result.exists() and shot.exists()):
        if proc.poll() is not None and not result.exists():
            break
        time.sleep(0.4)
    windows = ""
    try:
        windows = subprocess.check_output(["xwininfo", "-root", "-tree"], env=env, text=True, stderr=subprocess.DEVNULL)
    except Exception:
        windows = ""
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
    server.shutdown()
    frame.shutdown()
    if windows.count("Checking your Browser") > 0:
        print("FAIL linux smoke: unexpected popup window")
        print(windows)
        return 1
    if not result.exists():
        print("FAIL linux smoke: beta data was not written")
        return 1
    if not shot.exists():
        print("FAIL linux smoke: screenshot missing; result was written")
        return 1
    data = json.loads(result.read_text(encoding="utf-8"))
    subjects = [row.get("subject") for row in data.get("todaySchedule") or data.get("schedule") or []]
    if "Math" not in subjects:
        print("FAIL linux smoke: schedule missing", subjects)
        return 1
    if not shot.exists() or shot.stat().st_size < 1000:
        print("FAIL linux smoke: screenshot missing")
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
