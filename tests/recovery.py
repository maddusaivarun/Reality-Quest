"""Guest navigation and local decisions must survive unavailable services."""

import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(
    ("127.0.0.1", 0), partial(Static, directory="dist")
) as server, sync_playwright() as w:
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    browser = w.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    for width in [360, 1366]:
        page = browser.new_page(
            viewport={"width": width, "height": 844}, reduced_motion="reduce"
        )
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/api/state", lambda r: r.fulfill(json={"deviceOnly": True}))
        page.route("**/api/practice", lambda r: r.abort())
        page.route("**/Map-*.js", lambda r: r.abort())
        page.goto(base)

        def click(s):
            page.get_by_text(s, exact=True).first.click()

        click("Explore the world")
        expect(page.get_by_text("3D view unavailable", exact=False)).to_be_visible()
        page.get_by_text("1. Campus", exact=False).first.click()
        click("Preview")
        click("Start your journey")
        page.locator("[name=handle]").fill("Explorer")
        click("Start solo journey")
        click("Mission 01 · The festival favor")
        page.locator(".choice").first.click()
        page.locator(".choice").last.click()
        click("Enter world")
        click("Mission list")
        click("Practice room")
        for name in ["Job interview", "Investor pitch", "Truth Hunter lab"]:
            click(name)
            for i in range(3):
                page.locator(".mission-stage button[aria-pressed]").first.click()
                expect(
                    page.locator(".mission-stage [aria-live] p").first
                ).to_be_visible()
                if i < 2:
                    click("Next challenge")
            click("Return to practice room")
        page.context.set_offline(True)
        click("Dismiss")
        expect(page.get_by_role("alert")).to_have_count(0)
        assert not errors, errors
        print("Recovery passed", width)
        page.close()
    page = browser.new_page()
    page.route("**/assets/index-*.js", lambda r: r.abort())
    page.goto(base)
    expect(page.get_by_role("link", name="Taking too long? Reload")).to_be_visible()
    print("Initial script failure exposes a reload link")
    browser.close()
    server.shutdown()
