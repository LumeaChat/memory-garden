"""Play the private candidate with the real game clients and no network listener."""
from pathlib import Path
import os
from urllib.parse import urlsplit

import economy
from playwright.sync_api import sync_playwright
from .integrated import ORIGIN

ROOT = Path(__file__).resolve().parents[1]
PIN = Path(economy.__file__).resolve().parents[1]


def play(client, cookie, secret, scenario=None):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page = browser.new_page(service_workers="block", reduced_motion="reduce",
                                viewport={"width": 420, "height": 860}, has_touch=True)
        page.set_default_timeout(7000)
        page.context.add_cookies([dict(name=cookie, value=secret, url=ORIGIN+"/",
                                       secure=True, httpOnly=True, sameSite="Lax")])
        page.on("pageerror", lambda e: print("game error", str(e)[:160]))

        def route(handler):
            req = handler.request
            if not req.url.startswith(ORIGIN+"/"):
                return handler.abort()
            path = urlsplit(req.url).path[1:]
            if path=="library.js":
                return handler.fulfill(path=ROOT/"staging/launch/library.js")
            if path.startswith(("games-api/stage2/", "games-api/commerce")):
                headers = req.all_headers()
                if headers.get("cookie") != cookie+"="+secret or ("/stage2/" in path and headers.get("x-mystic-stage") != "2"):
                    return handler.abort()
                if req.method != "GET" and headers.get("origin") != ORIGIN:
                    return handler.abort()
                result = client.request(req.method, req.url, headers=headers, content=req.post_data_buffer)
                if result.status_code >= 400:
                    print("API", path, result.status_code, result.text[:130])
                return handler.fulfill(status=result.status_code, content_type="application/json", body=result.content)
            if path.startswith(("preview-500/", "platform-preview/", "mystic-tapestries-development/")):
                for base in (PIN, ROOT):
                    asset = (base/path).resolve()
                    if asset.is_relative_to(base) and asset.is_file():
                        return handler.fulfill(path=asset)
            return handler.abort()

        page.route("**/*", route)
        if scenario:
            scenario(page)
            browser.close()
            return
        base = ORIGIN+"/preview-500/launch-candidate/"
        def start(game, mode, level=1):
            page.goto(base+game+".html?game="+game+"&account=1&action=play&mode="+mode+"&level="+str(level))
        tile = page.locator("#board .tile")
        start("memory", "classic")
        tile.first.tap()
        page.evaluate("MysticCloudSaves.checkpoint()")
        page.reload()
        page.wait_for_function("MysticCloudSaves.data?.rounds[0]?.opened[0]===0")
        print("Memory resumed", flush=True)
        for level in (1, 2):
            if level == 2:
                start("memory", "timed", 2)
                page.locator("#round-pause[open]").get_by_role("button", name="Resume").tap()
                page.wait_for_function("MysticCloudSaves.data.rounds[0]?.clockRunning")
            deck = economy.memory_deck(level)
            for pair, value in enumerate(dict.fromkeys(deck)):
                for i, t in enumerate(deck):
                    if value == t and (level != 1 or i != 0):
                        tile.nth(i).tap()
                        if level == 2:
                            page.wait_for_function("!MysticCloudSaves.timerPending")
                if pair < 5:
                    page.wait_for_function("n=>MysticCloudSaves.data.rounds[0]?.found.length===n", arg=2*pair+2)
            page.wait_for_function("n=>MysticCloudSaves.data.completedThrough===n", arg=level)
            print("Memory won", level, flush=True)
        start("treasures", "easy")
        slots = page.locator("#shelves .slot")
        for a,b in [(5,8),(3,8),(7,3),(2,11)]:
            slots.nth(a).press("Enter")
            slots.nth(b).press("Enter")
            page.wait_for_timeout(650)
        page.wait_for_function("MysticCloudSaves.data.completedThrough===1")
        assert page.evaluate("MysticCloudSaves.ledger.coins") == 3
        print("Treasures won", flush=True)
        mosaic_play(page)
        start("memory", "classic", 3)
        for _ in range(2):
            page.locator("#peek").tap()
            page.wait_for_function("!busy")
        page.locator("#buy-peek").tap()
        page.locator("#confirm-peek").tap()
        page.wait_for_function("MysticCloudSaves.ledger.coins===58")
        page.reload()
        page.wait_for_function("MysticCloudSaves.ledger?.coins===58 && availablePeeks()===1")
        print("Five-coin peek persisted", flush=True)
        page.goto(base+"treasures.html?game=treasures&account=1&world=moon&action=play&mode=easy&level=1")
        slots.first.wait_for()
        slots.nth(5).press("Enter")
        slots.nth(8).press("Enter")
        page.wait_for_function("MysticCloudSaves.data.rounds[0]?.moves===1")
        page.evaluate("MysticCloudSaves.checkpoint()")
        page.reload()
        page.wait_for_function("MysticCloudSaves.data?.rounds[0]?.moves===1")
        assert page.evaluate("MysticCloudSaves.ledger.coins") == 58
        print("Granted Moon round resumed", flush=True)
        page.goto(base+"memory.html?guest=1&level=1&mode=classic&action=play")
        tile.first.tap()
        assert page.evaluate("!window.MysticCloudSaves")
        assert client.get("/games-api/stage2/wallet/memory").json()["coins"] == 58
        page.goto(ORIGIN+"/mystic-tapestries-development/index.html")
        page.locator("#homePlay").tap()
        page.wait_for_function("!paused")
        assert page.evaluate("typeof stageSync==='undefined'")
        print("Original guest clients isolated",flush=True)
        browser.close()


def mosaic_play(page):
    page.set_default_timeout(12000)
    page.goto(ORIGIN+"/mystic-tapestries-development/account.html?account=1")
    page.locator("#homePlay").tap()
    page.wait_for_function("!paused && !won && stageSync.idle")
    for k in range(17):
        lane = k%4
        page.locator(f'#queue button[data-i="{lane}"]').first.tap()
        if k==0:
            page.wait_for_function("!reserved.size && stageSync.idle")
            page.reload()
            page.locator("#homePlay").tap()
            page.wait_for_function("!paused && remaining<stitchCount")
            print("Mosaic resumed", flush=True)
        if k!=1:
            page.wait_for_function("!reserved.size || won")
        if page.evaluate("won || !queue.flat().length"):
            break
    page.wait_for_function("mode==='weave' && stageSync.idle", timeout=35000)
    balance=page.evaluate("stageSync.api('wallet')")
    assert balance["coins"]==28, balance
    print("Mosaic Shatter verified", flush=True)
    for k in range(14):
        lane=k%(4 if k<10 else 2)
        page.locator(f'#queue button[data-i="{lane}"]').first.tap()
        page.wait_for_function("!reserved.size || won")
        if page.evaluate("won || !queue.flat().length"):
            break
    page.wait_for_function("won && stageSync.idle", timeout=35000)
    page.wait_for_function("async()=> (await stageSync.api('wallet')).coins===63", timeout=12000)
    print("Mosaic Restore verified", flush=True)
