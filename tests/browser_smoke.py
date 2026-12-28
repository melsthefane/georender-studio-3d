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
            page.locator("#paperPreset").wait_for(state="attached", timeout=15000)
            assert page.locator("#alignReset").count() == 1
            assert not errors, errors
            page.locator("#guideOpen").click()
            page.locator("#beginnerGuide").wait_for(state="visible")
            for _ in range(5):
                page.locator("#guideNext").click()
            assert "Salve e compartilhe" in page.locator("#guideContent").inner_text()
            page.locator("#guideDemo").click()
            page.locator("#beginnerGuide").wait_for(state="hidden")
            page.locator("#demo").evaluate("(el) => el.click()")
            page.wait_for_function("!document.getElementById('export').disabled")
            for style in ["atlas","golden","mono","block","geology","paper","pastel","night"]:
                page.locator("#sceneStyle").evaluate("(el, v) => {el.value=v; el.dispatchEvent(new Event('change'))}", style)
                page.wait_for_timeout(80)
            page.locator("#view2").evaluate("(el) => el.click()")
            for product in ["slope","aspect","height"]:
                page.locator("#product").evaluate("(el, v) => {el.value=v; el.dispatchEvent(new Event('change'))}", product)
                page.wait_for_timeout(80)
            page.locator("#contours").evaluate("(el) => {el.checked=true; el.dispatchEvent(new Event('input'))}")
            page.locator("#profile").evaluate("(el) => el.click()")
            page.wait_for_timeout(100)
            scene = page.locator("#scene")
            box = scene.bounding_box()
            for fraction in [0.45, 0.55]:
                page.mouse.click(box["x"]+box["width"]*fraction, box["y"]+box["height"]*fraction)
            page.locator("#profileResult").wait_for(state="attached")
            assert not page.locator("#profileResult").evaluate("(el) => el.hidden")
            page.locator("#layout").evaluate("(el) => {el.checked=true}")
            with page.expect_download() as map_download:
                page.locator("#export").evaluate("(el) => el.click()")
            assert map_download.value.suggested_filename.endswith(".png")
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
            # Verify real raster import using a deterministic georeferenced fixture.
            import tempfile
            import numpy as np
            import rasterio
            from rasterio.transform import from_origin
            from PIL import Image
            with tempfile.TemporaryDirectory() as tmp:
                dem = os.path.join(tmp, "dem.tif")
                png = os.path.join(tmp, "texture.png")
                pgw = os.path.join(tmp, "texture.pgw")
                with rasterio.open(dem, "w", driver="GTiff", width=32, height=48, count=1, dtype="float32", crs="EPSG:32723", transform=from_origin(600000, 7800000, 30, 30)) as ds:
                    ds.write(np.arange(1536, dtype="float32").reshape(48,32)+600, 1)
                Image.new("RGBA", (32,48), (80,140,90,255)).save(png)
                with open(pgw,"w") as f:
                    f.write("30\n0\n0\n-30\n600015\n7799985\n")
                page.locator("[name=dem]").set_input_files(dem)
                page.locator("[name=texture]").set_input_files(png)
                page.locator("#world").set_input_files(pgw)
                page.locator("#textureCRS").evaluate("(el) => {el.value='32723';el.dispatchEvent(new Event('change'))}")
                assert page.locator("[name=assume_extent]").is_disabled()
                page.locator("#process").evaluate("(el) => el.click()")
                page.wait_for_function("document.getElementById('alignResult').textContent.includes('Importação concluída')")
                assert "100.0%" in page.locator("#alignResult").inner_text()
                page.locator("#alignX").evaluate("(el) => {el.value=10;el.dispatchEvent(new Event('input'))}")
                page.locator("#alignReset").evaluate("(el) => el.click()")
                assert page.locator("#alignX").input_value() == "0"
                assert not errors, errors
            page.close()
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=15)
