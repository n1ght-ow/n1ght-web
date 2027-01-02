"""Validate camera plans, WebGL samples, image integrity and pixel diffs."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

import re
import subprocess
try:
    from PIL import Image, ImageChops, ImageStat
except ImportError:
    Image = ImageChops = ImageStat = None  # type: ignore[assignment]

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (
    ROUND,
    VIEWS_DIR,
    VIEWPORT,
    angle_between_views,
    digest,
    load_plan_meta,
    load_views,
    pose_signature,
    source_revision,
)

RINGS = {2.5: (12, 0), 15: (12, 15), 30: (8, 0), 45: (8, 22.5), 60: (4, 0), 75: (4, 45), 90: (1, 0)}
CANVAS = {'width': 1060, 'height': 836}
MACRO_IDS = {'M-front', 'M-right', 'M-back', 'M-left', 'M-iso-fr', 'M-iso-br', 'M-iso-bl', 'M-iso-fl', 'M-top', 'M-low'}


def check_plan(landmark, plan):
    meta = load_plan_meta(landmark)
    schema = int(meta.get('schema', 2))
    errors = []
    if schema == 3:
        macro = [v for v in plan if v['kind'] == 'macro']
        detail = [v for v in plan if v['kind'] == 'detail']
        if len(macro) != 10 or {v['id'] for v in macro} != MACRO_IDS:
            errors.append(f'macro views incomplete: {sorted(v["id"] for v in macro)}')
        if len(detail) < 2:
            errors.append(f'detail views too few: {len(detail)} < 2')
        if len({digest(pose_signature(v)) for v in plan}) != len(plan):
            errors.append('Repeated camera pose')
        return errors

    # Legacy schema 2 (169-view matrix)
    counts = Counter(v['kind'] for v in plan)
    for kind, expected in [('panorama', 49), ('local-mid', 24), ('local-close', 96)]:
        if counts[kind] != expected:
            errors.append(f'{kind}: {counts[kind]} != {expected}')
    actual = {(v['elevationDeg'], v['azimuthDeg']) for v in plan if v['kind'] == 'panorama'}
    expected = {(el, offset + i * 360 / n) for el, (n, offset) in RINGS.items() for i in range(n)}
    if actual != expected:
        errors.append('Panorama grid incomplete or duplicated')
    mid = {v['id'] for v in plan if v['kind'] == 'local-mid'}
    if mid != {f'L-mid-{band}-a{az:03}' for band in ('base', 'facade', 'crown') for az in range(0, 360, 45)}:
        errors.append('Regional coverage incomplete')
    groups = defaultdict(list)
    for v in plan:
        if v['kind'] == 'local-close':
            groups[v['feature']].append(v)
    if len(groups) != 32 or any('hot-' + h['id'] not in groups for h in meta['hotspots']):
        errors.append('Missing detail groups or hotspots')
    for key, group in groups.items():
        if {v['id'] for v in group} != {f'L-close-{key}-{suffix}' for suffix in 'abc'} or len(group) != 3:
            errors.append(f'{key}: incomplete A/B/C views')
        if len({tuple(v['target']) for v in group}) != 1 or any(not v.get('purpose') for v in group):
            errors.append(f'{key}: missing purpose or inconsistent target')
        if any(angle_between_views(a, b) < 18 for a, b in combinations(group, 2)):
            errors.append(f'{key}: angle separation below 18 degrees')
    if len({digest(pose_signature(v)) for v in plan}) != len(plan):
        errors.append('Repeated camera pose')
    return errors


def check_record(landmark, phase, view, record, errors, warnings, plan_schema=2):
    vid = view['id']
    prefix = f'{phase}/{vid}'
    if record.get('status') != 'ok' or any(record.get(key) != value for key, value in view.items()):
        errors.append(f'{prefix}: missing or differs from locked plan')
        return False
    sample = record.get('sample', {})
    expected_mode = {'white': 'maquette', 'iter-white': 'maquette', 'wireframe': 'wireframe'}.get(phase, 'standard')
    expected = {
        'id': landmark,
        'poseId': vid,
        'width': CANVAS['width'],
        'height': CANVAS['height'],
        'displayMode': expected_mode,
        'lightingMood': phase if phase in ('golden', 'night') else 'day',
        'explodeAmount': int(phase == 'explode'),
        'viewOffset': None,
        'shadowUpdate': False,
    }
    if any(sample.get(k) != value for k, value in expected.items()) or not sample.get('calls') or not sample.get('triangles'):
        errors.append(f'{prefix}: incorrect render state')
    for key, target in [('position', view['eye']), ('target', view['target']), ('up', view.get('up', [0, 1, 0]))]:
        values = sample.get(key, [])
        if len(values) != 3 or not math.dist(values, target) < 1e-5:
            errors.append(f'{prefix}: camera {key} mismatch')
    if sample.get('fov') != view['fovDeg'] or not 0 < sample.get('near', 0) < math.dist(view['eye'], view['target']) < sample.get('far', 0):
        errors.append(f'{prefix}: lens or clipping planes invalid')
    path = ROUND / landmark / phase / 'shots' / f'{vid}.png'
    if record.get('screenshot') != path.relative_to(ROUND).as_posix() or not path.is_file():
        errors.append(f'{prefix}: missing or misplaced PNG')
        return False
    data = path.read_bytes()
    if len(data) != record.get('bytes') or hashlib.sha256(data).hexdigest() != record.get('sha256'):
        errors.append(f'{prefix}: image integrity failure')
        return False
    pixels = record.get('pixels', {})
    bounds = pixels.get('bounds')
    if pixels.get('blank', True) or not bounds or [pixels.get('width'), pixels.get('height')] != list(CANVAS.values()):
        errors.append(f'{prefix}: blank, transparent or wrong size')
        return False
    if view['kind'] == 'panorama' and phase in ('before', 'after'):
        left, top, right, bottom = bounds
        if min(left, top, CANVAS['width'] - right, CANVAS['height'] - bottom) < 4:
            errors.append(f'{prefix}: panorama touches frame edge')
    # Only emit legacy obstruction warnings for schema 2 matrices.
    if plan_schema == 2 and view['kind'] in ('local-close', 'local-extra'):
        hit = sample.get('hit')
        if not hit:
            warnings.append(f'{prefix}: centre ray misses model, inspect original')
        elif hit['distance'] < .55 * math.dist(view['eye'], view['target']):
            warnings.append(f'{prefix}: possible foreground obstruction ({hit["part"]})')
        elif view.get('part') and hit['part'] != view['part']:
            warnings.append(f'{prefix}: expected {view["part"]}, first hit {hit["part"]}')
    return True


def verify_phase(landmark, phase, plan):
    meta = load_plan_meta(landmark)
    plan_schema = int(meta.get('schema', 2))
    path = ROUND / landmark / phase / 'manifest.json'
    errors, warnings, valid = [], [], {}
    result = {'errors': errors, 'warnings': warnings, 'valid': valid, 'manifest': {}}
    if not path.is_file():
        errors.append(f'{phase}: manifest missing')
        return result
    manifest = json.loads(path.read_text(encoding='utf-8'))
    result['manifest'] = manifest
    identity = manifest.get('identity', {})
    if (manifest.get('schema') != 2 or manifest.get('landmark') != landmark or manifest.get('phase') != phase
            or identity.get('phase') != phase or identity.get('plan') != digest(plan) or not identity.get('revision')
            or manifest.get('viewport') != VIEWPORT or manifest.get('canvas') != CANVAS or manifest.get('deviceScaleFactor') != 1):
        errors.append(f'{phase}: wrong capture identity, plan or viewport')
    if manifest.get('failed') or manifest.get('errors'):
        errors.append(f'{phase}: capture or browser errors')
    rows = manifest['views']
    records = {r['id']: r for r in rows}
    if len(records) != len(rows) or set(records) != {v['id'] for v in plan} or any(manifest.get(k) != len(plan) for k in ('planned', 'captured')):
        errors.append(f'{phase}: incomplete, duplicate or unexpected camera IDs')
    hashes = {}
    for view in plan:
        record = records.get(view['id'])
        if record and check_record(landmark, phase, view, record, errors, warnings, plan_schema=plan_schema):
            image = record['sha256']
            if image in hashes:
                errors.append(f'{phase}: repeated image {hashes[image]} / {view["id"]}')
            hashes[image] = view['id']
            valid[view['id']] = record
    return result


def image_diff_pct(path_a: Path, path_b: Path) -> float:
    if Image is not None:
        with Image.open(path_a) as im_a, Image.open(path_b) as im_b:
            rgb_a = im_a.convert('RGB')
            rgb_b = im_b.convert('RGB')
            if rgb_a.size != rgb_b.size:
                return 100.0
            diff = ImageChops.difference(rgb_a, rgb_b)
            mean_val = sum(ImageStat.Stat(diff).mean) / 3.0
            return round((mean_val / 255.0) * 100.0, 2)
    proc = subprocess.run(
        ['compare', '-metric', 'MAE', str(path_a), str(path_b), 'null:'],
        capture_output=True,
        text=True,
    )
    out = (proc.stderr or proc.stdout or '').strip()
    m = re.search(r'\(([0-9.eE+-]+)\)', out)
    if m:
        return round(float(m.group(1)) * 100.0, 2)
    return 100.0


def verify(landmark, allow_missing_before=False):
    meta = load_plan_meta(landmark)
    plan_schema = int(meta.get('schema', 2))
    plan = load_views(landmark)
    errors = check_plan(landmark, plan)
    after = verify_phase(landmark, 'after', plan)
    before_exists = (ROUND / landmark / 'before' / 'manifest.json').is_file()
    before = verify_phase(landmark, 'before', plan) if (before_exists or not allow_missing_before) else {'errors': [], 'warnings': [], 'valid': {}, 'manifest': {}}
    errors.extend(before['errors'] + after['errors'])
    warnings = before['warnings'] + after['warnings']

    b, a = before['valid'], after['valid']
    if before_exists:
        ids = sorted(b.keys() & a.keys())
        for vid in ids:
            if any(b[vid]['sample'][k] != a[vid]['sample'][k] for k in ('near', 'far', 'direction')):
                errors.append(f'{vid}: actual camera changed')
        bm, am = before['manifest'], after['manifest']
        if bm and am:
            if any(bm[key] != am[key] for key in ('browser', 'url', 'viewport', 'canvas', 'deviceScaleFactor')):
                errors.append('Capture environment differs')
    else:
        ids = sorted(a.keys())
        am = after['manifest']

    if am and am['identity']['revision'] != source_revision():
        errors.append('After capture is stale for current sources')

    diff_by_view = {}
    unchanged = []
    changed = []
    if before_exists:
        for vid in ids:
            if b[vid]['sha256'] == a[vid]['sha256']:
                pct = 0.0
            else:
                pct = image_diff_pct(ROUND / b[vid]['screenshot'], ROUND / a[vid]['screenshot'])
            diff_by_view[vid] = pct
            if pct >= 0.3:
                changed.append(vid)
            else:
                unchanged.append(vid)

    return {
        'landmark': landmark,
        'planSchema': plan_schema,
        'ok': not errors,
        'planned': len(plan),
        'pairs': len(ids) if before_exists else 0,
        'changedViews': changed,
        'unchanged': unchanged,
        'diffByView': diff_by_view,
        'images': digest({vid: ([b[vid]['sha256'], a[vid]['sha256']] if before_exists else [a[vid]['sha256']]) for vid in ids}),
        'errors': errors,
        'warnings': warnings,
        'plan': digest(plan),
        'revisions': {
            'before': before['manifest'].get('identity', {}).get('revision') if before_exists else None,
            'after': after['manifest'].get('identity', {}).get('revision'),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--landmark', required=True)
    parser.add_argument('--plan-only', action='store_true')
    parser.add_argument('--before-only', action='store_true')
    parser.add_argument('--after-only', action='store_true')
    args = parser.parse_args()
    plan = load_views(args.landmark)
    if args.plan_only or args.before_only:
        errors = check_plan(args.landmark, plan)
        if args.before_only:
            errors.extend(verify_phase(args.landmark, 'before', plan)['errors'])
        print(args.landmark, len(plan), errors[:8])
        return int(bool(errors))
    result = verify(args.landmark, allow_missing_before=args.after_only)
    out = ROUND / args.landmark / 'verification.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({
        'landmark': result['landmark'],
        'planSchema': result['planSchema'],
        'ok': result['ok'],
        'planned': result['planned'],
        'pairs': result['pairs'],
        'changedViews': len(result['changedViews']),
        'unchanged': len(result['unchanged']),
        'warnings': len(result['warnings']),
        'errors': result['errors'][:8],
    }, ensure_ascii=False))
    return int(not result['ok'])


if __name__ == '__main__':
    sys.exit(main())
