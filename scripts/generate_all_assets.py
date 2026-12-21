#!/usr/bin/env python3
"""Batch-generate all missing JoJo Part 4 style locations and characters via AITUNNEL.

Skips existing files, uses 4 worker threads, updates scripts/jojo_assets_config.json.
"""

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
LOCATIONS_PATH = os.path.join(ROOT, "data", "locations.json")
CHARACTERS_PATH = os.path.join(ROOT, "data", "characters.json")

STYLE = (
    "1990s anime cel illustration in the style of JoJo's Bizarre Adventure Part 4 "
    "(Diamond is Unbreakable): bold black ink outlines, angular hatching, dramatic "
    "high-contrast cel shading, vivid teal, gold and lavender palette, stylish "
    "expressive composition. Clean crisp shapes, no photorealism, no 3D render, "
    "no signature, no watermark, no text, no letters."
)

print_lock = threading.Lock()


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


def build_prompt_loc(loc):
    name = loc.get("name", loc["id"])
    zone = loc.get("zone", "city")
    tags = (loc.get("visual_tags") or "").replace("_", " ")
    time_hint = "warm cozy lighting" if zone == "dorm" else "crisp daylight"
    if "rooftop" in loc["id"] or "night" in tags:
        time_hint = "dramatic evening twilight sky"
    return (
        f"Empty anime background of {name} in Kestrel Bay (New Zealand coastal-alpine "
        f"university town): {tags}. {time_hint}. Wide establishing shot, no people, "
        f"no characters. {STYLE}"
    )


def build_prompt_char(ch):
    name = ch.get("name", ch["id"])
    role = ch.get("role", "")
    pers = ch.get("personality", "")
    tags = (ch.get("visual_tags") or "").replace("_", " ")
    outfit = ""
    outfits = ch.get("outfits") or {}
    if isinstance(outfits, dict) and outfits:
        first_k = next(iter(outfits))
        outfit = str(outfits[first_k]).replace("_", " ")
    # Avoid green clothing descriptions colliding with chroma key
    outfit = outfit.replace("green", "teal").replace("emerald", "navy").replace("olive", "khaki")
    tags = tags.replace("green eyes", "hazel eyes").replace("green ", "teal ")
    return (
        f"Full-body anime character sprite of {name} ({role}): {tags}. "
        f"Wearing {outfit}. Personality: {pers}. Stylish expressive JoJo's Bizarre "
        f"Adventure pose, three-quarter view facing camera. Centered and fully inside "
        f"frame. Background is a completely flat, uniform, pure bright green studio "
        f"chroma key (#00FF00) with no shadows, no gradient and no floor. Do NOT use "
        f"green anywhere on the character (skin, clothes or eyes). {STYLE}"
    )


def find_existing_raw(name):
    for ext in (".jpg", ".jpeg", ".webp", ".png"):
        p = os.path.join(RAW_DIR, name + ext)
        if os.path.exists(p) and os.path.getsize(p) > 1000:
            return f"assets/generated/jojo_raw/{name}{ext}"
    return None


def generate_one(api_base, api_key, model, item_id, kind, ratio, prompt):
    existing = find_existing_raw(item_id)
    if existing:
        return (item_id, kind, existing, "SKIP", 0.0, None)

    url = api_base.rstrip("/") + "/images/generations"
    payload = {
        "model": model,
        "prompt": prompt,
        "resolution": "1K",
        "aspect_ratio": ratio,
        "n": 1,
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    t0 = time.time()
    for attempt in range(3):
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
                with urllib.request.urlopen(entry["url"], timeout=60) as iresp:
                    img_bytes = iresp.read()
                    ct = iresp.headers.get("Content-Type", "")
                    if "webp" in ct:
                        ext = ".webp"
                    elif "png" in ct:
                        ext = ".png"
            if not img_bytes:
                raise RuntimeError("Empty image response")
            out_path = os.path.join(RAW_DIR, item_id + ext)
            with open(out_path, "wb") as f:
                f.write(img_bytes)
            dt = time.time() - t0
            return (item_id, kind, f"assets/generated/jojo_raw/{item_id}{ext}", "OK", dt, None)
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="ignore")[:200]
            if e.code == 429 or e.code >= 500:
                time.sleep(2 + attempt * 2)
                continue
            return (item_id, kind, None, f"HTTP {e.code}", time.time() - t0, err_body)
        except Exception as e:
            if attempt < 2:
                time.sleep(2 + attempt * 2)
                continue
            return (item_id, kind, None, "ERR", time.time() - t0, str(e))
    return (item_id, kind, None, "FAIL", time.time() - t0, "max retries")


def main():
    load_env_local()
    api_key = os.environ.get("AITUNNEL_API_KEY", "").strip()
    api_base = os.environ.get("AITUNNEL_BASE_URL", "https://api.aitunnel.ru/v1").strip()
    model = os.environ.get("AITUNNEL_IMAGE_MODEL", "flux.2-dev").strip()
    if not api_key:
        print("ERROR: AITUNNEL_API_KEY missing in .env.local", file=sys.stderr)
        sys.exit(1)

    os.makedirs(RAW_DIR, exist_ok=True)
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        config = json.load(f)
    with open(LOCATIONS_PATH, "r", encoding="utf-8") as f:
        locations = json.load(f)
    with open(CHARACTERS_PATH, "r", encoding="utf-8") as f:
        characters = json.load(f)

    jobs = []
    for loc in locations:
        if not find_existing_raw(loc["id"]):
            jobs.append((loc["id"], "background", "16:9", build_prompt_loc(loc)))
    for ch in characters:
        if not find_existing_raw(ch["id"]):
            jobs.append((ch["id"], "character", "3:4", build_prompt_char(ch)))

    print(f"Model: {model} | Jobs to generate: {len(jobs)}")
    if not jobs:
        print("Nothing missing!")
        return

    ok_count = 0
    fail_count = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [
            ex.submit(generate_one, api_base, api_key, model, item_id, kind, ratio, prompt)
            for item_id, kind, ratio, prompt in jobs
        ]
        for fut in as_completed(futs):
            item_id, kind, rel_path, status, dt, err = fut.result()
            with print_lock:
                if status in ("OK", "SKIP") and rel_path:
                    ok_count += 1
                    bucket = "backgrounds" if kind == "background" else "characters"
                    config.setdefault(bucket, {})[item_id] = rel_path
                    if kind == "character":
                        config.setdefault("spriteMeta", {}).setdefault(
                            item_id, {"scale": 1.0, "x": "50%", "y": "0%", "flip": False}
                        )
                    with open(CONFIG_PATH, "w", encoding="utf-8") as cf:
                        json.dump(config, cf, indent=2, ensure_ascii=False)
                    print(f"[{status:4s}] {kind:10s} {item_id:26s} {dt:5.1f}s ({ok_count}/{len(jobs)})", flush=True)
                else:
                    fail_count += 1
                    print(f"[FAIL] {kind:10s} {item_id:26s} {status} {err}", flush=True)

    print(f"Done. ok={ok_count}, fail={fail_count}")


if __name__ == "__main__":
    main()
