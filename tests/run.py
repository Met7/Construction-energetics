"""Runs tests.html in headless Chrome (or Edge) and prints the results.

    python tests/run.py                  run the tests
    python tests/run.py --update-totals  also store the sample project totals in tests/sample-totals.json
                                         (after a data correction that is meant to change them)
    python tests/run.py --update-studies also record new studies in tests/published-studies.json, and the
                                         changes that data/migrations.json covers (see CONTRIBUTING.md)

The tests can also be run by hand: start a server in the project folder (python -m http.server)
and open http://localhost:8000/tests.html in a browser.

Environment: CHROME = path to the browser, CHROME_FLAGS = extra browser options (used on GitHub, see
.github/workflows/tests.yml).

Exit code 0 = all passed, 1 = failures, 2 = the tests could not run.
"""
import functools
import html
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOTALS_FILE = os.path.join(ROOT, "tests", "sample-totals.json")
STUDIES_FILE = os.path.join(ROOT, "tests", "published-studies.json")

BROWSERS = [
    os.environ.get("CHROME", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "chromium", "chromium-browser", "chrome", "msedge",
]


def find_browser():
    for candidate in BROWSERS:
        if not candidate:
            continue
        if os.path.isfile(candidate):
            return candidate
        found = shutil.which(candidate)
        if found:
            return found
    return None


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".json": "application/json", ".csv": "text/csv"}

    def log_message(self, *args):
        pass


def main():
    # test names may contain characters a Windows console cannot show otherwise
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    update_totals = "--update-totals" in sys.argv[1:]
    update_studies = "--update-studies" in sys.argv[1:]
    browser = find_browser()
    if not browser:
        print("Chrome or Edge not found. Set the CHROME environment variable to its path.")
        return 2

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=ROOT))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profile = tempfile.mkdtemp(prefix="ce-tests-")  # a fresh profile: the user's browser data is not touched
    try:
        command = [browser, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
                   "--user-data-dir=" + profile, "--virtual-time-budget=120000", "--dump-dom",
                   f"http://127.0.0.1:{port}/tests.html"]
        # extra browser options, e.g. CHROME_FLAGS=--no-sandbox on a CI server
        command[1:1] = os.environ.get("CHROME_FLAGS", "").split()
        try:
            dom = subprocess.run(command, capture_output=True, timeout=300).stdout.decode("utf-8", "replace")
        except subprocess.TimeoutExpired:
            print("The browser did not finish in 5 minutes.")
            return 2
    finally:
        server.shutdown()
        shutil.rmtree(profile, ignore_errors=True)

    match = re.search(r'<pre id="report">(.*?)</pre>', dom, re.S)
    report = html.unescape(match.group(1)) if match else ""
    if "RESULT:" not in report:
        print("The tests did not finish. Open tests.html in a browser to see why.")
        return 2

    totals_line = re.search(r"^SAMPLE_TOTALS (.*)$", report, re.M)
    studies_line = re.search(r"^PUBLISHED_STUDIES (.*)$", report, re.M)
    print(re.sub(r"^(SAMPLE_TOTALS|PUBLISHED_STUDIES) .*\n?", "", report, flags=re.M).strip())

    if update_studies and studies_line:
        studies = json.loads(studies_line.group(1))
        if studies:
            with open(STUDIES_FILE, "w", encoding="utf-8", newline="\n") as f:
                json.dump(dict(sorted(studies.items())), f, indent=2, ensure_ascii=False)
                f.write("\n")
            print(f"\nRecorded {len(studies)} studies in tests/published-studies.json.")

    if update_totals and totals_line:
        totals = json.loads(totals_line.group(1))
        if totals:
            with open(TOTALS_FILE, "w", encoding="utf-8", newline="\n") as f:
                json.dump(totals, f, indent=2, ensure_ascii=False)
                f.write("\n")
            print(f"\nStored the totals of {len(totals)} sample projects in tests/sample-totals.json.")

    return 0 if "RESULT: PASS" in report else 1


if __name__ == "__main__":
    sys.exit(main())
