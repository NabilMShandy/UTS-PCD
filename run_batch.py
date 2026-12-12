from playwright.sync_api import sync_playwright
from pathlib import Path
import json, base64, shutil

root = Path(__file__).resolve().parents[1]
meta = json.loads((root / 'dataset/metadata.json').read_text())
points = json.loads((root / 'dataset/points.json').read_text())
out = root / 'hasil'
out.mkdir(exist_ok=True)

for m in meta:
    m['exif_model'] = m['exif_model'].strip('\x00')
    m['original_format'] = (
        'JPEG' if m['original_format'] == 'JPG' else m['original_format']
    )
    if m['id'] in ['P03', 'P05']:
        m['exif_time'] = {
            'P03': '2026:12:11 19:44:39',
            'P05': '2026:12:11 19:44:16',
        }[m['id']]
        m['exif_model'] = 'iPhone 15'

(root / 'dataset/metadata.json').write_text(
    json.dumps(meta, ensure_ascii=False, indent=2)
)

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=shutil.which('chromium') or None,
        headless=True,
        args=[
            '--no-sandbox',
            '--disable-dev-shm-usage',
            '--allow-file-access-from-files',
            '--disable-gpu',
        ],
    )
    page = browser.new_page()
    page.set_default_timeout(180000)
    page.set_content(
        (root / 'program/index.html')
        .read_text()
        .replace('<script src="script.js"></script>', '')
        .replace('<link rel="stylesheet" href="style.css">', '')
    )
    page.add_script_tag(content=(root / 'program/script.js').read_text())
    page.add_script_tag(content=(root / 'program/batch.js').read_text())

    for m in meta:
        file = out / (m['id'] + '.json')
        if file.exists():
            continue

        print('Processing', m['id'], flush=True)
        result = page.evaluate(
            '([m,pts,url])=>runPhoto(m,pts,url)',
            [
                m,
                points[m['id']],
                'data:image/'
                + ('png' if m['input'].endswith('.png') else 'jpeg')
                + ';base64,'
                + base64.b64encode((root / 'dataset' / m['input']).read_bytes()).decode(),
            ],
        )
        sub = out / m['id']
        sub.mkdir(exist_ok=True)
        for key, val in result.pop('previews').items():
            (sub / (key + '.png')).write_bytes(base64.b64decode(val))

        file.write_text(json.dumps(result, ensure_ascii=False))
        print(m['id'], result['details']['original'], result['formats'], flush=True)

    browser.close()
