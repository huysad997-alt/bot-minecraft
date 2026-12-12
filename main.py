"""Python supervisor for the Mineflayer Minecraft worker."""
from __future__ import annotations

import os
import shutil
import signal
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> int:
    node = shutil.which("node")
    if not node:
        print("[FATAL] Không tìm thấy Node.js trong container.", flush=True)
        return 127

    bot_file = ROOT / "bot.js"
    if not bot_file.is_file():
        print(f"[FATAL] Thiếu file: {bot_file}", flush=True)
        return 2

    print("[START] Python supervisor đang khởi chạy Mineflayer worker...", flush=True)
    child = subprocess.Popen([node, str(bot_file)], cwd=str(ROOT), env=os.environ.copy())

    def shutdown(signum, _frame):
        print(f"[STOP] Nhận tín hiệu {signum}; đang dừng bot...", flush=True)
        if child.poll() is None:
            child.terminate()
            try:
                child.wait(timeout=15)
            except subprocess.TimeoutExpired:
                child.kill()
        raise SystemExit(128 + signum)

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)
    return child.wait()


if __name__ == "__main__":
    raise SystemExit(main())
