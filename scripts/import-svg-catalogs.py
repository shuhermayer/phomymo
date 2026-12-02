"""Build local coloring assets and a provenance manifest from downloaded sources.

Usage: python scripts/import-svg-catalogs.py path/to/coloring-pages-master.zip
Iconify tabler.json and mdi.json must already be in src/web/assets/catalogs.
"""
import hashlib
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1] / 'src/web/assets'
sources = []
for prefix in ('tabler', 'mdi'):
    path = ROOT / 'catalogs' / f'{prefix}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    sources.append({
        'id': prefix, 'name': data['info']['name'], 'info': data['info'],
        'lastModified': data.get('lastModified'),
        'source': f'https://github.com/iconify/icon-sets/blob/master/json/{prefix}.json',
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
    })

archive = zipfile.ZipFile(sys.argv[1])
prefix = 'coloring-pages-master/'
collection = json.loads(archive.read(prefix + 'collection.json'))
entries = []
for filename, metadata in collection.items():
    # Empty canvas and a modern copyrighted artwork are not useful library assets.
    if filename in ('blank.svg', 'peace_dove_by_picasso.svg'):
        continue
    raw = archive.read(prefix + 'images/' + filename)
    root = ET.fromstring(raw)
    for parent in root.iter():
        for child in list(parent):
            if child.tag.split('}')[-1] in ('script', 'foreignObject'):
                raise ValueError(f'Unsupported active SVG content: {filename}')
        for attr, value in parent.attrib.items():
            key = attr.split('}')[-1].lower()
            if key.startswith('on') or (key == 'href' and not value.startswith('#')):
                raise ValueError(f'Unsupported SVG reference: {filename}: {attr}')
    (ROOT / 'coloring' / filename).write_bytes(raw)
    entries.append({
        'id': 'coloring:' + filename[:-4], 'name': filename[:-4].replace('_', ' ').title(),
        'file': 'assets/coloring/' + filename,
        'viewBox': root.attrib.get('viewBox'),
        **metadata,
    })
(ROOT / 'catalogs/coloring.json').write_text(
    json.dumps(entries, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(ROOT / 'licenses/coloring-CC-BY-SA-4.0.txt').write_bytes(archive.read(prefix + 'LICENSE'))
(ROOT / 'licenses/coloring-Acknowledgments.txt').write_bytes(archive.read(prefix + 'Acknowledgments.md'))
sources.append({
    'id': 'coloring', 'name': 'Coloring Pages', 'author': 'Pavel Kukov and credited artists',
    'license': 'CC-BY-SA-4.0', 'source': 'https://github.com/pavelkukov/coloring-pages',
    'archiveSha256': hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest(),
    'count': len(entries), 'changes': 'SVG files unchanged; catalog adapted for browsing.',
})
(ROOT / 'catalogs/sources.json').write_text(
    json.dumps(sources, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Imported {len(entries)} coloring SVGs and recorded {len(sources)} sources.')
