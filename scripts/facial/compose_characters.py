"""Per-character UV projection and lossless facial crops. Offline only.
python scripts/facial/compose_characters.py [--verify]
Requires numpy/Pillow. Never changes GLBs or approved Igor atlas files.
"""
import sys
sys.dont_write_bytecode = True
import hashlib
import io
import json
from pathlib import Path
import numpy as np
from PIL import Image
import compose_igor as base

ROOT = base.ROOT
PROFILES = {
    'ana': dict(cy=.87, eyes=[(-.0312, .8736), (.0243, .8820)], brows=[(-.037, .904), (.024, .913)], mouth=.825, front=.058),
    'rogerio': dict(cy=.85, eyes=[(-.0406, .8608), (.0243, .8670)], brows=[(-.042, .891), (.025, .901)], mouth=.808, front=.055),
}
EXPRESSIONS = ['happy', 'veryHappy', 'thinking', 'confused', 'surprised', 'frustrated', 'sad', 'closed']

def ellipse(xyz, cx, cy, rx, ry):
    d = np.sqrt(((xyz[:, :, 0] - cx) / rx)**2 + ((xyz[:, :, 1] - cy) / ry)**2)
    return np.nan_to_num(np.clip((1.12 - d) / .22, 0, 1))

def sample(image, points, cy):
    u = np.clip((points[:, 0] + .11) / .22 * 1024 - .5, 0, 1023)
    v = np.clip((cy + .11 - points[:, 1]) / .22 * 1024 - .5, 0, 1023)
    x, y = u.astype(int), v.astype(int)
    fx, fy = (u-x)[:, None], (v-y)[:, None]
    return ((image[y, x]*(1-fx)+image[y, np.minimum(x+1, 1023)]*fx)*(1-fy)
            +(image[np.minimum(y+1, 1023), x]*(1-fx)+image[np.minimum(y+1, 1023), np.minimum(x+1, 1023)]*fx)*fy)

def save(path, data, verify):
    data = np.asarray(data, dtype=np.uint8)
    if verify: assert np.array_equal(np.asarray(Image.open(path)), data), str(path)
    else: Image.fromarray(data).save(path, compress_level=6)

def main():
    verify = '--verify' in sys.argv
    for name, p in PROFILES.items():
        base.MODEL = ROOT / f'public/models/characters/{name}_final_rigged.glb'
        model, jpg, positions, uv, triangles = base.original_data()
        original = np.asarray(Image.open(io.BytesIO(jpg)).convert('RGB'))
        cache = ROOT / f'artifacts/social/uv-{name}-{hashlib.sha256(model).hexdigest()[:12]}.npy'
        if cache.exists(): xyz = np.load(cache)
        else:
            xyz = base.face_positions(positions, uv, triangles, 2048, top=.96)
            cache.parent.mkdir(parents=True, exist_ok=True); np.save(cache, xyz)
        valid = np.isfinite(xyz[:, :, 0]) & (xyz[:, :, 2] > p['front'])
        if name == 'ana':
            # Protect blue hair without excluding the nearly-black pupils/eyebrows.
            valid &= ~((original[:, :, 2].astype(int) > original[:, :, 0].astype(int) + 8) & (original[:, :, 2] > 25))
        eye_mask = np.zeros((2048, 2048), np.float32)
        for cx, cy in p['eyes']: eye_mask = np.maximum(eye_mask, ellipse(xyz, cx, cy, .0165, .019))
        eye_mask *= valid
        mask = eye_mask.copy()
        for cx, cy in p['brows']: mask = np.maximum(mask, ellipse(xyz, cx, cy, .030, .023)*valid)
        for cx in [-.029, .029]: mask = np.maximum(mask, ellipse(xyz, cx, p['mouth'], .011, .009)*valid)
        protected = (xyz[:, :, 1] < .84) & ((original[:, :, 1] > 155) | (original[:, :, 0] < 100))
        protected |= xyz[:, :, 1] > .944
        mask[protected] = 0
        source = ROOT / f'scripts/facial/sources/{name}'
        ref = np.asarray(Image.open(source/'reference.png').convert('RGB'), dtype=np.float32)
        out = ROOT / f'public/textures/facial/{name}'; out.mkdir(parents=True, exist_ok=True)
        manifest = {'modelSha256': hashlib.sha256(model).hexdigest(), 'profile': p, 'variants': {}}
        for emotion in EXPRESSIONS:
            generated = np.asarray(Image.open(source/f'{emotion}.png').convert('RGB').resize((1024, 1024)), dtype=np.float32)
            local_mask = eye_mask if emotion == 'closed' else mask
            target = local_mask > 0
            # Correct global color drift using untouched forehead skin, not another character's color.
            drift = np.median((generated-ref)[180:245, 420:535].reshape(-1, 3), axis=0)
            result = original.copy()
            delta = sample(generated, xyz[target], p['cy']) - sample(ref, xyz[target], p['cy']) - drift
            result[target] = np.clip(original[target].astype(float) + delta*local_mask[target, None], 0, 255).round().astype(np.uint8)
            # Native UV islands require a gutter for linear/mipmap sampling.
            # Fill only unmapped texels; never overwrite another mapped facial triangle.
            local_mask = local_mask.copy()
            unmapped = ~np.isfinite(xyz[:, :, 0])
            for _ in range(4):
                before, before_mask = result.copy(), local_mask.copy()
                for oy, ox in [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)]:
                    nearby = np.roll(before_mask, (oy, ox), axis=(0, 1))
                    gutter = unmapped & (before_mask == 0) & (nearby > .8)
                    result[gutter] = np.roll(before, (oy, ox), axis=(0, 1))[gutter]
                    local_mask[gutter] = 1
            target = local_mask > 0
            assert np.array_equal(result[~target], original[~target])
            assert np.array_equal(result[protected], original[protected])
            save(out/f'{emotion}.png', result, verify)
            save(out/f'{emotion}-mask.png', (local_mask*255).round(), verify)
            manifest['variants'][emotion] = {'changedPixels': int(np.any(result != original, axis=2).sum())}
        # Use only the eye mask: eyebrows and mouth remain emotional during blinking.
        # The saved eye mask includes the same sampling gutter as closed.png.
        save(out/'blink-layer-mask.png', np.asarray(Image.open(out/'closed-mask.png')), verify)
        if not verify: (out/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')
        print(name, json.dumps(manifest['variants']))
    profiles = {}
    for name in ['igor', 'ana', 'rogerio']:
        out = ROOT / f'public/textures/facial/{name}'
        names = {e: ('very-happy' if e == 'veryHappy' else 'happy-v2' if e == 'happy' else e) if name == 'igor' else e for e in EXPRESSIONS}
        masks = [np.asarray(Image.open(out/f'{n}-mask.png').convert('L')) for n in names.values()]
        union = np.maximum.reduce(masks)
        box = Image.fromarray(union).getbbox()
        box = [max(0, box[0]-3), max(0, box[1]-3), min(2048, box[2]+3), min(2048, box[3]+3)]
        patch_out = out/'patches'; patch_out.mkdir(exist_ok=True)
        for e, filename in names.items():
            rgb = np.asarray(Image.open(out/f'{filename}.png').convert('RGB'))
            alpha = (np.asarray(Image.open(out/f'{filename}-mask.png')) > 0).astype(np.uint8)*255
            rgba = np.dstack((rgb, alpha))[box[1]:box[3], box[0]:box[2]]
            save(patch_out/f'{e}.png', rgba, verify)
        blink = np.asarray(Image.open(out/'blink-layer-mask.png'))[box[1]:box[3], box[0]:box[2]]
        save(patch_out/'mask.png', blink, verify)
        profiles[name] = [box[0]/2048, box[1]/2048, (box[2]-box[0])/2048, (box[3]-box[1])/2048]
        print('patch', name, box, 'RGBA+mip MiB per texture', (box[2]-box[0])*(box[3]-box[1])*4*4/3/1048576)
    config = '// Generated by scripts/facial/compose_characters.py; original UV texel density.\nexport const facialPatchRects: Readonly<Record<string, readonly [number, number, number, number]>> = '+json.dumps(profiles, indent=2)+';\n'
    path = ROOT/'src/three/facial/facialPatchRects.ts'
    if verify: assert path.read_text(encoding='utf-8') == config
    else: path.write_text(config, encoding='utf-8')

if __name__ == '__main__': main()
