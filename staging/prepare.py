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
