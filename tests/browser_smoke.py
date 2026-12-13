"""Exercise the app at a project subpath with synthetic audio and real positions."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def smoke(base, live=False):
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with sync_playwright() as p:
        proxy = {"server":os.environ["HTTPS_PROXY"]} if live and os.getenv("HTTPS_PROXY") else None
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_BIN"),proxy=proxy)
        for w in [1280,360,320] if not live else [1280,360]:
            page = browser.new_page(viewport={"width":w, "height":945},ignore_https_errors=live)
            errors = []
            page.add_init_script("Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})")
            page.on("pageerror",lambda e:errors.append(str(e)))
            if not live:
                page.route("**/assets/tool-metrics.js",lambda req:req.fulfill(body="",content_type="text/javascript"))
            page.goto(base,wait_until="domcontentloaded")
            page.wait_for_selector("#moves .action-Move")
            assert page.locator(".anchor").count()==4
            page.click(".action-Move")
            assert page.locator("#studio").get_attribute("data-trace")=="3"
            page.click(".action-Move")
            assert page.locator("#studio").get_attribute("data-trace") is None
            assert "A, fret 3 → G, fret 2" in page.inner_text("#moves")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.locator("#fromDiagram").bounding_box()["y"]<770
            page.screenshot(path=str(screenshots/f"{w}.png"))
            print(w, page.locator("#transition").inner_text(), flush=True)
            page.locator("#notes").click()
            assert page.locator("#from .number").first.text_content()=="C"
            page.locator("#left").check()
            assert float(page.locator("#from .wire").first.get_attribute("x1"))>200
            page.locator("#fromChord").select_option("F#")
            page.locator("#toChord").select_option("D")
            page.locator("#closest").click()
            assert "fewest" in page.inner_text("#explain")
            page.locator("#swap").click()
            assert page.locator("#toChord").input_value()=="F#"
            assert page.locator("#to .barre").count()>0
            page.locator("#fromPosition").select_option("1")
            page.locator("#beats").select_option("1")
            page.locator("#bpm").press("End")
            share=page.locator("#share").get_attribute("href")
            assert "F%23" in share and "bpm=160" in share
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector("#from .note")
            assert page.locator("#fromPosition").input_value()=="1"
            assert page.locator("#left").is_checked()
            page.locator("#to .string[role=button]").first.press("Enter")
            page.wait_for_function("document.querySelector('#heard').textContent.startsWith('Playing')")
            page.click("#loop")
            page.wait_for_selector("#loop[aria-pressed=true]")
            page.wait_for_selector("#to.playing")
            page.keyboard.press("Escape")
            assert page.inner_text("#cue")=="Ready"
            # Capture both brief highlights even if the runner is busy for a beat.
            page.evaluate("""() => {
              window.pulses=[];
              const watch=new MutationObserver(changes=>{
                for (const {target} of changes) if (target.classList.contains('playing')) window.pulses.push(target.id);
              });
              for (const board of document.querySelectorAll('.board')) watch.observe(board,{attributeFilter:['class']});
            }""")
            page.locator("#play").click()
            page.wait_for_function("window.pulses.includes('from') && window.pulses.includes('to')")
            page.wait_for_function("document.querySelector('#cue').textContent==='Ready'")
            page.locator("#fromChord").select_option("F#m7b5")
            page.locator("#toChord").select_option("Gmaj7/B")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert not errors, errors
            page.close()
        browser.close()


def main():
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT/"dist",Path(temporary)/"chordsteps")
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=temporary))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            smoke(f"http://127.0.0.1:{server.server_port}/chordsteps/")
        finally:
            server.shutdown()


if __name__=="__main__":
    main()
