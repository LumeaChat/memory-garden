"""Private, disposable later-board fixtures. Never install a fixture API."""
import os
import secrets

import psycopg
from fastapi.testclient import TestClient

from .integrated import ORIGIN
from .play_check import play
from .postgres import DATABASE
from .service import digest, encode


def fixture(socket, route, level, slot):
    assert socket.startswith("/tmp/mystic-stage2.")
    identity, secret = secrets.token_hex(24), secrets.token_urlsafe(32)
    owner = "player:"+digest("mystic-stage2/"+identity)
    snapshot = dict(id=level, highestLevel=level, catalogId=slot, routeVersion=route, revision=1,
                    unstarted=True, claims=[], mode="unravel", changed=[], mosaic=True, won=False)
    body = dict(format="stage2-trace-v1",snapshot=snapshot,trace=[],phase=None,ticket=None)
    with psycopg.connect(host=socket,user="postgres",dbname=DATABASE) as db:
        db.execute("INSERT INTO identity_stage.mystic_players VALUES (%s,%s,'disabled',now())",
                   (identity, identity+"@example.com"))
        db.execute("INSERT INTO identity_stage.mystic_tickets VALUES (%s,%s,'session',now()+interval '1 hour')",
                   (digest(secret), identity))
        db.execute("INSERT INTO mystic.trusted_routes VALUES (%s,%s)", (owner,route))
        db.execute("INSERT INTO mystic.verified_runs VALUES (%s,'mosaics','',%s)",
                   (owner,encode(dict(completed=level-1,routeVersion=route))))
        db.execute("INSERT INTO mystic.saves VALUES (%s,'mosaics',1,%s,%s)", (owner,encode(body),level))
        db.execute("INSERT INTO mystic.ledger VALUES (%s,'synthetic','mosaics',%s)",
                   (owner,encode(dict(blast=4,lift=3,carpet=3,recall=3,coins=9))))
    return secret


def begin(page, route):
    page.goto(ORIGIN+"/mystic-tapestries-development/account.html?account=1&route="+str(route))
    page.locator("#homePlay").tap()
    if page.locator("#specialNotice[open]").count():
        page.locator("#specialNotice button").first.tap()
    page.wait_for_function("!paused && stageSync.idle && stageSync.revision>1")


def resume(page):
    page.reload()
    page.locator("#homePlay").tap()
    page.wait_for_function("!paused && stageSync.idle && !reserved.size")


def blast(page):
    begin(page,1)
    spell = page.locator('#spellRow [data-spell="blast"]')
    spell.tap()
    page.locator("#magicCancel").tap()
    assert page.evaluate("stageSync.api('wallet')")["blast"]==4
    spell.tap()
    page.get_by_text("Colour Blast",exact=True).tap()
    target = page.evaluate("""()=>{
      const i=positions.find(i=>blastPlan('colour',i).length>=4);
      const {x,y}=stitchPoint(i);
      return {x,y,indices:blastPlan('colour',i).map(t=>t.i)}
    }""")
    page.mouse.click(target["x"],target["y"])
    page.locator("#magicUse").tap()
    page.wait_for_function("stageSync.idle && !magicMenu.open")
    assert page.evaluate("stageSync.api('wallet')")["blast"]==3
    resume(page)
    assert page.evaluate("a=>a.every(i=>cells[i]===null)",target["indices"])
    print("Colour Blast and cancellation verified",flush=True)
    spell.tap()
    page.get_by_text("Area Blast",exact=True).tap()
    point=page.evaluate("stitchPoint(positions.find(i=>blastPlan('area',i).length>3))")
    page.mouse.click(point["x"],point["y"])
    page.evaluate("""()=>{
      const original=window.fetch;
      window.fetch=async (url,options)=>{
        const result=await original(url,options);
        if(url.includes('/replay/') && result.ok){
          window.lost=options.body;
          window.fetch=original;
          throw Error('simulate lost acknowledgement');
        }
        return result;
      };
    }""")
    page.locator("#magicUse").tap()
    page.wait_for_function("!!window.lost")
    assert page.evaluate("stageSync.api('replay',JSON.parse(lost)).then(r=>r.duplicate)")
    resume(page)
    assert page.evaluate("magicCharges.blast===2")
    page.locator("#settings").tap()
    page.locator("#reset").tap()
    page.locator("#approveRestart").tap()
    page.wait_for_function("!paused && stageSync.idle && remaining===stitchCount")
    resume(page)
    assert page.evaluate("magicCharges.blast===2 && remaining===stitchCount")
    print("Lost acknowledgement, retry, restart and reload verified",flush=True)
    spell.tap()
    page.get_by_text("Area Blast",exact=True).tap()
    point=page.evaluate("stitchPoint(positions.find(i=>blastPlan('area',i).length>3))")
    page.mouse.click(point["x"],point["y"])
    page.locator("#magicUse").tap()
    page.wait_for_function("!magicMenu.open && stageSync.idle")
    assert page.evaluate("stageSync.api('wallet')")["blast"]==1
    for i in range(25):
        if page.evaluate("won || !queue.flat().length || mode==='weave'"):
            break
        page.locator(f'#queue button[data-i="{i%4}"]').first.tap()
        page.wait_for_function("!reserved.size || won")
    page.wait_for_function("mode==='weave' && stageSync.idle",timeout=18000)
    balance=page.evaluate("stageSync.api('wallet')")
    assert (balance["coins"],balance["blast"])==(49,1),balance
    print("Boosted level 30 Shatter paid once and preserved inventory",flush=True)


def run(routed, headers, cookie):
    for route,level,slot,scenario in [(1,30,"tropical-parrot-3",blast),(2,30,"sun-and-moon-3",legacy),(1,31,"enchanted-heart-8",recall),(1,31,"enchanted-heart-8",flight)]:
        secret=fixture(os.environ["PGHOST"],route,level,slot)
        with TestClient(routed,base_url=ORIGIN,headers=headers) as client:
            client.cookies.set(cookie,secret)
            play(client,cookie,secret,scenario)


def use(page,kind):
    page.wait_for_function("!magicBlock() && stageSync.idle")
    page.locator('#spellRow [data-spell="'+kind+'"]').tap()
    page.locator("#magicOptions button").first.tap()
    page.locator("#magicUse").tap()
    page.wait_for_function("!magicMenu.open && stageSync.idle && !reserved.size", timeout=35000)
    assert page.evaluate("stageSync.api('wallet')")[kind]==2


def legacy(page):
    begin(page,2)

    use(page,"lift")
    resume(page)
    use(page,"carpet")
    resume(page)
    assert page.evaluate("routeVersion===2 && magicCharges.carpet===2 && magicCharges.lift===2")
    print("Legacy route 2 Lift and Carpet verified",flush=True)


def flight(page):
    page.emulate_media(reduced_motion="no-preference")
    begin(page,1)
    page.locator('#queue button[data-i="0"]').first.tap()
    page.wait_for_function("!!keyFlight")
    assert page.evaluate("!keyReleased && !!magicBlock()")
    page.locator('#spellRow [data-spell="carpet"]').tap()
    assert page.locator("#magicUse").is_disabled()
    page.locator("#magicCancel").tap()
    page.wait_for_function("!keyFlight && keyReleased",timeout=12000)
    page.wait_for_function("!reserved.size && stageSync.idle", timeout=35000)
    page.emulate_media(reduced_motion="reduce")
    resume(page)
    use(page,"carpet")
    resume(page)
    assert page.evaluate("keyReleased && magicCharges.carpet===2")
    print("Key-flight block and resume verified",flush=True)


def recall(page):
    begin(page,1)
    page.locator('#queue button[data-i="2"]').first.tap()
    page.wait_for_function("!reserved.size && stageSync.idle && magicMoves('recall').length>0")
    use(page,"recall")
    resume(page)
    assert page.evaluate("magicCharges.recall===2 && !active.length")
    print("Stalled vessel Recall persisted",flush=True)
