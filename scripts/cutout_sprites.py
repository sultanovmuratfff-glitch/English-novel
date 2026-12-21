#!/usr/bin/env python3
"""Cut out JoJo Part 4 character sprites from flat #00FF55 chroma-key green
and prepare optimized 16:9 backgrounds for web/assets/jojo/.

Usage:
  python3 scripts/cutout_sprites.py --src-dir <artifact_dir> --out-dir web/assets/jojo
"""

import argparse
import glob
import json
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def find_latest(patterns):
    matches = []
    for pat in patterns:
        matches.extend(glob.glob(pat))
    if not matches:
        return None
    return max(matches, key=os.path.getmtime)


def cutout_green_chroma(img: Image.Image, pad: int = 12) -> Image.Image:
    """Remove flat bright green studio chroma background (including enclosed
    loops between arms/hair) while preserving crisp ink lines and white clothes.
    """
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]

    # Sample actual background green from image corners (robust against JPEG drift)
    h, w = r.shape
    corner = np.concatenate([
        rgba[0:16, 0:16, :3].reshape(-1, 3),
        rgba[0:16, w - 16:w, :3].reshape(-1, 3),
        rgba[h - 16:h, 0:16, :3].reshape(-1, 3),
        rgba[h - 16:h, w - 16:w, :3].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(corner, axis=0)

    # Distance to corner green in RGB + green-dominance metric
    dist = np.sqrt(((rgba[..., :3] - bg_rgb) ** 2).sum(axis=-1))
    g_dom = g - np.maximum(r, b)

    # Core background mask (covers outer and enclosed bright green holes)
    bg_mask = (g_dom > 55.0) & (g > 120.0) & (dist < 145.0)

    # Soft transition band for JPEG anti-aliased edges around black ink
    soft_band = (g_dom > 18.0) & (g > 90.0) & (dist < 195.0) & (~bg_mask)

    alpha = np.ones((h, w), dtype=np.float32)
    alpha[bg_mask] = 0.0

    # Smooth feather in soft transition band using green dominance
    # Only fade pixels touching or very near the core background mask
    near_bg = ndimage.binary_dilation(bg_mask, iterations=3)
    edge_soft = soft_band & near_bg
    t = np.clip((g_dom[edge_soft] - 18.0) / 48.0, 0.0, 1.0)
    alpha[edge_soft] = 1.0 - t

    # Despill green bounce near edges (clamp G to average/max of R,B)
    despill_zone = ndimage.binary_dilation(bg_mask, iterations=4) & (alpha > 0.0)
    max_rb = np.maximum(r, b)
    spill = np.clip(g - max_rb, 0.0, None)
    g_clean = g.copy()
    g_clean[despill_zone] = np.where(
        spill[despill_zone] > 0,
        max_rb[despill_zone] + spill[despill_zone] * 0.08,
        g[despill_zone],
    )

    # Slightly darken fringe pixels that were bright green mixed with ink
    fringe = edge_soft & (alpha > 0.05) & (alpha < 0.85)
    r_out = r.copy()
    b_out = b.copy()
    g_out = g_clean

    # Clean tiny isolated noise specs in alpha
    solid = alpha > 0.5
    labeled, num = ndimage.label(solid)
    if num > 1:
        sizes = ndimage.sum(solid, labeled, range(1, num + 1))
        keep_label = int(np.argmax(sizes)) + 1
        keep_mask = ndimage.binary_dilation(labeled == keep_label, iterations=4)
        alpha[~keep_mask] = 0.0

    # Mild anti-alias on alpha only (0.45 px sigma)
    alpha = ndimage.gaussian_filter(alpha, sigma=0.45)
    alpha[alpha < 0.04] = 0.0
    alpha[alpha > 0.96] = 1.0

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., 0] = np.clip(r_out, 0, 255).astype(np.uint8)
    out[..., 1] = np.clip(g_out, 0, 255).astype(np.uint8)
    out[..., 2] = np.clip(b_out, 0, 255).astype(np.uint8)
    out[..., 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    # Tight crop with slight padding, keeping bottom near character legs
    ys, xs = np.where(out[..., 3] > 20)
    if len(ys) > 0:
        y0 = max(0, int(ys.min()) - pad)
        y1 = min(h, int(ys.max()) + 4)  # tight to bottom edge so sprite sits flush
        x0 = max(0, int(xs.min()) - pad)
        x1 = min(w, int(xs.max()) + pad)
        out = out[y0:y1, x0:x1]

    result = Image.fromarray(out, mode="RGBA")
    # Cap height at 960px for crisp Retina VN rendering & fast loads
    if result.height > 960:
        scale = 960 / result.height
        result = result.resize((int(result.width * scale), 960), Image.Resampling.LANCZOS)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True, help="JSON mapping of bg and char source paths")
    parser.add_argument("--out-dir", required=True, help="Output folder (e.g. web/assets/jojo)")
    args = parser.parse_args()

    with open(args.config, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    bg_dir = os.path.join(args.out_dir, "backgrounds")
    ch_dir = os.path.join(args.out_dir, "characters")
    os.makedirs(bg_dir, exist_ok=True)
    os.makedirs(ch_dir, exist_ok=True)

    manifest = {
        "style": "JoJo's Bizarre Adventure Part 4 (Diamond is Unbreakable)",
        "backgrounds": {},
        "characters": {},
        "spriteMeta": cfg.get("spriteMeta", {}),
    }

    for loc_id, src in cfg.get("backgrounds", {}).items():
        if not src or not os.path.exists(src):
            print(f"[WARN] Missing bg {loc_id}: {src}", file=sys.stderr)
            continue
        im = Image.open(src).convert("RGB")
        # Normalize to crisp 1280x720 (16:9) JPEG for fast web loads
        if im.size != (1280, 720):
            im = im.resize((1280, 720), Image.Resampling.LANCZOS)
        out_path = os.path.join(bg_dir, f"{loc_id}.jpg")
        im.save(out_path, format="JPEG", quality=88, optimize=True)
        manifest["backgrounds"][loc_id] = f"assets/jojo/backgrounds/{loc_id}.jpg"
        print(f"[BG]   {loc_id:24s} -> {out_path} ({im.size[0]}x{im.size[1]}, {os.path.getsize(out_path)//1024} KB)")

    for char_id, src in cfg.get("characters", {}).items():
        if not src or not os.path.exists(src):
            print(f"[WARN] Missing char {char_id}: {src}", file=sys.stderr)
            continue
        im = Image.open(src)
        cut = cutout_green_chroma(im)
        out_path = os.path.join(ch_dir, f"{char_id}.png")
        cut.save(out_path, format="PNG", optimize=True)
        manifest["characters"][char_id] = f"assets/jojo/characters/{char_id}.png"
        alpha = np.array(cut)[..., 3]
        pct_trans = (alpha < 10).mean() * 100
        print(f"[CHAR] {char_id:24s} -> {out_path} ({cut.size[0]}x{cut.size[1]}, {os.path.getsize(out_path)//1024} KB, {pct_trans:.1f}% transparent)")

    manifest_path = os.path.join(args.out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"[OK]   Manifest saved -> {manifest_path}")


if __name__ == "__main__":
    main()
