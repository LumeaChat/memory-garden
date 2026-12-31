"""Exercise actual browser adapters with synthetic saves at the free boundary."""
from uuid import uuid4

from app import COOKIE
import economy

from .integrated import ORIGIN
from .later_checks import fixture
from .play_check import play
from .service import digest, encode


def check(socket, db, client):
    secret = fixture(socket, 1, 51, "crystal-geode-4")
    client.cookies.set(COOKIE,secret)
    player = db.execute("SELECT player_id FROM identity_stage.mystic_tickets WHERE token_hash=%s",
                        (digest(secret),)).fetchone()[0]
    owner = "player:"+digest("mystic-stage2/"+player)
    for game in ("memory","treasures"):
        state = dict(economy.blank(),completed=50)
        db.execute("INSERT INTO mystic.cloud_history VALUES(%s,%s,1,NULL,NULL,%s)",
                   (owner,game,encode(dict(life=state))))

    def grant(game):
        db.execute("INSERT INTO identity_stage.mystic_ownership VALUES (%s,%s,'life','synthetic',NULL)",
                   (player,game))

    def scenario(page):
        base = ORIGIN+"/preview-500/launch-candidate/"
        for game, mode in (("memory","classic"),("treasures","easy")):
            page.goto(base+"index.html?guest=1&game="+game)
            result = page.evaluate("""async game=>{
              const l=MysticLaunch, state=await l.snapshot(game);
              const rewards={...state.rewards,completed:Array.from({length:49},(_,i)=>i+1)};
              l.storage.setItem('ledger:'+game,JSON.stringify({rewards,wallet:state.wallet}));
              const free=await l.snapshot(game);
              return [free.cap,l.canPlay(free,50),l.canPlay({...free,next:51},51)];
            }""",game)
            assert result == [50,True,False],result
            url = base+game+".html?game="+game+"&level=51&mode="+mode
            for query in ("&guest=1&action=resume","&account=1&action=play","&account=1&action=resume"):
                page.goto(url+query)
                assert page.evaluate("""async game=>{
                  const l=MysticLaunch,s=await l.snapshot(game);
                  try{await l.openRound(game);return false}
                  catch(e){return s.cap===50&&e.message.includes('unlocked level')}
                }""",game)
            path = "/games-api/stage2/economy/"+game
            payload = dict(player=player,revision=1,mutation=str(uuid4()),
                           data=dict(version=1,completedThrough=50,rounds=[]),
                           command=dict(type="start",level=51,mode=mode,replaces=None))
            assert client.post(path,json=payload).status_code==403
            grant(game)
            page.goto(url+"&account=1&action=play")
            page.wait_for_function("MysticCloudSaves.data?.rounds[0]?.level===51")
            page.goto(url+"&account=1&action=resume")
            page.wait_for_function("MysticCloudSaves.data?.rounds[0]?.level===51")
            db.execute("DELETE FROM identity_stage.mystic_ownership WHERE player_id=%s AND game=%s",(player,game))
            held = client.get(path).json()
            assert held["entitlementReview"] and not held["data"]["rounds"]
            grant(game)
            assert client.get(path).json()["data"]["rounds"][0]["level"]==51

        base = ORIGIN+"/mystic-tapestries-development/"
        page.goto(base+"index.html")
        page.evaluate("""()=>localStorage.setItem(campaignSaveKey,JSON.stringify({
          id:50,routeVersion:1,catalogId:'woodland-fox-4',revision:1,claims:[],unstarted:true,
          mosaic:true,mode:'unravel',changed:[]}))""")
        page.reload()
        page.locator("#homePlay").tap()
        page.wait_for_function("!paused && level.id===50")
        page.evaluate("""()=>localStorage.setItem(campaignSaveKey,JSON.stringify({
          id:51,routeVersion:1,catalogId:'crystal-geode-4',revision:1,claims:[],unstarted:true}))""")
        page.reload()
        page.wait_for_function("document.querySelector('#homeLevel').textContent==='Save preserved'")
        page.goto(base+"account.html?account=1&route=1")
        page.wait_for_function("document.querySelector('#homeLevel').textContent==='Save preserved'")
        page.evaluate("upgradeMosaics(false)")
        page.locator("#homePlay").tap()
        page.locator("dialog.digital-supply-consent").wait_for()
        page.keyboard.press("Escape")
        grant("mosaics")
        page.reload()
        page.wait_for_function("document.querySelector('#homeLevel').textContent==='Level 51'")
        page.locator("#homePlay").tap()
        page.wait_for_function("!paused && level.id===51")
        print("Chromium guest, linked, owned and restored boundary checks passed",flush=True)

    play(client,COOKIE,secret,scenario)
