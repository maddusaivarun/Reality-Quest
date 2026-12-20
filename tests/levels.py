"""Run after npm run build. Set QUEST_URL to exercise a deployed guest site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os, json
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Static(SimpleHTTPRequestHandler):
    def end_headers(self):
        if policy:
            self.send_header("Content-Security-Policy",policy)
        super().end_headers()

    def log_message(self, *args):
        pass

url = os.getenv("QUEST_URL")
if not url:
    config = Path(".vercel/output/config.json")
    policy = None
    if config.exists():
        routes = json.loads(config.read_text())["routes"]
        policy = next(route["headers"]["Content-Security-Policy"] for route in routes
                      if "Content-Security-Policy" in route.get("headers", {}))
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for mode, width, hours in [("School",390,10),("College",768,8),("Advanced",1366,6)]:
        if os.getenv("MODE",mode)!=mode:continue
        page = browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda msg:errors.append(msg.text[:300]) if msg.type=="error" else None)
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
        assert not errors,errors
        for level in ("School","College","Advanced"):
            click(level)
            assert page.locator("article.panel").count()==35
        click("All")
        assert page.locator("article.panel").count()==105
        for i in range(104):
            def start():
                available=page.get_by_role("button",name="Start mission",exact=True).first
                available.click()
            start()
            if page.get_by_text("Save venture",exact=True).count():
                for j,field in enumerate(page.locator("form input").all()):
                    field.fill("50" if j==5 else "Student workshop")
                click("Save venture")
                missions()
                start()
            page.locator(".choice").nth(i%2).click()
            page.locator(".choice").nth((i//2)%2).click()
            page.locator(".win").wait_for()
            assert page.evaluate("document.body.scrollWidth<=innerWidth"),i
            missions()
            if i%20==19:print(mode,i+2,"cleared",flush=True)
        data=save()
        assert len(data["scores"])==105 and data["p"]["xp"]==sum(data["scores"].values())+200
        assert data["p"]["xp"]>=20000
        assert {"World Explorer","Creative Thinker","Ethical Decision Maker","Truth Hunter","Builder","Negotiator","Critical Thinker","Reality Legend","All districts mastered"} <= set(data["badges"])
        assert not errors,errors
        print(mode, width, "105 completed",data["p"]["xp"],"XP",len(data["badges"]),"badges",flush=True)
        page.close()
