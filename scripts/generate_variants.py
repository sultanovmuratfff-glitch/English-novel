#!/usr/bin/env python3
"""Generate tasteful PG-13 outfit variants (loungewear & beachwear) for core romance cast."""

import base64
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "assets", "generated", "jojo_raw")
CONFIG_PATH = os.path.join(ROOT, "scripts", "jojo_assets_config.json")
CHAR_PATH = os.path.join(ROOT, "data", "characters.json")

STYLE = (
    "1990s anime cel illustration in the style of JoJo's Bizarre Adventure Part 4 "
    "(Diamond is Unbreakable): bold black ink outlines, angular hatching, dramatic "
    "high-contrast cel shading, vivid teal, gold and lavender palette, stylish "
    "expressive composition. Clean crisp shapes, tasteful, non-sexualized, no "
    "photorealism, no 3D render, no signature, no watermark, no text, no letters."
)

CORE_IDS = ["chloe_miller", "hana_sato", "maren_solberg", "tessa_morgan", "kate_callahan"]

VARIANTS = {
    "lounge": {
        "chloe_miller": "oversized cream button-down shirt worn casually over cotton lounge shorts, barefoot, relaxed warm smile",
        "hana_sato": "oversized pastel lavender cardigan over a soft white t-shirt and casual knit shorts, glasses, calm gentle smile",
        "maren_solberg": "relaxed oversized charcoal hoodie and dark athletic shorts, windswept blonde hair, cheerful grin",
        "tessa_morgan": "soft cozy striped long-sleeve sleep shirt and dark lounge pants, relaxed smile holding a mug of tea",
        "kate_callahan": "oversized soft plaid flannel shirt with rolled sleeves and casual denim shorts, slight confident smirk",
    },
    "beach": {
        "chloe_miller": "modest pastel coral bikini with a light unbuttoned linen cover-up shirt, sunny smile, beach style",
        "hana_sato": "stylish navy one-piece swimsuit with a light white sun shirt draped on shoulders, calm smile",
        "maren_solberg": "sporty coral and white athletic bikini with dark surf boardshorts, confident windswept pose",
        "tessa_morgan": "cheerful sky-blue two-piece swimsuit with a tied waist wrap skirt, bright smile",
        "kate_callahan": "sporty rust-orange athletic swimsuit with an open denim jacket, confident relaxed stance",
    },
}

lock = threading.Lock()


def load_env_local():
    path = os.path.join(ROOT, ".env.local")
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


def find_existing(name):
    for ext in (".jpg", ".jpeg", ".webp", ".png"):
        p = os.path.join(RAW_DIR, name + ext)
        if os.path.exists(p) and os.path.getsize(p) > 1000:
            return f"assets/generated/jojo_raw/{name}{ext}"
    return None


def gen_one(api_base, api_key, model, item_id, prompt):
    existing = find_existing(item_id)
    if existing:
        return (item_id, existing, "SKIP", 0.0, None)

    url = api_base.rstrip("/") + "/images/generations"
    payload = {
        "model": model,
        "prompt": prompt,
        "resolution": "1K",
        "aspect_ratio": "3:4",
        "n": 1,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    t0 = time.time()
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            entry = (body.get("data") or [{}])[0]
            img_bytes = None
            ext = ".jpg"
            if entry.get("b64_json"):
                img_bytes = base64.b64decode(entry["b64_json"])
                if img_bytes[:4] == b"RIFF":
                    ext = ".webp"
                elif img_bytes[:8] == b"\x89PNG\r\n\x1a\n":
                    ext = ".png"
            elif entry.get("url"):
                with urllib.request.urlopen(entry["url"], timeout=60) as ir:
                    img_bytes = ir.read()
                    ct = ir.headers.get("Content-Type", "")
                    if "webp" in ct:
                        ext = ".webp"
                    elif "png" in ct:
                        ext = ".png"
            if not img_bytes:
                raise RuntimeError("Empty image response")
            out_path = os.path.join(RAW_DIR, item_id + ext)
            with open(out_path, "wb") as f:
                f.write(img_bytes)
            return (item_id, f"assets/generated/jojo_raw/{item_id}{ext}", "OK", time.time() - t0, None)
        except urllib.error.HTTPError as e:
            err = e.read().decode("utf-8", errors="ignore")[:180]
            if e.code == 429 or e.code >= 500:
                time.sleep(2)
                continue
            return (item_id, None, f"HTTP {e.code}", time.time() - t0, err)
        except Exception as e:
            if attempt == 0:
                time.sleep(2)
                continue
            return (item_id, None, "ERR", time.time() - t0, str(e))
    return (item_id, None, "FAIL", time.time() - t0, "retries exhausted")


def main():
    load_env_local()
    api_key = os.environ.get("AITUNNEL_API_KEY", "").strip()
    api_base = os.environ.get("AITUNNEL_BASE_URL", "https://api.aitunnel.ru/v1").strip()
    model = os.environ.get("AITUNNEL_IMAGE_MODEL", "gemini-3.1-flash-lite-image").strip()
    if not api_key:
        print("ERROR: AITUNNEL_API_KEY missing", file=sys.stderr)
        sys.exit(1)

    with open(CHAR_PATH, "r", encoding="utf-8") as f:
        chars = {c["id"]: c for c in json.load(f)}
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        config = json.load(f)

    jobs = []
    for cid in CORE_IDS:
        ch = chars[cid]
        base_tags = (ch.get("visual_tags") or "").replace("_", " ").replace("green", "hazel")
        for vname, outfit in VARIANTS.items():
            item_id = f"{cid}_{vname}"
            prompt = (
                f"Full-body anime character sprite of {ch['name']}: {base_tags}. "
                f"Wearing {outfit[cid]}. Stylish expressive JoJo's Bizarre Adventure "
                f"pose, three-quarter view facing camera. Centered and fully inside frame. "
                f"Background is a completely flat, uniform, pure bright green studio chroma "
                f"key (#00FF00) with no shadows, no gradient and no floor. Do NOT use green "
                f"anywhere on the character (skin, clothes or eyes). {STYLE}"
            )
            jobs.append((item_id, prompt))

    ok = 0
    fail = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(gen_one, api_base, api_key, model, item_id, prompt) for item_id, prompt in jobs]
        for fut in as_completed(futs):
            item_id, rel, status, dt, err = fut.result()
            with lock:
                if status in ("OK", "SKIP") and rel:
                    ok += 1
                    config.setdefault("characters", {})[item_id] = rel
                    config.setdefault("spriteMeta", {}).setdefault(
                        item_id, {"scale": 1.0, "x": "50%", "y": "0%", "flip": False}
                    )
                    with open(CONFIG_PATH, "w", encoding="utf-8") as cf:
                        json.dump(config, cf, indent=2, ensure_ascii=False)
                    print(f"[{status:4s}] {item_id:28s} {dt:5.1f}s ({ok}/{len(jobs)})", flush=True)
                else:
                    fail += 1
                    print(f"[FAIL] {item_id:28s} {status} {err}", flush=True)
    print(f"Done. ok={ok}, fail={fail}")


if __name__ == "__main__":
    main()
