"""Route every Chromium request in process. No DNS or hosted page required."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from .integrated import ORIGIN


def check(client, cookie, secret):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page = browser.new_page(service_workers="block")
        page.context.add_cookies([dict(name=cookie, value=secret, url=ORIGIN+"/",
                                       secure=True, httpOnly=True, sameSite="Lax")])

        def route(handler):
            req = handler.request
            if req.url == ORIGIN+"/platform-preview/stage2/":
                return handler.fulfill(content_type="text/html", body="<title>Isolated</title>")
            if req.url == ORIGIN+"/browser.mjs":
                return handler.fulfill(content_type="text/javascript", path=Path(__file__).with_name("browser.mjs"))
            if not req.url.startswith(ORIGIN+"/games-api/stage2/"):
                return handler.abort()
            headers = req.all_headers()
            if headers.get("cookie") != cookie+"="+secret or headers.get("x-mystic-stage") != "2":
                return handler.abort()
            if req.method != "GET" and headers.get("origin") != ORIGIN:
                return handler.abort()
            result = client.request(req.method, req.url, headers=headers, content=req.post_data_buffer)
            return handler.fulfill(status=result.status_code, content_type="application/json", body=result.content)

        page.route("**/*", route)
        page.goto(ORIGIN+"/platform-preview/stage2/")
        page.evaluate("""async () => {
          const {cookieStage} = await import('/browser.mjs');
          if (document.cookie) throw Error('Session visible to scripts');
          for (const game of ['memory','treasures','mosaics']) {
            const api = cookieStage({enabled:true, game});
            const key = game === 'mosaics' ? 'mtDevelopmentJourney1Player' : 'mystic-free-tree-v1:'+game;
            localStorage[key] = '{"coins":500}';
            const guest = 'mystic-preview-500:guest:ledger:'+game;
            if (game !== 'mosaics') sessionStorage[guest] = '{"level":73}';
            await api.link(true);
            const copies = await api.review();
            if (game !== 'mosaics' && !copies.some(c => c.unverified[guest] === '{"level":73}' &&
                c.unverified[guest] === sessionStorage[guest])) throw Error('Missing guest');
            if (!copies.length || (await api.wallet()).coins || localStorage[key] !== '{"coins":500}')
              throw Error('Evidence or wallet mismatch');
            const prior = await api.load();
            if (prior.progress.game !== game) throw Error('Wrong save');
            const next = await api.save({expected:prior.version, highest:6, progress:{game,level:6}});
            if (next.highest !== 76 || next.version !== 2) throw Error('Lost progress');
          }
        }""")
        browser.close()
        print("Chromium: three pinned cookie adapters passed")
