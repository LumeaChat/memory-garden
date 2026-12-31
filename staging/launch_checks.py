"""Private Stage 4 journeys over the real gated ASGI surface."""
import os
from playwright.sync_api import sync_playwright
from app import COOKIE
import economy

from .later_checks import fixture
from .service import digest, encode
from .integrated import ORIGIN


def check(socket,db,c):
    for path in ("/preview-500/launch-candidate/developer.html", "/tidy-manor-development/home.html",
                 "/?dev=1", "/mystic-tapestries-development/converter.html", "/games-api/app.py",
                 "/preview-500/launch-candidate/developer-tools-v1.js"):
        assert c.get(path).status_code==404,path
    assert c.get("/manifest.webmanifest").json()["start_url"]=="/?release=mg4"
    assert "unregister" in c.get("/sw.js").text
    assert "no-store" in c.get("/index.html?v=old").headers["cache-control"]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        page.set_default_timeout(12000)
        failures=[]
        page.on("pageerror",lambda e: failures.append(str(e)[:120]))

        def serve(route):
            r=route.request
            if not r.url.startswith(ORIGIN+"/"):
                return route.abort()
            response=c.request(r.method,r.url,headers=r.all_headers(),content=r.post_data_buffer)
            if response.status_code>=400 and not r.url.endswith("/me"):
                print("Release request", response.status_code,r.url[:135],flush=True)
            route.fulfill(status=response.status_code,content_type=response.headers.get("content-type","text/plain"),
                          body=response.content)
        page.route("**/*",serve)
        page.goto(ORIGIN+"/?release=mg4")
        page.wait_for_selector("#manor")
        assert not page.locator("#manor a,#manor button").count()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.wait_for_function("[...document.images].every(i=>i.naturalWidth)")
        page.screenshot(path="/tmp/mystic-mobile.png",full_page=True)
        page.set_viewport_size({"width":1280,"height":820})
        page.screenshot(path="/tmp/mystic-desktop.png",full_page=True)
        page.set_viewport_size({"width":390,"height":844})
        page.locator("#memory .minor").first.click()
        page.locator("#panel[open]").wait_for()
        page.keyboard.press("Escape")
        page.locator("#memory a").click()
        page.wait_for_function("window.MysticLaunch?.guest && !!document.querySelector('#next-landscape')")
        page.goto(ORIGIN+"/")
        page.locator("#mosaics a").click()
        page.locator("#homePlay").wait_for()
        assert page.evaluate("!developerTest")
        print("Guest library, mobile, game navigation and isolation passed",flush=True)
        secret=fixture(socket,1,147,"synthetic")
        player=db.execute("SELECT player_id FROM identity_stage.mystic_tickets WHERE token_hash=%s",
                          (digest(secret),)).fetchone()[0]
        owner="player:"+digest("mystic-stage2/"+player)
        page.context.add_cookies([dict(name=COOKIE,value=secret,url=ORIGIN+"/",secure=True,httpOnly=True)])
        def grant(game):
            db.execute("INSERT INTO identity_stage.mystic_ownership VALUES (%s,%s,'life','synthetic',NULL)",(player,game))
        grant("memory")
        db.execute("INSERT INTO mystic.cloud_history VALUES(%s,'memory',1,NULL,NULL,%s)",
                   (owner,encode(dict(life=dict(economy.blank(),completed=500)))))
        page.set_viewport_size({"width":1280,"height":820})
        page.goto(ORIGIN+"/")
        page.wait_for_selector("#manor")
        assert "9 coins" in page.locator("#wallet").inner_text()
        page.locator("#account").click()
        page.get_by_text("Restore purchases",exact=True).click()
        page.wait_for_selector("#manor")
        page.locator("#memory a").click()
        page.get_by_text("Discover Mystic Mosaics",exact=True).wait_for()
        assert page.get_by_text("Discover Mystic Treasures",exact=True).count()==1
        page.get_by_text("Replay from level 6",exact=True).click()
        page.locator("#play-level").wait_for()
        assert page.evaluate("state.rewards.completed.length===500")
        grant("treasures")
        grant("mosaics")
        page.goto(ORIGIN+"/")
        page.locator("#memory a").click()
        page.get_by_text("Replay from level 6",exact=True).wait_for()
        page.wait_for_load_state("networkidle")
        assert not page.get_by_text("Discover Mystic",exact=False).count()
        page.get_by_text("Return home",exact=True).click()
        page.wait_for_selector("#manor")
        # Completed route 1 fixture. Restart the replay cursor without lowering progress.
        record=db.execute("SELECT body FROM mystic.saves WHERE owner=%s",(owner,)).fetchone()[0]
        import json
        save=json.loads(record)
        save["snapshot"].update(catalogId="enchanted-stag-5",mode="weave",won=True,unstarted=False,active=[])
        db.execute("UPDATE mystic.saves SET body=%s WHERE owner=%s",(encode(save),owner))
        db.execute("UPDATE mystic.verified_runs SET state=%s WHERE owner=%s",
                   (encode(dict(completed=147,routeVersion=1)),owner))
        page.locator("#mosaics a").click()
        page.get_by_text("Replay from level 6",exact=True).click()
        page.wait_for_function("!paused && level.id===6 && stageSync.idle")
        saved=page.evaluate("stageSync.api('saves')")
        assert saved["highest"]==147 and saved["progress"]["snapshot"]["id"]==6
        page.reload()
        page.wait_for_function("document.querySelector('#homeLevel').textContent==='Level 6'")
        assert not failures,failures[:5]
        print("Owned completion, replay, restoration and all-owned filtering passed",flush=True)
        browser.close()
