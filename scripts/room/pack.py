"""Encode the raw Cycles light data without display color transforms."""
from pathlib import Path
import numpy as np
import hashlib, json
from PIL import Image
cache = Path('node_modules/.cache/room-bake')
out = Path('src/assets/room')
out.mkdir(parents=True, exist_ok=True)
for mode in ('day', 'night'):
    pixels = np.load(cache / f'{mode}.npy')
    Image.fromarray(pixels).save(out / f'{mode}.webp', lossless=True, method=6, exact=True)
    print(mode, (out / f'{mode}.webp').stat().st_size)

meta = json.loads((cache / 'mesh.json').read_text())
manifest = {
    'generator': 'Blender Cycles 4.3 + OpenImageDenoise',
    'vertices': meta['count'],
    'size': meta['size'],
    'geometrySha256': hashlib.sha256(Path('src/lib/roomGeometry.ts').read_bytes()).hexdigest(),
    'bakeSha256': hashlib.sha256(Path('scripts/room/bake.py').read_bytes()).hexdigest(),
    'maps': {mode: hashlib.sha256((out / f'{mode}.webp').read_bytes()).hexdigest() for mode in ('day','night')},
}
(out / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
