"""Build only into the integration script's private, disposable release copy."""
from pathlib import Path
import sys

root = Path(sys.argv[1])
cloud = root / "preview-500/launch-candidate/cloud-saves-v1.js"
source = cloud.read_text()
assert source.count("/games-api/economy/") == 1
source = source.replace("/games-api/economy/", "/games-api/stage2/economy/")
source = source.replace("credentials: 'same-origin'", "headers:{'X-Mystic-Stage':'2'}, credentials: 'same-origin'")
source = source.replace("headers:{'Content-Type'", "headers:{'X-Mystic-Stage':'2','Content-Type'")
cloud.write_text(source)

# Prepare separate account-only assets. Preserve the original guest entry.
import shutil
source = Path("mystic-tapestries-development")
dest = root / source
dest.mkdir()
for name in ("index.html", "journey.js", "finish.js"):
    shutil.copyfile(source/name, dest/name)


def patch(file, before, after):
    path = dest/file
    code = path.read_text()
    assert code.count(before) == 1, before
    path.write_text(code.replace(before, after))


patch("index.html", "  placeHand(lane);", "  stageSync.record(0,lane);\n  placeHand(lane);")
patch("index.html", "  reserved.add(i);\n  hand.pending=i;",
      "  if(!restoringTrace)stageSync.record(1,i,active.indexOf(hand));\n  reserved.add(i);\n  hand.pending=i;")
patch("index.html", "  reserved.delete(i);\n  delete hand.pending;",
      "  stageSync.record(2,i);\n  reserved.delete(i);\n  delete hand.pending;")
patch("finish.js", "    landingEpoch=token;", "    stageSync.record(3,0);\n    landingEpoch=token;")
patch("journey.js", "const journeyKey=relaxedEntry?'mtRelaxed1:'+trialKey:campaignSaveKey;",
      Path("staging/mosaic_client.js").read_text()+"\nlet restoringTrace=false; const journeyKey='stage2-account';")
patch("journey.js", "JSON.parse(localStorage.getItem(journeyKey)||'null')", "structuredClone(stageCopy)")
patch("journey.js", "localStorage.setItem(journeyKey,JSON.stringify(snapshot));",
      "stageCopy=JSON.parse(JSON.stringify(snapshot));stageSync.queue(stageCopy);")
patch("journey.js", "  startLevel(snapshot);","  if(!snapshot)stageSync.reset();\n  startLevel(snapshot);")
patch("journey.js", "  for(const [slot,i] of snapshot.pending){",
      "  restoringTrace=true;for(const [slot,i] of snapshot.pending){")
patch("journey.js", "  if(snapshot.stage?.pending", "  restoringTrace=false;if(snapshot.stage?.pending")
patch("journey.js", "if(checkpoint()){advance();return}", "if(checkpoint()){void stageSync.settle(advance);return}")
patch("journey.js", "walletStartup(()=>{", "stageSync.boot().then(balance=>walletStartup(()=>{")
patch("journey.js", "  showHome(initial&&inPreview(initial)?initial:null);\n});",
      """  wallet.coins=balance.coins;wallet.crystals=balance.crystals;
  for(const k of Object.keys(wallet.inventory))wallet.inventory[k]=balance[k];
  showHome(initial&&inPreview(initial)?initial:null);
})).catch(stageSync.stop);""")

shutil.copyfile(source/"wallet.js",dest/"wallet.js")
patch("wallet.js","approve.onclick=()=>{","approve.onclick=async()=>{")
patch("wallet.js","      const entry=relaxedEntry||journeyLevels[0];","""      const settled=await stageSync.api('trade',{action,picks,mutation:crypto.randomUUID()});
      next.coins=settled.coins;next.crystals=settled.crystals;
      for(const k of Object.keys(next.inventory))next.inventory[k]=settled[k];
      const entry=relaxedEntry||journeyLevels[0];""")

for file in ("boosters.js", "blast.js"):
    shutil.copyfile(source/file,dest/file)
patch("boosters.js", "  const {lane,row,h,slot}=move;", """  const {lane,row,h,slot}=move;
  stageSync.record(kind==='lift'?4:kind==='recall'?5:6,lane,kind==='recall'?active.indexOf(h):row);""")
patch("blast.js", "  const spent=new Map();", "  stageSync.record(7,center,type==='colour'?1:0);\n  const spent=new Map();")

# Account assets are kept on their own path. Files outside this build keep
# original guest storage, developer gating, and controls.
(dest/"catalogue").mkdir()
shutil.copyfile(source/"catalogue/loader.js",dest/"catalogue/loader.js")
patch("catalogue/loader.js","const routeVersion=savedRoute();",
      "const routeVersion=Number(trialQuery.get('route')||3);")
for file,fn in [("boosters.js","useMagic"),("blast.js","commitBlast")]:
    patch(file,"function "+fn+"(", "async function "+fn+"(")
    patch(file,"  mosaicSound.effect('shimmer');","  if(!await stageSync.commit())return;\n  mosaicSound.effect('shimmer');")
for file in ("catalogue/loader.js","boosters.js","blast.js","wallet.js","journey.js","finish.js"):
    directory, _, name=file.rpartition("/")
    (dest/file).rename(dest/directory/("account-"+name))
    patch("index.html","../mystic-tapestries-development/"+file+"?",
          "../mystic-tapestries-development/"+(directory+"/" if directory else "")+"account-"+name+"?")
(dest/"index.html").rename(dest/"account.html")

# Distinguish the moment the key becomes eligible from the end of its flight.
for suffix in ("return;", "render();"):
    initial = "    keyReleased=true;\n    if(audible)mosaicSound.effect('dock');\n    "+suffix
    patch("account.html",initial,initial.replace("keyReleased=true;", "keyReleased=true;stageSync.record(8,1);"))
patch("account-journey.js", "pending:Boolean(keyFlight)",
      """pending:Boolean(keyFlight)||(!keyReleased&&keyRegion.length>0&&
        keyRegion.every(i=>mode==='weave'?done[i]:cells[i]===null))""")

# Stage 3. Build into the disposable launch copy only.
def edit(path, changes):
    code = path.read_text()
    for old, new in changes.items():
        assert old in code, (path, old)
        code = code.replace(old, new)
    path.write_text(code)


launch = cloud.parent
edit(launch.parent/"free-tree-progression.js", {
    "cap=100": "cap=50", "if(limit!==100": "if(limit!==50&&limit!==100"})
edit(launch/"state-v1.js", {
    "return paid ? 500 : 100": "return paid ? 500 : 50",
    "const dev = !guest &&": "const dev = false &&"})
edit(launch/"index.html", {"500-LEVEL PREVIEW": "GAME PREVIEW"})
edit(root/"platform-preview/guest-policy-v1.js", {
    "Save your progress,": "Sign in to buy or restore purchases. Save your progress,"})
for file in ("map-v1.js","victory-nav-v1.js"):
    page = launch/file
    edit(page, {"=== 100":"=== 50",
                "through level 500":"with future levels included"})
edit(launch/"map-v1.js", {
    "===100":"===50", "First 100 levels free":"First 50 levels free",
    "all 500 levels":"all levels",
    "(limit===50?'Free · ':'')+limit+' levels": "(limit===50?'First 50 free':'Unlocked')+'",
    "Keep your rewards":"Sign in with the same account to restore purchases. Keep your rewards"})
edit(launch/"victory-nav-v1.js", {
    "> 100":"> 50", "500 levels and more sanctuaries.":"Future levels included. Sanctuary locks apply.",
    " with 500 levels":"", "Payments are not enabled in this preview.":
    "Sign in to purchase or restore your upgrade."})
# Only full-game offers. Sanctuary checkout and crystal exchange stay separate.
bonus = "Paid full-game bonus · 100 coins + 5 rare crystals once per game."
edit(launch/"victory-nav-v1.js", {
    "NO ADS - NO SUBSCRIPTIONS": "NO ADS - NO SUBSCRIPTIONS · " + bonus})
edit(launch/"purchase-view-v1.js", {
    "NO ADS - NO SUBSCRIPTIONS": "NO ADS - NO SUBSCRIPTIONS · " + bonus,
    "Tree of Life levels 1–500":"Tree of Life including future levels",
    "all 500 levels":"all levels", "'500 levels'":"'Full access'"})

# Guest storage stays separate from account snapshots. Guard before loading
# a saved design or advancing the cursor, including the restart button.
for account in (False, True):
    prefix = "account-" if account else ""
    if not account:
        for file in ("index.html","journey.js"):
            shutil.copyfile(source/file,dest/file)
        patch("index.html","const developerTest=new URLSearchParams(location.search).get('dev')==='1';",
              "const developerTest=false;")
    else:
        patch("account.html","<title>",'''<script src="/platform-preview/checkout-consent-v1.js"></script>
<script src="/preview-500/launch-candidate/interface-v1.js"></script><title>''')
    journey = prefix+"journey.js"
    patch(journey,"function showHome(snapshot,feedback='',earned=false){",
          Path("staging/mosaic_access.js").read_text()+"\nfunction showHome(snapshot,feedback='',earned=false){")
    patch(journey,"  const entry=levelForSave(snapshot);",'''  const entry=levelForSave(snapshot);
  if(entry.id>50&&!fullJourney)return upgradeMosaics(true);''')
    patch(journey,"  function proceed(restart){",'''  function proceed(restart){
    if(!restart&&completed&&entry.id>=50&&!fullJourney)return upgradeMosaics(false);''')
    patch(journey,"function beginPhase(entry,phase,snapshot=null){", """function beginPhase(entry,phase,snapshot=null){
  if(entry.id>50&&!fullJourney)return upgradeMosaics(true);""")

edit(launch/"memory.html", {
    "through level 500":"with future levels included",
    " with 500 levels":"", "100 free levels":"50 free levels",
    "launchState.cap === 100 && progress.snapshot().completed.length === 100 && level === 100":
    "launchState.cap === 50 && progress.snapshot().completed.length === 50 && level === 50"})
# Reuse just the pinned consent and checkout path. The map's motion and
# settings hooks are specific to Memory and Treasures.
ui = (launch/"interface-v1.js").read_text()
checkout = ui[ui.index("  async function commerce("):ui.index("  async function waitForRoundArt(")]
(dest/"checkout.js").write_text("window.MysticInterface=(()=>{\n"+checkout+"return {checkout};})();")
patch("account.html","/preview-500/launch-candidate/interface-v1.js","/mystic-tapestries-development/checkout.js")

# Stage 4 private entry. Never modify a source or developer page in place.
import re
for name in ("index","memory","treasures"):
    page=launch/(name+".html")
    html=re.sub(r'<script src="launch-candidate/developer-tools-v1.js[^"]*"></script>', '',page.read_text())
    html=html.replace('<script src="free-tree-progression.js','<script src="/library.js?v=mg4"></script><script src="free-tree-progression.js')
    if '/library.js?' not in html:
        html=html.replace('<script','<script src="/library.js?v=mg4"></script><script',1)
    page.write_text(html)
edit(launch/"cloud-saves-v1.js", {"'../../platform-preview/my-games.html'":"'/'"})
map_file=launch/"map-v1.js"
map_code=map_file.read_text()
map_file.write_text(map_code[:map_code.index("function home() {")]+
                    "function home() { location.assign('/'); }\n"+
                    map_code[map_code.index("function cloudDivider"):])
edit(map_file, {
    "  renderMap();\n}\n\nfunction setup":"""  renderMap();
  if(query.get('replay')==='6' && state.cap>50 && state.rewards.completed.includes(state.cap)){
    segment=0;renderMap();setup(6);return;
  }
  if(!state.next && state.cap>50 && state.rewards.completed.includes(state.cap))
    void MysticLibrary.finish(game,!!launch.cloud,()=>{segment=0;renderMap();setup(6)});
}

function setup""",
    "else if (view === 'explore') exploreGames(selected)":"else if (view === 'explore') home()"})
edit(launch/"victory-nav-v1.js", {"  addVictoryPurchaseReminder(game, state);":"""
  if(state.cap>50 && from===state.cap && state.rewards.completed.includes(state.cap)){
    void MysticLibrary.finish(game,!!MysticLaunch.cloud,()=>location.assign(MysticLaunch.candidateUrl('index',{game,replay:6})));
  }else addVictoryPurchaseReminder(game, state);"""})
for prefix,page in (("", "index.html"),("account-","account.html")):
    html=(dest/page).read_text().replace('<title>','<script src="/library.js?v=mg4"></script><title>',1)
    html=html.replace("const developerTest=new URLSearchParams(location.search).get('dev')==='1';","const developerTest=false;")
    (dest/page).write_text(html)
    file=prefix+"journey.js"
    patch(file,"  const message=end?'End of preview'", """  const message=end?'Journey complete'""")
    patch(file,"  $('homePlay').hidden=Boolean(end);","""  $('homePlay').hidden=false;
  if(end){
    $('homePlay').textContent='Journey complete';
    $('homePlay').onclick=()=>MysticLibrary.finish('mosaics',typeof stageSync!=='undefined',()=>{
      beginPhase(journeyLevels[5],'unravel');
    });
    $('homeSave').hidden=$('homeRestart').hidden=true;
    $('homePlay').click();
    return;
  }""")
    journey=dest/file
    code=journey.read_text()
    start=code.index("    const route=new URL('../launch-candidate/index.html'")
    end=code.index("    location.assign(route);",start)+len("    location.assign(route);")
    journey.write_text(code[:start]+"""    const action=button.dataset.action;
    if(action==='home')return location.assign('/');
    const route=new URL('/preview-500/launch-candidate/index.html',location.href);
    route.searchParams.set('game','memory');
    route.searchParams.set(typeof stageSync==='undefined'?'guest':'account','1');
    route.searchParams.set('view',action);
    location.assign(route);"""+code[end:])

# Use the same game offers inside the map while retaining the sanctuary
# controls and the original rare-crystal exchange.
edit(launch/"index.html",{'<script src="/library.js':'<script src="/shop.js?v=bonus1"></script><script src="/library.js'})
code=map_file.read_text()
start=code.index('function shop() {')
end=code.index('async function exploreGames(',start)
map_file.write_text(code[:start]+"""function shop() {
  selectScreen('shop');
  screen.innerHTML=pageHeading('shop','Mystic Shop')+
    '<div id="game-offers"></div><button class="previewbtn" id="shop-worlds">Sanctuaries</button>'+
    '<section class="bundle shop-exchange" id="shop-exchange-area"></section>';
  screen.querySelector('#shop-worlds').onclick=()=>openSanctuaries();
  addShopExchange();
  void MysticShop(screen.querySelector('#game-offers'),!!launch.cloud,
    ()=>location.assign('/?account=1'));
}
"""+code[end:])
