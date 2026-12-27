"""Build a per-landmark review worksheet and gate independent acceptance."""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

from common import REPO, ROUND, angle_between_views, digest, load_views, source_revision
from verify import check_plan, verify, verify_phase

sys.path.insert(0, str(REPO / 'artifacts/landmarks/research'))
from validate_verification_20261223 import landmark_ids, load_ledger

BLOCKED = {'仅有摘要或失效来源', '链接与所引编号不符', '主链接未直读', '缺单位或测量基准'}


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def comparison_images(folder, value):
    """Resolve the real-photo/before/after comparison sheet(s) cited by a review."""
    values = [value] if isinstance(value, str) else value
    if not isinstance(values, list):
        return []
    images = []
    for item in values:
        if not isinstance(item, str) or not item.strip():
            continue
        candidate = Path(item)
        options = [candidate] if candidate.is_absolute() else [folder / candidate, REPO / candidate]
        for option in options:
            resolved = option.resolve()
            if resolved.is_file() and resolved.suffix.lower() in {'.jpg', '.jpeg', '.png', '.webp'}:
                images.append(resolved)
                break
    return images


def needs_decision(row):
    return row['relation_to_existing'] in ('修正', '冲突') or bool(BLOCKED.intersection(row['issues']))


def init(landmark, ledger, plan):
    folder = ROUND / landmark
    path = folder / 'decisions.json'
    if path.exists():
        raise ValueError(f'{path} already exists; preserve it or start a new round')
    decisions = {}
    for key, row in ledger.items():
        if needs_decision(row):
            decisions[key] = {'fingerprint': row['fingerprint'], 'component': row['component_id'], 'metric': row['metric'],
                              'issues': row['issues'], 'action': 'pending', 'reason': ''}
    save(folder / 'claims.json', ledger)
    save(path, {'landmark': landmark, 'plan': digest(plan), 'period': '', 'scope': '', 'datum': '', 'builder': '',
                'author': '', 'decisions': decisions})
    print(f'{landmark}: {len(ledger)} claims, {len(decisions)} required decisions; {path}')


def check_decisions(landmark, data, ledger, plan, errors):
    if data.get('landmark') != landmark or data.get('plan') != digest(plan):
        errors.append('Incorrect building or camera plan')
    for key in ('period', 'scope', 'datum', 'author', 'builder'):
        if not isinstance(data.get(key), str) or not data[key].strip():
            errors.append(f'Missing {key}')
    builder = data.get('builder', '')
    if Path(builder).name != builder or not builder.endswith('.ts') or not (REPO / 'src/components/landmarks' / builder).is_file():
        errors.append('Builder must be the actual source filename')
    decisions = data.get('decisions', {})
    views = {v['id']: v for v in plan}
    for key, row in ledger.items():
        if needs_decision(row) and key not in decisions:
            errors.append(f'{key}: missing decision')
    for key, item in decisions.items():
        row = ledger.get(key)
        if not row or item.get('fingerprint') != row['fingerprint']:
            errors.append(f'{key}: missing or changed source row')
            continue
        if item.get('component') != row['component_id'] or item.get('metric') != row['metric']:
            errors.append(f'{key}: wrong component or metric')
        action = item.get('action')
        if action not in ('change', 'keep', 'defer') or not item.get('reason', '').strip():
            errors.append(f'{key}: pending decision or missing reason')
            continue
        if action == 'defer':
            if not item.get('needed', '').strip():
                errors.append(f'{key}: specify what evidence or work is needed')
            continue
        if row['status'] == '未确认' or BLOCKED.intersection(row['issues']) or not row['direct']:
            errors.append(f'{key}: cannot use this evidence for a factual decision')
        if row['relation_to_existing'] == '冲突' and not item.get('resolution', '').strip():
            errors.append(f'{key}: choose a documented period and measurement basis')
        if row['status'] == '估算' and any(not item.get(k) for k in ('method', 'uncertainty')):
            errors.append(f'{key}: missing estimate method or uncertainty')
        if item.get('source') not in row['direct'] or not item.get('locator'):
            errors.append(f'{key}: select the direct source and precise locator')
        for field in ('part', 'before', 'target', 'measurement', 'tolerance'):
            if not str(item.get(field, '')).strip():
                errors.append(f'{key}: missing {field}')
        ids = item.get('views', [])
        if len(set(ids)) < 2 or any(vid not in views for vid in ids):
            errors.append(f'{key}: need two known camera IDs')
            continue
        cameras = [views[vid] for vid in ids if views[vid]['kind'] in ('local-close', 'local-extra')]
        if not any(angle_between_views(a, b) >= 18 for a in cameras for b in cameras):
            errors.append(f'{key}: need two local views with distinct angles')
        if action == 'change':
            test = item.get('test', {})
            path = (REPO / test.get('file', '')).resolve()
            if (not re.fullmatch(r'src/components/landmarks/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.test\.ts', test.get('file', ''))
                    or not path.is_relative_to(REPO / 'src/components/landmarks')
                    or not path.is_file() or not test.get('name') or test['name'] not in path.read_text(encoding='utf-8')):
                errors.append(f'{key}: test file and exact test name required')
            reference = item.get('reference', {})
            if not isinstance(reference, dict) or not all(reference.get(k) for k in ('url', 'period', 'direction', 'anchors', 'limits')):
                errors.append(f'{key}: record reference photo or drawing, period, direction, registration and limits')
            elif not reference['url'].startswith(('https://', 'http://')):
                errors.append(f'{key}: reference must point to the original source')
        if row['metric'] in ('尺寸', '数量'):
            numbers = [item.get(k) for k in ('before', 'target', 'tolerance')]
            if not all(type(n) in (float, int) and math.isfinite(n) for n in numbers) or numbers[2] < 0:
                errors.append(f'{key}: numeric values and a nonnegative tolerance required')
            elif row['metric'] == '数量' and row['status'] == '已证实' and numbers[2] != 0:
                errors.append(f'{key}: a confirmed count must match exactly')
            elif action == 'keep' and abs(numbers[0] - numbers[1]) > numbers[2]:
                errors.append(f'{key}: retained value outside tolerance')
    return decisions


def run_tests(landmark, decisions):
    """Run the linked cases, recording actual pass lines and test versions."""
    files = sorted({d['test']['file'] for d in decisions.values() if d['action'] == 'change'})
    if not files:
        raise ValueError('No changed claims to test')
    runner = shutil.which('npx.cmd' if os.name == 'nt' else 'npx')
    if not runner:
        raise ValueError('npx unavailable')
    hashes = {file: digest((REPO / file).read_text(encoding='utf-8')) for file in files}
    revision = source_revision()
    passed = {}
    for file in files:
        process = subprocess.run([runner, '--yes', 'tsx', '--test', '--test-reporter=tap', file], cwd=REPO,
                                 capture_output=True, encoding='utf-8', check=False)
        if process.returncode or re.search(r'# (?:skipped|todo|cancelled) [1-9]', process.stdout):
            raise ValueError(f'{file} failed: {process.stdout[-800:]} {process.stderr[-400:]}')
        passed[file] = re.findall(r'^ok \d+ - (.*)$', process.stdout, re.M)
    if revision != source_revision():
        raise ValueError('Source changed during testing')
    save(ROUND / landmark / 'tests.json', {'revision': revision, 'files': hashes, 'passed': passed})


def inspection_template(landmark, data, decisions, result, plan):
    path = ROUND / landmark / 'review.json'
    if path.exists():
        raise ValueError(f'{path} already exists; preserve the earlier review')
    save(path, {'reviewer': '', 'independentObservation': '', 'controls': '', 'performance': '',
                'decisionDigest': digest(data), 'captureDigest': digest(result), 'verdict': 'pending', 'openDefects': [],
                'checked': {key: '' for key in decisions}, 'inspected': {v['id']: '' for v in plan},
                'warnings': {warning: '' for warning in result['warnings']}, 'replacements': {},
                'comparisons': {key: '' for key, item in decisions.items() if item.get('action') == 'change'}})


def check_review(landmark, data, decisions, result, plan, errors):
    folder = ROUND / landmark
    path = folder / 'review.json'
    if not path.exists():
        errors.append('Independent review missing')
        return
    review = read(path)
    if not review.get('reviewer', '').strip() or review['reviewer'].strip().casefold() == data.get('author', '').strip().casefold():
        errors.append('Reviewer must be independent')
    if review.get('decisionDigest') != digest(data) or review.get('captureDigest') != digest(result):
        errors.append('Review predates the current decisions or capture')
    if not all(str(review.get(k, '')).strip() for k in ('independentObservation', 'controls', 'performance')):
        errors.append('Missing independent observation, controls or performance record')
    if review.get('verdict') != 'accepted' or review.get('openDefects') != []:
        errors.append('Unresolved defects or missing acceptance')
    checked = review.get('checked', {})
    tests = read(folder / 'tests.json') if (folder / 'tests.json').is_file() else {}
    ledger, _, _ = load_ledger(landmark, errors)
    for key, item in decisions.items():
        if not checked.get(key, '').strip():
            errors.append(f'{key}: missing independent conclusion')
        if item.get('action') == 'change':
            test = item.get('test', {})
            file = test.get('file', '')
            if (tests.get('revision') != result['revisions']['after'] or test.get('name') not in tests.get('passed', {}).get(file, [])
                    or tests.get('files', {}).get(file) != digest((REPO / file).read_text(encoding='utf-8'))):
                errors.append(f'{key}: linked test has no current passing run')
            if ledger[key]['metric'] in ('尺寸', '数量'):
                value = item.get('after')
                if type(value) not in (float, int) or not math.isfinite(value) or abs(value - item['target']) > item['tolerance']:
                    errors.append(f'{key}: measured result outside tolerance')
            elif not item.get('after'):
                errors.append(f'{key}: missing measured result')
            if all(vid in result['unchanged'] for vid in item.get('views', [])):
                errors.append(f'{key}: all cited views are unchanged')
    comparisons = review.get('comparisons', {})
    for key, item in decisions.items():
        if item.get('action') == 'change' and not comparison_images(folder, comparisons.get(key)):
            errors.append(f'{key}: missing reference/before/after comparison image')
    inspected = review.get('inspected', {})
    for view in plan:
        if not inspected.get(view['id'], '').strip():
            errors.append(f'{view["id"]}: missing visual review')
    for warning in result['warnings']:
        if not review.get('warnings', {}).get(warning, '').strip():
            errors.append(f'Unresolved warning: {warning}')
    # A camera behind a solid surface cannot establish the intended detail.
    # Require a paired substitute from the same round, not a waiver string.
    obstructed = {w.split(':', 1)[0].split('/')[1] for w in result['warnings'] if 'possible foreground obstruction' in w}
    flagged = {w.split(':', 1)[0].split('/')[1] for w in result['warnings']}
    local = {v['id']: v for v in plan if v['kind'] in ('local-close', 'local-extra')}
    for vid in sorted(obstructed):
        alternate = review.get('replacements', {}).get(vid)
        if (alternate not in local or alternate in flagged or not inspected.get(alternate, '').strip()
                or angle_between_views(local[vid], local[alternate]) < 18):
            errors.append(f'{vid}: missing unblocked paired replacement')
    if any(item.get('action') == 'change' for item in decisions.values()) and result['revisions']['before'] == result['revisions']['after']:
        errors.append('A repeatability run cannot substantiate a model change')
    for name in ('audit.md', 'result.json'):
        if not (folder / name).is_file() or not (folder / name).stat().st_size:
            errors.append(f'Missing {name}')
    if (folder / 'result.json').is_file():
        report = read(folder / 'result.json')
        if report.get('id') != landmark or report.get('decisionDigest') != digest(data):
            errors.append('Result is for a different building or decision set')
    production = ROUND / 'production-verification.json'
    if not production.exists():
        errors.append('Missing production browser regression')
    else:
        browser = read(production)
        if browser.get('revision') != result['revisions']['after']:
            errors.append('Production browser check is for another revision')
        viewports = browser.get('viewports', {})
        for width in ('1440', '390', '320'):
            viewport = viewports.get(width, {})
            entry = viewport.get('landmarks', {}).get(landmark, {})
            if not entry.get('webglDrawn') or entry.get('overflow') != 0 or viewport.get('errors'):
                errors.append(f'Production browser regression missing or failed at {width}px')
            if width == '1440' and len(set(entry.get('displayModes', {}).values())) != 3:
                errors.append('Missing three distinct desktop display modes')


def evaluate(landmark, stage='accept'):
    folder = ROUND / landmark
    errors = []
    ledger, _, _ = load_ledger(landmark, errors)
    plan = load_views(landmark)
    errors.extend(check_plan(landmark, plan))
    data = read(folder / 'decisions.json')
    decisions = check_decisions(landmark, data, ledger, plan, errors)
    result = None
    if stage == 'prepare':
        baseline = verify_phase(landmark, 'before', plan)
        errors.extend(baseline['errors'])
        if baseline['manifest'] and baseline['manifest']['identity']['revision'] != source_revision():
            errors.append('Baseline does not match current source; prepare before editing')
    elif stage == 'tests':
        if not errors:
            run_tests(landmark, decisions)
    else:
        result = verify(landmark)
        errors.extend(result['errors'])
        if not errors and stage == 'inspect':
            inspection_template(landmark, data, decisions, result, plan)
        elif not errors:
            check_review(landmark, data, decisions, result, plan, errors)
    return {'landmark': landmark, 'stage': stage, 'ok': not errors, 'errors': errors,
            'deferred': [key for key, item in decisions.items() if item.get('action') == 'defer'],
            'decisionDigest': digest(data), 'captureDigest': digest(result) if result else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--landmark', required=True, choices=landmark_ids())
    parser.add_argument('stage', choices=['init', 'prepare', 'tests', 'inspect', 'accept'])
    args = parser.parse_args()
    landmark = args.landmark
    if args.stage == 'init':
        errors = []
        ledger, _, _ = load_ledger(landmark, errors)
        plan = load_views(landmark)
        errors.extend(check_plan(landmark, plan))
        if errors:
            raise ValueError(errors)
        init(landmark, ledger, plan)
        return 0
    result = evaluate(landmark, args.stage)
    save(ROUND / landmark / f'{args.stage}.json', result)
    print(json.dumps({**result, 'errors': result['errors'][:6], 'errorCount': len(result['errors'])}, ensure_ascii=False))
    return int(not result['ok'])


if __name__ == '__main__':
    sys.exit(main())
