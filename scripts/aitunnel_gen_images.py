#!/usr/bin/env python3
"""Generate JoJo Part 4 style Day 1 art through AITUNNEL.

Reads AITUNNEL_API_KEY (and optional AITUNNEL_BASE_URL / AITUNNEL_IMAGE_MODEL)
from the environment or from .env.local in the project root.

Usage:
  python3 scripts/aitunnel_gen_images.py --only dorm_entrance
  python3 scripts/aitunnel_gen_images.py               # all missing assets
  python3 scripts/aitunnel_gen_images.py --list
"""

import argparse
import base64
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "generated", "jojo_raw")

STYLE = (
    "1990s anime cel illustration in the style of JoJo's Bizarre Adventure Part 4 "
    "(Diamond is Unbreakable): bold black ink outlines, angular hatching, dramatic "
    "high-contrast cel shading, vivid teal, gold and lavender palette, stylish "
    "expressive composition. Clean crisp shapes, no photorealism, no 3D render, "
    "no signature, no watermark, no text, no letters."
)

BACKGROUNDS = [
    (
        "train_station_airport",
        "16:9",
        "Empty windswept coastal train station arrival platform in Kestrel Bay, a small "
        "modern terminal with a wooden bench and a luggage trolley, huge snowy alpine "
        "peaks rising on the left and a sparkling turquoise ocean bay on the right, "
        "salty morning breeze, lavender-gold sunrise sky with graphic clouds. Wide "
        "establishing shot, no people, no characters. " + STYLE,
    ),
    (
        "dorm_entrance",
        "16:9",
        "Empty university dormitory entrance lobby in Kestrel Bay: warm wooden reception "
        "desk with a brass key rack and a corkboard, potted plants, big glass doors "
        "letting in fresh morning sunlight, hint of snowy mountains outside. Inviting "
        "everyday slice-of-life background, no people, no characters. " + STYLE,
    ),
    (
        "supervisor_office",
        "16:9",
        "Empty applied mathematics professor's office: heavy oak desk, crowded "
        "bookshelves, chalkboard covered with equations, phase portraits and a few "
        "crossed-out lemmas, dramatic diagonal light stripes through venetian blinds, "
        "big window overlooking snowy peaks and a bay. No people, no characters. " + STYLE,
    ),
    (
        "dorm_kitchen",
        "16:9",
        "Empty cozy shared dormitory kitchen in the evening: warm string lights, a "
        "steaming kettle, bowls of late-night ramen and mugs on a wooden table, "
        "fridge with magnets, purple-and-gold sunset sky glowing through the window. "
        "No people, no characters. " + STYLE,
    ),
    (
        "scenic_lookout",
        "16:9",
        "Dramatic empty clifftop scenic lookout at night: wooden railing, snowy mountain "
        "peaks under bright stars on the left, dark glittering ocean bay on the right, "
        "sweeping lavender and deep blue sky with graphic clouds, wind-blown grass. "
        "No people, no characters. " + STYLE,
    ),
    (
        "downtown_cafe",
        "16:9",
        "Empty cozy coastal downtown espresso cafe during bright daylight: wooden counter, "
        "espresso machine, pastry display case, blank chalkboard menu with no text, sunny "
        "window overlooking a coastal street and distant snowy peaks, warm natural light, "
        "hanging plants. No people, no characters. " + STYLE,
    ),
]

CHARACTERS = [
    (
        "uncle_ben",
        "3:4",
        "Full-body anime character sprite of Ben Kowalski, a friendly older American "
        "dorm caretaker in his early 60s: weathered face, thick grey mustache, navy "
        "peaked cap, navy building-superintendent uniform jacket over a cream shirt, a "
        "big brass key ring dangling from one hand, other hand on his hip, confident "
        "gruff-but-kind JoJo pose, three-quarter view facing camera. Centered and fully "
        "inside frame. Background is a completely flat, uniform, pure bright green "
        "studio chroma key (#00FF00) with no shadows, no gradient and no floor. Do NOT "
        "use green anywhere on the character (skin, clothes or eyes). " + STYLE,
    ),
    (
        "prof_arthur_pendleton",
        "3:4",
        "Full-body anime character sprite of Professor Arthur Pendleton, a distinguished "
        "applied mathematics PI in his late 50s: swept-back silver hair, sharp glasses "
        "with a dramatic white glint, brown tweed blazer with elbow patches, dark "
        "trousers, one arm raised mid-lecture pointing at unseen formulas, theatrical "
        "intense JoJo pose, facing camera. Centered and fully inside frame. Background "
        "is a completely flat, uniform, pure bright green studio chroma key (#00FF00) "
        "with no shadows, no gradient and no floor. Do NOT use green anywhere on the "
        "character (skin, clothes or eyes). " + STYLE,
    ),
    (
        "maren_solberg",
        "3:4",
        "Full-body anime character sprite of Maren Solberg, a confident Norwegian "
        "oceanographer and surfer in her mid 20s: long wavy sun-bleached blonde hair "
        "blown by the wind, freckles, relaxed athletic stance with one hand on her hip, "
        "wearing an off-white and coral windbreaker with a wetsuit collar and dark "
        "boardshorts, bold adventurous JoJo pose, facing camera. Centered and fully "
        "inside frame. Background is a completely flat, uniform, pure bright green "
        "studio chroma key (#00FF00) with no shadows, no gradient and no floor. Do NOT "
        "use green anywhere on the character (skin, clothes or eyes). " + STYLE,
    ),
    (
        "chloe_miller",
        "3:4",
        "Full-body anime character sprite of Chloe Miller, a playful warm American design "
        "grad student in her early 20s: honey-blonde hair in a messy bun with loose "
        "strands, hazel eyes, freckles, a mischievous confident smirk, wearing an "
        "off-the-shoulder oversized pastel coral and cream sweater and denim shorts, "
        "holding a steaming ceramic mug in one hand, other hand on her hip, hip cocked "
        "and knee bent in a stylish exaggerated JoJo's Bizarre Adventure pose, torso "
        "twisted toward camera. Centered and fully inside frame. Background is a "
        "completely flat, uniform, pure bright green studio chroma key (#00FF00) with no "
        "shadows, no gradient and no floor. Do NOT use green anywhere on the character "
        "(skin, clothes or eyes). " + STYLE,
    ),
    (
        "tessa_morgan",
        "3:4",
        "Full-body anime character sprite of Tessa Morgan, a cheerful American barista "
        "in her early 20s: short wavy chestnut-brown hair, warm brown eyes, friendly "
        "smile, wearing a dark charcoal canvas apron over a cream rolled-sleeve shirt "
        "and dark jeans, holding a ceramic coffee cup with one hand on her hip, lively "
        "stylish JoJo pose, facing camera. Centered and fully inside frame. Background "
        "is a completely flat, uniform, pure bright green studio chroma key (#00FF00) "
        "with no shadows, no gradient and no floor. Do NOT use green anywhere on the "
        "character (skin, clothes or eyes). " + STYLE,
    ),
]

ALL = {name: (kind, ratio, prompt) for kind, items in (("background", BACKGROUNDS), ("character", CHARACTERS)) for name, ratio, prompt in items}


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
            os.environ.setdefault(k, v)


def guess_ext(media_type, name):
    if media_type:
        ext = mimetypes.guess_extension(media_type.split(";")[0].strip()) or ".jpg"
        return ".jpg" if ext == ".jpe" else ext
    return ".png"


def existing_path(name):
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        p = os.path.join(OUT_DIR, name + ext)
        if os.path.exists(p):
            return p
    return None


def generate_one(name, kind, ratio, prompt, model, force=False):
    if not force:
        p = existing_path(name)
        if p:
            print(f"[SKIP] {name}: already exists -> {os.path.relpath(p, ROOT)}")
            return True

    base = os.environ.get("AITUNNEL_BASE_URL", "https://api.aitunnel.ru/v1").rstrip("/")
    key = os.environ.get("AITUNNEL_API_KEY", "").strip()
    if not key:
        print("[ERR] AITUNNEL_API_KEY is missing", file=sys.stderr)
        return False

    payload = {
        "model": model,
        "prompt": prompt,
        "resolution": "1K",
        "aspect_ratio": ratio,
        "n": 1,
    }
    req = urllib.request.Request(
        f"{base}/images/generations",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
        method="POST",
    )
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=540) as resp:
            body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")
        print(f"[FAIL] {name}: HTTP {e.code} {detail[:500]}", file=sys.stderr)
        return False
    except Exception as e:  # noqa: BLE001
        print(f"[FAIL] {name}: {e}", file=sys.stderr)
        return False

    try:
        data = json.loads(body)
        item = data["data"][0]
        raw = base64.b64decode(item["b64_json"])
    except Exception as e:  # noqa: BLE001
        print(f"[FAIL] {name}: bad response: {body[:400]} ({e})", file=sys.stderr)
        return False

    os.makedirs(OUT_DIR, exist_ok=True)
    ext = guess_ext(item.get("media_type"), name)
    out = os.path.join(OUT_DIR, name + ext)
    with open(out, "wb") as f:
        f.write(raw)
    cost = (data.get("usage") or {}).get("cost_rub")
    bal = (data.get("usage") or {}).get("balance")
    dt = time.time() - t0
    print(
        f"[OK]   {name:<24} {len(raw)//1024:>5} KB  {dt:5.1f}s  "
        f"cost={cost if cost is not None else '?'} RUB  balance={bal if bal is not None else '?'} RUB  "
        f"-> {os.path.relpath(out, ROOT)}"
    )
    return True


def main():
    load_env_local()
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="Comma-separated asset ids")
    parser.add_argument("--model", default=os.environ.get("AITUNNEL_IMAGE_MODEL", "gemini-3.1-flash-lite-image"))
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--list", action="store_true")
    args = parser.parse_args()

    if args.list:
        for n, (k, r, _) in ALL.items():
            p = existing_path(n)
            print(f"{n:<24} {k:<10} {r:<5} {'EXISTS' if p else 'missing'}")
        return

    names = list(ALL) if not args.only else [n.strip() for n in args.only.split(",") if n.strip()]
    unknown = [n for n in names if n not in ALL]
    if unknown:
        print(f"Unknown asset ids: {unknown}. Known: {list(ALL)}", file=sys.stderr)
        sys.exit(2)

    ok_all = True
    for name in names:
        kind, ratio, prompt = ALL[name]
        if not generate_one(name, kind, ratio, prompt, args.model, force=args.force):
            ok_all = False
    sys.exit(0 if ok_all else 1)


if __name__ == "__main__":
    main()
