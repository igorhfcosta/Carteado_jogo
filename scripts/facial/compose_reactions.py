"""Project edited orthographic face regions back into Igor's original UV atlas.

Offline only. python scripts/facial/compose_reactions.py [--verify]
Preserves the approved closed.png and the original GLB/JPEG byte-for-byte.
"""
import hashlib
import io
import json
import sys

sys.dont_write_bytecode = True

import numpy as np
from PIL import Image
from compose_igor import ROOT, OUT, SOURCES, original_data, face_positions


def sample(image, positions):
    # Matches the canonical orthographic camera's frustum exactly, including
    # pixel centers. Camera is at (0, .85, 1), looking along -Z.
    u = np.clip((positions[:, 0] + .095) / .19 * 1024 - .5, 0, 1023)
    v = np.clip((.945 - positions[:, 1]) / .19 * 1024 - .5, 0, 1023)
    x, y = np.floor(u).astype(int), np.floor(v).astype(int)
    x1, y1 = np.minimum(x + 1, 1023), np.minimum(y + 1, 1023)
    fx, fy = (u - x)[:, None], (v - y)[:, None]
    return ((image[y, x] * (1 - fx) + image[y, x1] * fx) * (1 - fy)
            + (image[y1, x] * (1 - fx) + image[y1, x1] * fx) * fy)


def ellipse(xyz, cx, cy, rx, ry):
    distance = np.sqrt(((xyz[:, :, 0] - cx) / rx) ** 2 + ((xyz[:, :, 1] - cy) / ry) ** 2)
    return np.nan_to_num(np.clip((1.15 - distance) / .22, 0, 1))


def main():
    verify = '--verify' in sys.argv
    model, jpg, positions, uv, triangles = original_data()
    original = np.asarray(Image.open(io.BytesIO(jpg)).convert('RGB'))
    model_hash = hashlib.sha256(model).hexdigest()
    cache = ROOT / 'artifacts/facial-v2' / f'uv-{model_hash[:12]}.npy'
    if cache.exists():
        xyz = np.load(cache)
    else:
        xyz = face_positions(positions, uv, triangles, 2048, top=.927)
        cache.parent.mkdir(parents=True, exist_ok=True)
        np.save(cache, xyz)
    x, y, z = xyz[:, :, 0], xyz[:, :, 1], xyz[:, :, 2]
    valid = np.isfinite(x) & (z > .052)
    mask = np.zeros((2048, 2048), dtype=np.float32)
    for cx in [.0244, -.0315]:
        mask = np.maximum(mask, ellipse(xyz, cx, .864, .0175, .0195))
        mask = np.maximum(mask, ellipse(xyz, cx, .894, .031, .027))
    for cx in [.026, -.026]:
        mask = np.maximum(mask, ellipse(xyz, cx, .808, .011, .010))
    mask *= valid & (np.abs(x) > .006)
    # Preserve all teeth, moustache, goatee and the hairline. Eyebrows remain
    # editable; the protection is restricted to the lower facial features.
    protected = (y < .835) & ((original[:, :, 0] < 185) | (original[:, :, 1] > 150))
    protected |= (y > .916) & (original[:, :, 0] < 150)
    mask[protected] = 0
    target = mask > 0
    reference = np.asarray(Image.open(SOURCES / 'reactions/canonical-reference.png').convert('RGB'), dtype=np.float32)
    base_samples = sample(reference, xyz[target])
    before_closed = hashlib.sha256((OUT / 'closed.png').read_bytes()).hexdigest()
    stats = {'modelSha256': model_hash, 'originalAtlasSha256': hashlib.sha256(jpg).hexdigest(),
             'approvedClosedSha256': before_closed, 'dimensions': [2048, 2048], 'variants': {}}
    extended = '--extended' in sys.argv
    names = ['veryHappy', 'confused', 'sad'] if extended else ['happy', 'thinking', 'surprised', 'frustrated']
    for name in names:
        generated = np.asarray(Image.open(SOURCES / f'reactions/{name}.png').convert('RGB'), dtype=np.float32)
        # Remove the generator's global skin-color drift using unedited cheek
        # samples; changes are applied as local deltas to the original atlas.
        skin_samples = np.concatenate([(generated - reference)[500:610, 200:260].reshape(-1, 3),
                                       (generated - reference)[500:610, 770:830].reshape(-1, 3)])
        correction = np.median(skin_samples, axis=0)
        delta = sample(generated, xyz[target]) - base_samples - correction
        result = original.copy()
        result[target] = np.clip(original[target].astype(np.float32) + delta * mask[target, None], 0, 255).round().astype(np.uint8)
        # Same two-texel seam gutter as the approved blink. Only unmapped gaps
        # can be padded; other mapped facial triangles are never overwritten.
        padded_mask = mask.copy()
        for _ in range(2):
            previous = result.copy()
            previous_mask = padded_mask.copy()
            for oy, ox in [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)]:
                neighbors = np.roll(previous_mask, (oy, ox), axis=(0, 1))
                gutter = ~valid & (previous_mask == 0) & (neighbors > .8)
                result[gutter] = np.roll(previous, (oy, ox), axis=(0, 1))[gutter]
                padded_mask[gutter] = 1
        filename = {'happy': 'happy-v2', 'veryHappy': 'very-happy'}.get(name, name)
        changed = np.any(result != original, axis=2)
        assert not np.any(changed & (padded_mask == 0)), f'{name}: edit outside mask'
        assert np.array_equal(result[protected & valid], original[protected & valid]), f'{name}: protected detail changed'
        if verify:
            assert np.array_equal(np.asarray(Image.open(OUT / f'{filename}.png')), result), name
        else:
            Image.fromarray(result).save(OUT / f'{filename}.png', optimize=True)
            Image.fromarray((padded_mask * 255).astype(np.uint8)).save(OUT / f'{filename}-mask.png', optimize=True)
        stats['variants'][name] = {'filename': filename + '.png', 'changedPixels': int(changed.sum()),
                                  'maskPixels': int((padded_mask > 0).sum()), 'colorCorrection': correction.tolist()}
    assert hashlib.sha256((OUT / 'closed.png').read_bytes()).hexdigest() == before_closed
    if extended:
        approved_mask = np.asarray(Image.open(OUT / 'closed-mask.png').convert('L'), dtype=np.float32)
        # Keep emotional eyebrows above the eyelids, including during a blink.
        blink_mask = (approved_mask * np.nan_to_num(np.clip((.880 - y) / .002, 0, 1), nan=1)).round().astype(np.uint8)
        if verify:
            assert np.array_equal(np.asarray(Image.open(OUT / 'blink-layer-mask.png')), blink_mask)
        else:
            Image.fromarray(blink_mask).save(OUT / 'blink-layer-mask.png', optimize=True)
    if not verify:
        (OUT / ('extended-manifest.json' if extended else 'reactions-manifest.json')).write_text(json.dumps(stats, indent=2) + '\n', encoding='utf8')
    print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
