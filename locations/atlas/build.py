"""Run with Python 3 to verify the atlas and build its offline viewer."""
import json
import struct
from pathlib import Path

root = Path(__file__).resolve().parent
load = lambda p: json.loads((root / p).read_text(encoding='utf-8'))
data = load('atlas.json')
places = {p['name']: p for p in data['places']}
assert len(places) == len(data['places'])
w, h = data['size']
assert struct.unpack('>II', (root / data['image']).read_bytes()[16:24]) == (w, h)
ids = {j['id'] for j in load('../locations.json')['locations']}
assert ids == {k for p in places.values() for k in p['sources'] if k.startswith('LOC-')}
for key, expected in [('浮生',122),('ERA',104),('隙间星图',105),('隙间实景',60)]:
    original = [p['sources'][key] for p in places.values() if key in p['sources']]
    assert len(original) == len(set(original)) == expected
for p in places.values():
    if 'xy' in p:
        x, y = p['xy']
        assert 0 <= x < w and 0 <= y < h
    chain = set()
    while p['parent']:
        assert p['name'] not in chain
        chain.add(p['name'])
        p = places[p['parent']]
for r in data['routes']:
    assert all('xy' in places[n] for n in r['via'])
template = (root/'viewer.template').read_text(encoding='utf-8')
(root/'index.html').write_text(template.replace('/*ATLAS*/',json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')),encoding='utf-8')
print(len(places), 'entries;',len(ids),'KB ids;',sum('xy' in p for p in places.values()),'anchors;',len(data['routes']),'routes')
