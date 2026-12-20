"""Run after npm run build. Set QUEST_URL to exercise a deployed guest site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from threading import Thread
from playwright.sync_api import sync_playwright

class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

url = os.getenv("QUEST_URL")
if not url:
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for mode, width, hours in [("School",390,10),("College",768,8),("Advanced",1366,6)]:
        page = browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        if not url:
            page.route("**/api/state",lambda route:route.fulfill(json={"deviceOnly":True}))
        page.goto(url or f"http://127.0.0.1:{server.server_port}",wait_until="domcontentloaded")
        page.set_default_timeout(10000)
        def click(label):
            page.get_by_text(label, exact=True).first.click()
        def missions():
            if page.locator(".burger").is_visible():
                page.locator(".burger").click()
            click("Missions")
        def save():
            return page.evaluate("JSON.parse(localStorage.getItem('rq:solo:1'))")
        click("Start your journey")
        page.locator("[name=handle]").fill("Explorer")
        page.locator("[name=mode]").select_option(mode)
        click("Start solo journey")
        click("Mission 01 · The festival favor")
        assert save()["run"]["hours"]==hours
        page.locator(".choice").first.click()
        page.reload(wait_until="domcontentloaded")
        page.locator(".choice").last.click()
        click("Save reflection")
        assert save()["p"]["xp"]==120
        missions()
        for level in ("School","College","Advanced"):
            click(level)
            assert page.locator("article.panel").count()==10
        click("All")
        titles=page.locator("article h3").all_text_contents()
        assert len(set(titles))==30
        for i,title in enumerate(titles):
            if title=="The festival favor":
                continue
            def start():
                page.locator("article").filter(has=page.get_by_text(title,exact=True)).locator("button").click()
            start()
            if page.get_by_text("Save venture",exact=True).count():
                for j,field in enumerate(page.locator("form input").all()):
                    field.fill("50" if j==5 else "Student workshop")
                click("Save venture")
                start()
            page.locator(".choice").nth(i%2).click()
            page.locator(".choice").nth((i//2)%2).click()
            page.locator(".win").wait_for()
            assert page.evaluate("document.body.scrollWidth<=innerWidth"),title
            missions()
        data=save()
        assert len(data["scores"])==30 and data["p"]["xp"]==sum(data["scores"].values())
        assert {"World Explorer","Creative Thinker","Ethical Decision Maker","Truth Hunter","Builder","Negotiator","Critical Thinker"} <= set(data["badges"])
        assert not errors,errors
        print(mode, width, "30 completed",data["p"]["xp"],"XP",len(data["badges"]),"badges",flush=True)
        page.close()
