#!/usr/bin/env python3
"""Prints a one-line-per-test summary of results/results.json."""
import json, sys
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'results/results.json'))
def walk(s):
    for sp in s.get('specs', []):
        for t in sp['tests']:
            r = t['results'][-1]
            err = (r.get('error', {}).get('message', '') or '').replace('\x1b', '')
            err = ' '.join(l for l in err.split('\n') if l.strip() and 'Call log' not in l)[:170]
            print(f"{r['status']:9} {round(r['duration']/1000):3}s {sp['title'][:78]} {('| ' + err) if err else ''}")
    for c in s.get('suites', []): walk(c)
for s in d['suites']: walk(s)
