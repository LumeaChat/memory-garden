"""Private, explicitly enumerated Stage 4 assets. Never serve a repository root."""
from pathlib import Path
from fastapi import Request
from fastapi.responses import FileResponse, RedirectResponse, Response

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT/"staging/launch"
MOSAIC = "mystic-tapestries-development"
MAP = "preview-500/launch-candidate"
ART = {".png",".jpg",".webp",".svg",".woff2",".mp3",".ogg"}


def assets(build):
    files = {"/"+p.name:p for p in HOME.iterdir() if p.is_file()}
    files["/"] = HOME/"index.html"
    files["/icon.svg"] = ROOT/MOSAIC/"lotus.svg"
    for name in ("memory.png","treasures.png","mosaics.webp","manor.webp",
                 "mosaics-landscape.webp","manor-landscape.webp"):
        files["/art/"+name.partition(".")[0]]=ROOT/"staging/gateways"/name
    files["/mystic-tapestries-preview/sewing-stations.css"]=ROOT/"mystic-tapestries-preview/sewing-stations.css"
    for path in (build/"platform-preview/avatars").glob("*.jpg"):
        files["/"+path.relative_to(build).as_posix()]=path
    for directory in ("preview-500/assets","preview-500/sanctuary-art",MOSAIC,"mystic-tapestries-preview"):
        for path in (ROOT/directory).rglob("*"):
            if path.suffix in ART:
                files["/"+path.relative_to(ROOT).as_posix()]=path
    for directory in (MAP,MOSAIC,"platform-preview","preview-500"):
        for path in (build/directory).rglob("*"):
            if path.suffix in (".html",".css",".js") and "developer" not in path.name:
                files["/"+path.relative_to(build).as_posix()]=path
    files["/preview-500/tree-of-life-preview-motion.js"]=ROOT/"preview-500/tree-of-life-preview-motion.js"
    for path in (ROOT/MOSAIC).glob("*"):
        if path.suffix in (".js",".css"):
            files.setdefault("/"+MOSAIC+"/"+path.name,path)
    for name in "patterns manifest relaxed-plans variety variety-stages pace loader intro-plans stages".split():
        key=f"{MOSAIC}/catalogue/{name}.js"
        files.setdefault("/"+key,ROOT/key)
    return files


def install(app,build):
    from .catalogue import PRICES
    files=assets(build)

    @app.get("/shop.json")
    def catalogue():
        return [{"games": games, "pence": price} for games,price in PRICES.items()]

    @app.get("/{path:path}")
    def release(path:str,request:Request):
        if path in ("platform-preview/account.html","platform-preview/profile.html","platform-preview/my-games.html","platform-preview/","home.html"):
            return RedirectResponse("/?account=1" if "account" in path or "profile" in path else "/",headers={"Cache-Control":"no-store"})
        file=files.get("/"+path)
        if not file or any(k in request.query_params for k in ("dev","test","relaxed","fund","developer")):
            return Response(status_code=404)
        return FileResponse(file,headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"})
