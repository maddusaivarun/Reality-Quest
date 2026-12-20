"""Run after npm run build with Playwright Python and CHROMIUM set."""

import os, tempfile, subprocess, time
from urllib.request import urlopen
from urllib.error import URLError
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as d, sync_playwright() as w:
    env = dict(
        os.environ,
        NVIDIA_API_KEY="",
        DB_PATH=d + "/test.db",
        PORT="3891",
        NODE_ENV="test",
        APP_ORIGIN="",
        HOST="127.0.0.1",
    )
    server = subprocess.Popen(["node", "server/index.ts"], env=env)
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError("Test server stopped before becoming ready")
            try:
                with urlopen("http://127.0.0.1:3891/healthz", timeout=1) as health:
                    if health.status == 200:
                        break
            except (URLError, TimeoutError):
                pass
            time.sleep(0.1)
        else:
            raise RuntimeError("Test server failed its readiness check")
        b = w.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"),
            args=["--enable-unsafe-swiftshader"],
        )
        errors = []

        def open_page(width):
            p = b.new_page(
                viewport={"width": width, "height": 844}, reduced_motion="reduce"
            )
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            p.set_default_timeout(15000)
            p.goto("http://127.0.0.1:3891")
            return p

        def click(p, label):
            p.get_by_text(label, exact=True).first.click()

        def nav(p, label):
            if p.locator(".burger").is_visible():
                p.locator(".burger").click()
            click(p, label)

        def fits(p):
            assert p.evaluate("document.body.scrollWidth<=innerWidth")

        def register(p, name):
            click(p, "Start your journey")
            p.locator("[name=handle]").fill(name)
            p.locator("[name=password]").fill("example-testing")
            click(p, "Create account")
            click(p, "Mission 01 · The festival favor")
            p.locator(".choice").first.wait_for()
            fits(p)
            p.locator(".choice").first.click()
            p.get_by_text("Carry the boxes yourself", exact=False).first.wait_for()
            p.reload()
            p.locator(".choice").last.click()
            click(p, "Save reflection")
            p.get_by_text("Reflection saved", exact=False).wait_for()
            click(p, "Enter world")
            p.locator(".map canvas").wait_for()
            fits(p)
            nav(p, "Multiplayer")

        a = open_page(1360)
        click(a, "All missions")
        a.locator(".cards button").first.click()
        click(a, "Help build their robot")
        a.locator(".logo").click()
        register(a, "firstuser")
        a.locator("[name=name]").fill("Foxes")
        click(a, "Create crew")
        code = a.locator("article b").first.inner_text()
        m = open_page(390)
        register(m, "seconduser")
        m.locator("[name=code]").fill(code)
        click(m, "Join crew")
        m.get_by_text("Foxes").wait_for()
        click(m, "Night market crew")
        m.get_by_text("Share clue").wait_for()
        a.reload()

        # Hold each clue request until the UI acknowledges the pending operation.
        def check_pending(route):
            try:
                expect(
                    route.request.frame.page.locator(".choice").first
                ).to_be_disabled()
            finally:
                route.continue_()

        def choose_first(p):
            with p.expect_response(
                lambda r: r.url.endswith("/api/choose") and r.request.method == "POST"
            ) as result:
                p.locator(".choice").first.click()
            assert result.value.ok, result.value.status
            return result.value.json()["run"]

        for p in [a, m]:
            p.route("**/api/choose", check_pending, times=1)
            click(p, "Share clue")
            expect(p.get_by_text("Clue shared", exact=True)).to_be_visible()
            run = choose_first(p)
            if p == a:
                assert run["count"] == 1 and run["voted"] == 0
                expect(p.get_by_text("Vote recorded", exact=True)).to_be_visible()
            else:
                assert run["step"] == 1 and len(run["shared"]) == 2
        for p in [a, m]:
            p.get_by_text("Fund a shared stand", exact=False).first.wait_for()
            run = choose_first(p)
            assert run["count"] == 1 if p == a else run["ended"] > 0
        for p in [a, m]:
            p.get_by_text("Mission complete", exact=True).wait_for()
            fits(p)
        for p in [a, m]:
            nav(p, "Missions")
            click(p, "Practice room")
            for track in ["Job interview", "Investor pitch", "Truth Hunter lab"]:
                click(p, track)
                for turn in range(3):
                    p.locator(".mission-stage button[aria-pressed]").first.click()
                    p.locator(".mission-stage [aria-live] p").first.wait_for()
                    fits(p)
                    if turn < 2:
                        click(p, "Next challenge")
                p.get_by_text("Practice complete", exact=True).wait_for()
                click(p, "Return to practice room")
        subprocess.run(["node", "server/admin.ts", "firstuser"], env=env, check=True)
        a.reload()
        nav(a, "Staff")
        click(a, "Create an event")
        click(a, "New mission")
        a.locator("textarea[rows]").wait_for()
        a.get_by_label("Profile", exact=True).click()
        click(a, "Log out")
        a.get_by_text("Start your journey", exact=True).wait_for()
        fits(a)
        assert not errors, errors
        print("Desktop + mobile + two players + staff passed")
    finally:
        server.terminate()
        server.wait()
