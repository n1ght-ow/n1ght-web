"""Exercise the normal landmarks controls and record render timings."""
import argparse
import json
import math
import statistics
from playwright.sync_api import sync_playwright
from capture import ROOT, instrument

LANDING = '[data-testid="landmarks-3d-canvas"]'
GLOBE = LANDING + '[data-mode="globe"]'
FOCUS = {
    "pisa-tower": ["入口与盲拱", "柱廊与券顶", "露天钟室"],
    "chichen-itza": ["北阶与蛇首", "九层台基与石板饰带", "顶殿北檐廊"],
    "sydney-opera": ["球面主壳与侧壳", "北前厅玻璃幕墙", "120 毫米方砖与人字纹",
                    "棕红花岗岩台基与大台阶", "壳下预制肋与支座", "Bennelong 小壳组"],
}
NAMES = {"pisa-tower":"比萨斜塔","chichen-itza":"库库尔坎神庙","sydney-opera":"悉尼歌剧院"}

def button(page, name):
    return page.get_by_role("button", name=name, exact=True)

def select(page, id):
    page.locator(f'[data-landmark-id="{id}"]').click()
    page.locator(LANDING + f'[data-mode="building:{id}"] canvas').wait_for()

def check_errors(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.on("requestfailed", lambda req: errors.append(req.url) if req.failure != "net::ERR_ABORTED" else None)
    page.on("response", lambda res: errors.append(f"{res.status} {res.url}") if res.status >= 400 else None)
    return errors

def collect(page, count):
    frames = page.evaluate("""async (length) => {
        window.landmarkFrames = [];
        try {
            while (window.landmarkFrames.length < length) await new Promise(requestAnimationFrame);
            return window.landmarkFrames.slice(0, length);
        } finally {
            window.landmarkFrames = null;
        }
    }""", count)
    times = [b["time"] - a["time"] for a, b in zip(frames, frames[1:])]
    return {"n":len(times), "medianMs":statistics.median(times),
        "p95Ms":sorted(times)[math.ceil(len(times) * .95)-1],
        "longOver32Ms":sum(t > 32 for t in times),
        "medianCpuSubmitMs":statistics.median(f["submitMs"] for f in frames),
        "lastCalls":frames[-1]["calls"], "lastTriangles":frames[-1]["triangles"]}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dev", default="http://127.0.0.1:3000/")
    parser.add_argument("--production", default="http://127.0.0.1:4173/")
    parser.add_argument("--landmark", choices=list(FOCUS), default="pisa-tower")
    args = parser.parse_args()
    landmark = args.landmark
    selected = LANDING + f'[data-mode="building:{landmark}"]'
    output = ROOT.parent / landmark
    shots = output / 'acceptance'
    shots.mkdir(exist_ok=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1)
        errors = check_errors(page)
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto(args.dev + "#landmarks", wait_until="networkidle")
        page.wait_for_function("window.landmarkSample?.id === null")
        globe = page.evaluate("window.landmarkSample")
        page.evaluate("""(id) => document.addEventListener('click', (event) => {
            if (event.target.closest('[data-landmark-id]')?.dataset.landmarkId === id) {
                window.landmarkClickTime = performance.now();
            }
        }, {capture:true,once:true})""", landmark)
        select(page,landmark)
        page.wait_for_function("(id)=>window.landmarkSample?.id===id", arg=landmark)
        first = page.evaluate("window.landmarkFirstFrameMs")
        first_submit = page.evaluate("window.landmarkFirstSubmitMs")
        builder_ms = page.evaluate("window.landmarkBuildMs")
        button(page,"收起介绍").click()
        stop = button(page,"暂停旋转模型")
        if stop.is_visible():
            stop.click()
        for name, file in [("建筑白模","maquette"),("线框结构","wireframe"),("实体材质","standard")]:
            button(page,name).click()
            assert button(page,name).get_attribute("aria-pressed") == "true"
            if file != "standard":
                page.screenshot(path=shots / f"{file}.png")
        for name,file in [("黄昏","golden"),("夜色","night"),("日照","day")]:
            button(page,name).click()
            page.wait_for_timeout(400)
            page.screenshot(path=shots / f"{file}.png")
        slider = page.get_by_role("slider",name="建筑结构拆解程度")
        slider.press("End")
        assert slider.input_value() == "100"
        page.wait_for_timeout(450)
        page.screenshot(path=shots / "exploded.png")
        slider.press("Home")
        assert slider.input_value() == "0"
        page.wait_for_timeout(550)
        for name in ["仰视","俯视","全景"]:
            button(page,name).click()
            page.wait_for_timeout(150)
        normal = page.evaluate("window.landmarkSample")
        idle = collect(page,121)
        button(page,"旋转模型").click()
        orbit = collect(page,121)
        button(page,"暂停旋转模型").click()

        button(page,"全景").click()
        box = page.locator(selected).bounding_box()
        x,y = box["width"]*.60, box["y"]+box["height"]*.44
        page.mouse.move(x,y)
        for _ in range(6):
            page.mouse.wheel(0,-2250)
            page.wait_for_timeout(55)
        page.wait_for_timeout(700)
        near = page.evaluate("window.landmarkSample")
        assert math.dist(near["position"], near["target"]) < (2.4 if landmark == "pisa-tower" else 4.1), near
        page.mouse.down()
        page.mouse.move(x+160,y+20,steps=16)
        page.mouse.up()
        page.wait_for_timeout(350)
        orbited = page.evaluate("window.landmarkSample")
        assert math.dist(near["position"],orbited["position"]) > (.12 if landmark == "sydney-opera" else .18), (near,orbited)
        page.screenshot(path=shots / "max-zoom-orbit.png")

        button(page,"全景").click()
        focus_samples = {}
        detail_orbit = None
        for label in FOCUS[landmark]:
            spot = page.get_by_role("button",name=f"查看结构细节：{label}",exact=True)
            spot.click()
            page.wait_for_timeout(1000)
            assert page.get_by_text(label,exact=True).first.is_visible()
            page.screenshot(path=shots / f"focus-{label}.png")
            focus_samples[label] = page.evaluate("window.landmarkSample")
            if landmark == "sydney-opera" and label == "120 毫米方砖与人字纹":
                page.mouse.move(x,y)
                page.mouse.wheel(0,-950)
                page.wait_for_timeout(600)
                detail_near = page.evaluate("window.landmarkSample")
                assert .49 <= math.dist(detail_near["position"],detail_near["target"]) < .76, detail_near
                page.mouse.down()
                page.mouse.move(x-95,y-13,steps=13)
                page.mouse.up()
                page.wait_for_timeout(450)
                detail_orbited = page.evaluate("window.landmarkSample")
                assert math.dist(detail_near["position"],detail_orbited["position"]) > .10, detail_orbited
                page.screenshot(path=shots / "tile-max-zoom-orbit.png")
                detail_orbit = {"before":detail_near,"after":detail_orbited}
            button(page,"全景").click()

        page.keyboard.press("Escape")
        # Escape first dismisses the active detail; a second returns to the index.
        if page.locator(selected).count():
            page.keyboard.press("Escape")
        page.locator(GLOBE).wait_for()
        page.wait_for_function("window.landmarkSample?.id === null")
        focused = page.evaluate("document.activeElement?.dataset.landmarkId")
        assert focused == landmark, focused
        globe_after = page.evaluate("window.landmarkSample")
        for id in ["chichen-itza","sydney-opera","pisa-tower"]:
            select(page,id)
            page.wait_for_function("(id)=>window.landmarkSample?.id===id",arg=id)
            button(page,"返回地球").first.click()
            page.locator(GLOBE).wait_for()
        page.wait_for_function("window.landmarkSample?.id === null")
        final_globe = page.evaluate("window.landmarkSample")
        assert final_globe["geometries"] <= globe_after["geometries"]+1
        assert final_globe["textures"] <= globe_after["textures"]+1

        select(page,landmark)
        page.evaluate("location.hash='#books'")
        page.locator(LANDING).wait_for(state="detached")
        page.wait_for_function("window.landmarkDisposed > 0")
        assert not errors, errors
        renderer = page.evaluate("""() => {
          const gl = document.createElement('canvas').getContext('webgl2');
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
        }""")
        page.close()

        production = browser.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1)
        prod_errors = check_errors(production)
        production.goto(args.production + "#landmarks", wait_until="networkidle")
        resources_before = production.evaluate("performance.getEntriesByType('resource').length")
        select(production,landmark)
        production.wait_for_timeout(550)
        resources = production.evaluate(r"""before => {
            const all=performance.getEntriesByType('resource');
            const selected=all.slice(before);
            return { requests:all.length, bytes:all.reduce((n,e)=>n+e.transferSize,0),
                scripts:all.filter(e=>e.name.includes('.js')).reduce((n,e)=>n+e.transferSize,0),
                selectionRequests:selected.length, selectionBytes:selected.reduce((n,e)=>n+e.transferSize,0),
                standaloneModel: all.filter(e=>/\.(glb|gltf|ktx2)($|\?)/.test(e.name)).length };
        }""", resources_before)
        assert not prod_errors, prod_errors
        production.close()

        recover = None
        if landmark == "sydney-opera":
            fallback = browser.new_page(viewport={"width":1440,"height":900})
            expected_failures, exceptions = [], []
            fallback.on("pageerror", lambda error: exceptions.append(str(error)))
            def block_earth(route):
                expected_failures.append(route.request.url)
                route.abort()
            fallback.route("**/earth-day.webp",block_earth)
            fallback.goto(args.production + "#landmarks", wait_until="networkidle")
            select(fallback,landmark)
            for preferred in ["下一座建筑","上一座建筑"]*2:
                fallback.locator("button").filter(has_text=preferred).click()
            fallback.locator(selected + " canvas").wait_for()
            assert expected_failures and not exceptions
            assert fallback.locator(LANDING + " canvas").count() == 1
            recover = {"deliberatelyAborted":expected_failures,"rapidModelSwitches":4,
                        "lastModel":landmark,"canvasCount":1,"exceptions":exceptions}
            fallback.close()

        mobile = {}
        for width,height in [(390,844),(320,700)]:
            context = browser.new_context(viewport={"width":width,"height":height},
                has_touch=True,is_mobile=True,device_scale_factor=1)
            narrow = context.new_page()
            mobile_errors = check_errors(narrow)
            narrow.route("**/LandmarksCanvas3D.tsx*", instrument)
            narrow.goto(args.dev + "#landmarks", wait_until="networkidle")
            select(narrow,landmark)
            narrow.wait_for_function("(id)=>window.landmarkSample?.id===id", arg=landmark)
            narrow.wait_for_timeout(500)
            button(narrow,"俯视").tap()
            button(narrow,"建筑白模").tap()
            button(narrow,"线框结构").tap()
            button(narrow,"实体材质").tap()
            button(narrow,"全景").tap()
            narrow.wait_for_timeout(300)
            touch = context.new_cdp_session(narrow)
            old = narrow.evaluate("window.landmarkSample")
            cx,cy = width*.5,height*.40
            def dispatch(kind, spread):
                pts = [{"x":cx+sign*spread,"y":cy,"id":j} for j,sign in enumerate([-1,1])]
                touch.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":[] if kind=="touchEnd" else pts})
            dispatch("touchStart",25)
            for span in [36,47,58,69,80,91,102]:
                dispatch("touchMove",span)
            dispatch("touchEnd",0)
            narrow.wait_for_timeout(380)
            new = narrow.evaluate("window.landmarkSample")
            assert math.dist(old["position"],old["target"]) > math.dist(new["position"],new["target"])
            overflow = narrow.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert overflow == 0 and not mobile_errors, (overflow,mobile_errors)
            narrow.screenshot(path=shots / f"mobile-{width}.png")
            mobile[str(width)] = {"overflow":overflow,"pinchWorked":True, "errors":mobile_errors}
            context.close()

        unavailable = browser.new_page()
        unavailable.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(kind,...args) {
            return kind.startsWith('webgl') ? null : original.call(this,kind,...args);
          };""")
        unavailable.goto(args.dev + "#landmarks", wait_until="networkidle")
        unavailable.get_by_text("当前浏览器环境暂不支持 WebGL 三维渲染").wait_for()
        unavailable.locator(f'[data-landmark-id="{landmark}"]').click()
        unavailable.get_by_role("heading",name=NAMES[landmark]).first.wait_for()
        browser_version = browser.version
        browser.close()

    result = {"browser":browser_version,"renderer":renderer, "dev":args.dev,
        "production":args.production,"clickToFirstSubmittedFrameMs":first,
        "modelBuilderMs":builder_ms,"firstRenderSubmitMs":first_submit,"normal":normal,
        "staticRenderLoop":idle,"rotatingRenderLoop":orbit,"near":near,"orbitedNear":orbited,
        "focus":focus_samples,"detailOrbit":detail_orbit,
        "gpuResources":{"initial":globe,"afterFirst":globe_after,"afterSwitches":final_globe},
        "productionResources":resources,"focusAfterEscape":focused,"narrow":mobile,"recovery":recover,
        "webglUnavailableFallback":"visible, dossier usable","errors":errors+prod_errors}
    (output / "acceptance.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({k:result[k] for k in ["browser","renderer","staticRenderLoop","rotatingRenderLoop","productionResources","errors"]},ensure_ascii=False))

if __name__ == "__main__":
    main()
