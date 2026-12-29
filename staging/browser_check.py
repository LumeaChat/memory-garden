"""No listener. Chromium requests are intercepted into the disposable ASGI app."""
import os
import time
from pathlib import Path

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright

from .postgres import ISSUER, candidate
from .service import AUDIENCE

ORIGIN = "http://127.0.0.1:8765"


def run():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    now = int(time.time())
    token = jwt.encode(dict(iss=ISSUER, sub="synthetic", aud=AUDIENCE,
                            iat=now, exp=now+120, email_verified=True), key, algorithm="RS256")
    with TestClient(candidate(os.environ["PGHOST"], key.public_key())) as client, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page = browser.new_page(service_workers="block")
        def route(handler):
            req = handler.request
            if req.url == ORIGIN + "/stage2/":
                return handler.fulfill(content_type="text/html", body="<title>Rehearsal</title>")
            if req.url == ORIGIN + "/browser.mjs":
                return handler.fulfill(content_type="text/javascript", path=Path(__file__).with_name("browser.mjs"))
            if not req.url.startswith(ORIGIN + "/stage2-api/") or req.header_value("cookie"):
                return handler.abort()
            headers = {k: v for k, v in req.headers.items() if k in ("authorization", "content-type")}
            response = client.request(req.method, req.url.split("/stage2-api")[1],
                                      headers=headers, content=req.post_data_buffer)
            handler.fulfill(status=response.status_code, content_type="application/json", body=response.content)
        page.route("**/*", route)
        page.goto(ORIGIN + "/stage2/")
        page.evaluate("""async token => {
          const {stage} = await import('/browser.mjs');
          const check = (v, msg) => {if (!v) throw Error(msg)};
          document.cookie = 'lumea=sentinel; path=/';
          localStorage.mtDevelopmentJourney1Player = '{"level":81}';
          localStorage.mtDevelopmentJourney1Test = 'excluded';
          localStorage['mystic-preview-500:developer:mystic-free-tree-v1:memory'] = 'excluded';
          const original = JSON.stringify(localStorage);
          const db = await new Promise(resolve => {
            const req = indexedDB.open('mystic-preview-500:player');
            req.onupgradeneeded = () => req.result.createObjectStore('games');
            req.onsuccess = () => resolve(req.result);
          });
          const tx = db.transaction('games','readwrite');
          for (const game of ['memory','treasures'])
            tx.objectStore('games').put({game, wallet:{coins:999}}, game);
          await new Promise(resolve => tx.oncomplete = resolve);
          db.close();
          for (const game of ['memory','treasures','mosaics']) {
            let denied = false;
            try { stage({game,token}); } catch { denied = true; }
            check(denied, 'default off');
            const api = stage({enabled:true, game, token});
            denied = false;
            try {await api.link(false)} catch {denied = true}
            check(denied && !(await api.review()).length, 'consent');
            const before = await api.snapshots();
            await api.link(true);
            const copies = await api.review();
            check(copies.length === 1 && !JSON.stringify(copies).includes('excluded'), 'namespace');
            const {source,fingerprint,unverified} = copies[0];
            check(game === 'mosaics' ? JSON.parse(unverified.raw).level === 81 :
              unverified.root.game === game, 'game');
            await api.adopt({source,fingerprint,expected:0,highest:81,confirm:true});
            const replay = {expected:1, highest:6, progress:{level:6}};
            await api.save(replay);
            let status;
            try {await api.save(replay)} catch (e) {status = e.status}
            check(status === 409 && (await api.load()).highest === 81, 'conflict');
            check((await api.wallet()).coins === 0, 'untrusted balance');
            check(JSON.stringify(before) === JSON.stringify(await api.snapshots()), 'database changed');
          }
          check(original === JSON.stringify(localStorage), 'localStorage changed');
        }""", token)
        browser.close()
        print("Chromium: three adapters passed")


if __name__ == "__main__":
    run()
