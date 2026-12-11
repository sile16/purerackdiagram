"""Shrink fixture PNGs to 256 colours at the same pixel size (port locations stay valid).
Run after fixtures/update.mjs, from the repo root, in the project's local environment (has Pillow):
    source purerackdiagram_env_local/bin/activate && python ui/tests/fixtures/shrink.py"""
import base64, io, json, pathlib
from PIL import Image

for f in pathlib.Path(__file__).parent.glob('*.json'):
    d = json.loads(f.read_text())
    if d.get('image_type') != 'png':
        continue
    img = Image.open(io.BytesIO(base64.b64decode(d['image']))).convert('RGB').quantize(256)
    out = io.BytesIO()
    img.save(out, format='PNG', optimize=True)
    d['image'] = base64.b64encode(out.getvalue()).decode()
    f.write_text(json.dumps(d))
    print(f.name, img.size, f'{f.stat().st_size // 1024} KB')
