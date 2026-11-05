"""Offline atlas composition only; requires Pillow and numpy, never runs in the game.

Usage: python scripts/facial/compose_igor.py [--verify]
The source JPG is extracted byte-for-byte from the GLB. UV-space masks are
rasterized from the original indexed triangles and their model-space positions.
The generated eyelid is projected in model space, not rotated by guesswork in UV.
"""
from pathlib import Path
import hashlib
import io
import json
import struct
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/textures/facial/igor"
SOURCES = Path(__file__).parent / "sources"
MODEL = ROOT / "public/models/characters/igor_final_rigged.glb"


def original_data():
    data = MODEL.read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + length])
    binary = data[28 + length:]

    def accessor(index):
        a = gltf["accessors"][index]
        view = gltf["bufferViews"][a["bufferView"]]
        size = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
        return np.frombuffer(binary, dtype={5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]],
                             count=a["count"] * size,
                             offset=view.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, size)

    view = gltf["bufferViews"][gltf["images"][0]["bufferView"]]
    jpg = binary[view.get("byteOffset", 0):view.get("byteOffset", 0) + view["byteLength"]]
    prim = gltf["meshes"][0]["primitives"][0]
    return data, jpg, accessor(prim["attributes"]["POSITION"]), accessor(prim["attributes"]["TEXCOORD_0"]), accessor(prim["indices"]).reshape(-1, 3)


def face_positions(positions, uv, triangles, size, top=.90):
    """Return a UV raster of model coordinates, excluding nonfacial triangles."""
    result = np.full((size, size, 3), np.nan, dtype=np.float32)
    points = positions[triangles]
    candidates = (points[:, :, 1].max(axis=1) > .78) & (points[:, :, 1].min(axis=1) < top)
    candidates &= (points[:, :, 2].max(axis=1) > .04) & (np.abs(points[:, :, 0]).min(axis=1) < .07)
    for ids in triangles[candidates]:
        t = uv[ids] * size
        lo = np.maximum(np.floor(t.min(axis=0)).astype(int), 0)
        hi = np.minimum(np.ceil(t.max(axis=0)).astype(int), size - 1)
        if np.any(hi < lo):
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + .5, np.arange(lo[1], hi[1] + 1) + .5)
        a, b, c = t
        denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(denominator) < 1e-7:
            continue
        w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / denominator
        w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / denominator
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-5) & (w1 >= -1e-5) & (w2 >= -1e-5)
        p = w0[..., None] * positions[ids[0]] + w1[..., None] * positions[ids[1]] + w2[..., None] * positions[ids[2]]
        region = result[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]
        region[inside] = p[inside]
    return result


def main():
    model, jpg, positions, uv, triangles = original_data()
    original = np.asarray(Image.open(io.BytesIO(jpg)).convert("RGB"))
    size = original.shape[0]
    xyz = face_positions(positions, uv, triangles, size)
    valid = np.isfinite(xyz[:, :, 0]) & (xyz[:, :, 2] > .052)
    closed = original.astype(float).copy()
    eye_mask = np.zeros((size, size), dtype=float)
    # Generated canonical eyelid: its surrounding skin is only a source for
    # relative line shading. The character's skin is fitted from its own atlas.
    lid = np.asarray(Image.open(SOURCES / "eyelid.png").convert("RGB"), dtype=float)
    for cx in [.0244, -.0315]:
        cy = .8636
        dx, dy = (xyz[:, :, 0] - cx) / .012, (xyz[:, :, 1] - cy) / .0145
        radius = np.sqrt(dx * dx + dy * dy)
        mask = np.where(valid, np.clip((1.48 - radius) / .25, 0, 1), 0)
        skin = valid & (radius > 1.1) & (radius < 1.8) & (xyz[:, :, 1] < .882)
        skin &= (original[:, :, 0] > 170) & (original[:, :, 1] > 65)
        samples = xyz[skin]
        basis = np.c_[np.ones(len(samples)), samples[:, 0] - cx, samples[:, 1] - cy]
        fit = np.linalg.lstsq(basis, original[skin], rcond=None)[0]
        target = mask > 0
        p = xyz[target]
        color = np.c_[np.ones(len(p)), p[:, 0] - cx, p[:, 1] - cy] @ fit
        # Horizontal in model space, following each UV island's actual rotation.
        sx = np.clip(np.nan_to_num((p[:, 0] - cx) * 3600 + lid.shape[1] / 2), 0, lid.shape[1] - 1).astype(int)
        sy = np.clip(np.nan_to_num(-(p[:, 1] - cy) * 2400 + lid.shape[0] / 2), 0, lid.shape[0] - 1).astype(int)
        shade = np.clip((220 - lid[sy, sx, 0]) / 180, 0, .78)
        # Limit the generated crease to a narrow central lid band.
        shade *= np.clip(1 - np.abs(p[:, 1] - cy) / .008, 0, 1)
        color *= (1 - shade[:, None] * .88)
        alpha = mask[target, None]
        closed[target] = original[target] * (1 - alpha) + np.clip(color, 0, 255) * alpha
        eye_mask = np.maximum(eye_mask, mask)

    # Two texels of UV gutter prevent original black-eye pixels bleeding into
    # the eyelids through linear filtering at island seams. Never cross into
    # a different mapped facial triangle.
    for _ in range(2):
        padded = closed.copy()
        padded_mask = eye_mask.copy()
        for oy, ox in [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)]:
            neighbor_mask = np.roll(eye_mask, (oy, ox), axis=(0, 1))
            gutter = ~valid & (eye_mask == 0) & (neighbor_mask > .8)
            padded[gutter] = np.roll(closed, (oy, ox), axis=(0, 1))[gutter]
            padded_mask[gutter] = 1
        closed, eye_mask = padded, padded_mask

    candidate = np.asarray(Image.open(SOURCES / "happy-mouth.png").convert("RGB"), dtype=float)
    # Only small smile-corner regions; never replace teeth or facial hair.
    yy, xx = np.mgrid[:size, :size]
    happy_mask = np.zeros((size, size), dtype=float)
    for cx, cy, rx, ry in [(810, 527, 22, 16), (951, 538, 24, 18)]:
        r = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
        happy_mask = np.maximum(happy_mask, np.clip((1 - r) / .25, 0, 1))
    # UV-space corner masks are intersected with the face triangles AND skin.
    happy_mask *= valid & (xyz[:, :, 1] > .795) & (xyz[:, :, 1] < .83)
    happy_mask *= (original[:, :, 0] > 150) & (original[:, :, 1] < 170)
    replacement = original.astype(float).copy()
    replacement[475:590, 780:990] = candidate
    happy = original * (1 - happy_mask[..., None]) + replacement * happy_mask[..., None]
    expected = {"closed": (np.clip(closed, 0, 255).astype(np.uint8), eye_mask),
                "happy": (np.clip(happy, 0, 255).astype(np.uint8), happy_mask)}
    verify = "--verify" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    if not verify:
        (OUT / "original-reference.jpg").write_bytes(jpg)
    assert (OUT / "original-reference.jpg").read_bytes() == jpg
    stats = {"modelSha256": hashlib.sha256(model).hexdigest(), "originalAtlasSha256": hashlib.sha256(jpg).hexdigest(), "dimensions": [size, size], "variants": {}}
    for name, (image, mask) in expected.items():
        if verify:
            assert np.array_equal(np.asarray(Image.open(OUT / f"{name}.png")), image), name
        else:
            Image.fromarray(image).save(OUT / f"{name}.png", optimize=True)
            Image.fromarray((mask * 255).astype(np.uint8)).save(OUT / f"{name}-mask.png", optimize=True)
        changed = np.any(image != original, axis=2)
        assert not np.any(changed & (mask == 0)), "Pixel changed outside facial mask"
        stats["variants"][name] = {"changedPixels": int(changed.sum()), "maskPixels": int((mask > 0).sum())}
    if not verify:
        (OUT / "manifest.json").write_text(json.dumps(stats, indent=2) + "\n", encoding="utf8")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
