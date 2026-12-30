"""Rebuild only the five opening definitions from tracked player assets."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path("mystic-tapestries-development").resolve()
BASE = "http://127.0.0.1:8765/" + ROOT.name + "/"


def local(route):
    url = route.request.url.split("?")[0]
    asset = (ROOT / url.removeprefix(BASE)).resolve()
    if url.startswith(BASE) and asset.is_relative_to(ROOT) and asset.is_file():
        return route.fulfill(path=asset)
    route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    p = browser.new_page(service_workers="block")
    p.route("**/*", local)
    p.goto(BASE+"index.html")
    data=p.evaluate("""()=>{
   if(developerTest||routeVersion!==3)throw Error('player route required');
   return journeyLevels.slice(0,5).map(entry=>{
     beginPhase(entry,'unravel');
     const phases=entry.catalogId?adaptive.plans.map((plan,i)=>({plan,lanes:adaptive.lanes?.[i]})):openingQueues[entry.id-1];
     return {id:entry.id,catalogId:entry.catalogId,difficulty:entry.difficulty,
       columns,height,seed,count:pigment.length,design,phases};
   })
 }""")
    assert all(len(e["design"]) == e["columns"] * e["height"] for e in data)
    Path("staging/intro.json").write_text(json.dumps(data, separators=(",", ":"))+"\n")
    browser.close()
