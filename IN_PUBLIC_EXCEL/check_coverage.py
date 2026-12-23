#!/usr/bin/env python3
"""Checks that every case of test_cases.json has a test in a *.spec.ts file of this folder.

Usage: python3 check_coverage.py      (prints the missing ids; exit code 1 when there are any)
A case counts as covered when its id stands in quotes in a spec: title('TC_PAR_01'), { id: 'TC_PAR_02' } or notAutomated('TC_PAR_03', ...).
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# A case id in quotes. Matches 'TC_PAR_01'. Does not match TC_PAR_01 in a comment without quotes.
QUOTED_ID = re.compile(r"'(TC_[A-Z]+_\d+)'")
# The id of a case listed as not automated. Matches notAutomated('TC_PAR_03'.
NOT_AUTOMATED = re.compile(r"notAutomated\('(TC_[A-Z]+_\d+)'")


def main():
    cases = json.loads((HERE / "test_cases.json").read_text(encoding="utf-8"))
    expected = {case["id"] for case in cases}
    found = set()
    without_test = set()
    for spec in sorted(HERE.glob("*.spec.ts")):
        text = spec.read_text(encoding="utf-8")
        found.update(QUOTED_ID.findall(text))
        without_test.update(NOT_AUTOMATED.findall(text))
    missing = sorted(expected - found)
    unknown = sorted(found - expected)
    print(f"{len(expected)} cases: {len(expected & found) - len(without_test)} automated, "
          f"{len(without_test)} listed with a reason, {len(missing)} missing, {len(unknown)} unknown ids")
    for case_id in missing:
        print(f"missing: {case_id}")
    for case_id in unknown:
        print(f"unknown: {case_id}")
    return 1 if missing or unknown else 0


if __name__ == "__main__":
    sys.exit(main())
