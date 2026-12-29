"""Run just the production browser regression for the current review round."""
from __future__ import annotations

import argparse
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
from common import ROUND


def load_verify_catalogue():
    path = HERE.parent / "verify-catalogue.py"
    spec = importlib.util.spec_from_file_location("verify_catalogue", path)
    sys.path.insert(0, str(HERE.parent))
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--production", default="http://127.0.0.1:4187/night-web/")
    parser.add_argument("--output", default=str(ROUND / "production-verification.json"))
    args = parser.parse_args()
    module = load_verify_catalogue()
    data = (REPO / "landmarks/src/data/landmarks.ts").read_text(encoding="utf-8")
    catalogue = re.findall(r"^    id: '([a-z0-9-]+)',\n    index:", data, re.M)
    if len(catalogue) != 46 or len(set(catalogue)) != 46:
        raise SystemExit(f"bad catalogue: {len(catalogue)} entries")
    result = module.verify_browser(catalogue, args.production)
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("saved", out)


if __name__ == "__main__":
    main()
