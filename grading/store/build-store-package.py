"""Build the Microsoft Edge Add-ons submission zip from grading-extension/.

The Edge store assigns the extension ID after certification, so the store package
omits the development `key` and only allows the production origin wscls.cn.
Run: python grading/store/build-store-package.py
"""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

STORE = Path(__file__).resolve().parent
REPO = STORE.parents[1]
SRC = REPO / "grading-extension"
OUT = STORE / "xq-grading-extension-store.zip"


def main() -> None:
    manifest = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))
    manifest.pop("key", None)
    manifest["homepage_url"] = "https://wscls.cn/grading/"
    manifest["externally_connectable"] = {"matches": ["https://wscls.cn/*"]}
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for rel in ("background.js", "content-7net.js", "icons/icon48.png", "icons/icon128.png"):
            z.write(SRC / rel, rel)
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
    with zipfile.ZipFile(OUT) as z:
        for info in z.infolist():
            print(f"  {info.filename}  {info.file_size}")


if __name__ == "__main__":
    main()
