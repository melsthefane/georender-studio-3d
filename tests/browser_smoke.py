import os
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

env = dict(os.environ, GEORENDER_HOSTED_DEMO="1")
server = subprocess.Popen([sys.executable, "-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", "8765"], env=env)
try:
    for _ in range(60):
        try:
            urllib.request.urlopen("http://127.0.0.1:8765/healthz", timeout=1).close()
            break
        except OSError:
            time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for viewport in [{"width":1280,"height":800},{"width":390,"height":844}]:
            page = browser.new_page(viewport=viewport, accept_downloads=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto("http://127.0.0.1:8765/", wait_until="domcontentloaded")
            page.locator("#paperPreset").wait_for(state="attached")
            page.get_by_role("button", name="Social Studio", exact=True).click()
            page.locator("#socialMode").select_option("detail")
            page.locator("#socialCount").fill("2")
            page.locator("#socialGenerate").click()
            page.locator("#socialDownloads a").nth(1).wait_for()
            assert page.locator("#socialDownloads a").count() == 2
            with page.expect_download() as download:
                page.locator("#socialDownloads a").first.click()
            assert download.value.suggested_filename == "georender-01.png"
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=15)
