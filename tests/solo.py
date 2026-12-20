"""Exercise a browser-local journey independently of cloud accounts."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width in (390, 1366):
        page = browser.new_page(viewport={'width': width,'height':844}, reduced_motion="reduce")
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/api/state", lambda route:route.fulfill(json={"deviceOnly":True}))
        page.goto("http://127.0.0.1:3892")
        def click(label):
            page.get_by_text(label,exact=True).first.click()
        click("Start your journey")
        page.locator('[name=handle]').fill("Explorer")
        click("Start solo journey")
        click("Mission 01 · The festival favor")
        page.locator(".choice").first.click()
        page.get_by_text("Call in the robotics crew’s favor",exact=False).wait_for()
        page.reload()
        page.locator(".choice").last.click()
        page.get_by_text("+120 XP",exact=True).wait_for()
        click("Save reflection")
        click("Your journey")
        page.get_by_text("Campus ally",exact=False).first.wait_for()
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        assert not errors,errors
        print("Solo journey passed",width)
