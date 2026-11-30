"""Exercise the normal landmarks controls and record render timings."""
import argparse
import json
import math
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from capture import ROOT, instrument

LANDING = '[data-testid="landmarks-3d-canvas"]'
GLOBE = LANDING + '[data-mode="globe"]'
FOCUS = {
    "pisa-tower": ["入口与盲拱", "柱廊与券顶", "露天钟室"],
    "chichen-itza": ["北阶与蛇首", "九层台基与石板饰带", "顶殿北檐廊"],
    "sydney-opera": ["球面主壳与侧壳", "北前厅玻璃幕墙", "120 毫米方砖与人字纹",
                    "棕红花岗岩台基与大台阶", "壳下预制肋与支座", "Bennelong 小壳组"],
    "golden-gate-bridge": ["国际橘色装饰艺术桥塔", "索夹与双绳吊索", "桥面下的加劲桁架",
                           "塔顶铸钢鞍座", "南塔椭圆防撞墩", "南跨端与锚碇"],
    "eiffel": ["四向基底拱脚", "双层悬挑观景台", "塔顶穹亭与天线", "一层开口与玻璃地板", "南腿楼梯与休息平台"],
    "elizabeth-tower": ["石质塔身", "四面钟盘", "塔顶与角塔", "钟室尖拱与百叶", "Ayrton Light 灯笼"],
    "parthenon": ["8×17 多立克围廊", "山花与三陇板檐部", "内殿圣室（Cella）", "南柱列缺口与补配"],
    "temple-of-heaven": ["三层祈谷坛", "朱红列柱殿身", "三重蓝琉璃攒尖顶", "檐下斗拱与南匾"],
    "taj-mahal": ["高耸尖拱门廊", "双层洋葱穹顶", "四角宣礼塔", "南侧登台券洞"],
    "giza-pyramid": ["现存塔顶与缺失的顶石", "阶梯状巨石垒层", "北面原入口与盗洞", "内部墓室与廊道（示意）"],
    "colosseum": ["四层券柱式外墙", "南侧残壁剖面", "地下竞技场迷宫", "扶壁与南侧铺装"],
    "empire-state": ["五层街区基座", "装饰艺术对称退台", "102 层系泊圆塔与塔尖", "86 层室外观景台"],
    "sagrada-familia": ["诞生立面", "受难立面", "后殿与圣母塔", "西圣器室", "中央塔群"],
    "angkor-wat": ["叠涩回廊", "圣院台地与陡梯", "五塔圣所"],
    "petronas-towers": ["41–42 层双层空中天桥", "伊斯兰八角星平面与副塔", "逐级收分塔冠与双针尖"],
    "st-basils": ["中央八角帐篷主殿", "八座彩色洋葱顶", "红砖拱廊基座与东南钟楼", "西面阶梯门廊", "两座下教堂"],
    "hagia-sophia": ["四十窗帆拱中央穹顶", "东西级联半穹顶与山墙", "四角奥斯曼细长宣礼塔", "西侧双前厅"],
    "neuschwanstein": ["白石主宫殿与西崖拱廊", "北塔与南楼梯塔", "红砖阶梯山墙门楼", "上下庭院与方塔"],
    "petra-treasury": ["下层六柱与门廊", "圆亭与断开山花", "天然砂岩层理", "前庭台阶与门槛"],
    "burj-khalifa": ["Y 形三翼扶壁基座", "螺旋退台抗风阶梯", "200 米伸缩钢构塔尖", "裙房入口与雨棚"],
    "cheong-wa-dae": ["十五万片青瓦八作顶", "花岗岩柱廊与迎宾门廊", "世宗室与忠武室侧翼", "门廊檐底与彩画"],
    "potala-palace": ["红宫主殿与鎏金铜顶群", "收分白宫与边玛墙", "红山岩基与之字形石阶", "德阳厦东平台与入口"],
    "hungarian-parliament": ["96 米十六瓣肋拱穹顶", "对称双议会厅红顶翼楼", "多瑙河滨尖拱长廊与尖塔林", "科苏特广场三券主入口"],
    "white-house": ["南侧半圆爱奥尼柱廊", "北侧古典山花门廊", "帕拉第奥窗楣与东西柱廊", "南台弧梯与底层券口"],
    "brasilia-cathedral": ["十六根双曲白色混凝土拱肋", "蓝绿彩绘玻璃穹幕与十字架", "环形水池、钟楼与蛋形洗礼堂", "下沉坡道与入口暗廊"],
    "great-mosque-djenne": ["三塔祈祷墙与鸵鸟蛋塔饰", "外露棕榈木脚手梁（Toron）", "生土高台与北入口", "西内院、平屋顶与通风陶盖"],
}
NAMES = {"pisa-tower":"比萨斜塔","chichen-itza":"库库尔坎神庙","sydney-opera":"悉尼歌剧院",
         "golden-gate-bridge":"金门大桥","eiffel":"埃菲尔铁塔","elizabeth-tower":"伊丽莎白塔",
         "parthenon":"帕特农神庙","temple-of-heaven":"天坛祈年殿","taj-mahal":"泰姬陵",
         "giza-pyramid":"胡夫金字塔","colosseum":"罗马斗兽场","empire-state":"帝国大厦","sagrada-familia":"圣家堂",
         "angkor-wat":"吴哥窟","petronas-towers":"吉隆坡双子塔","st-basils":"圣巴西尔大教堂",
         "hagia-sophia":"圣索菲亚大教堂","neuschwanstein":"新天鹅堡","petra-treasury":"佩特拉卡兹尼神殿",
         "burj-khalifa":"哈利法塔","cheong-wa-dae":"青瓦台本馆","potala-palace":"布达拉宫",
         "hungarian-parliament":"匈牙利国会大厦","white-house":"白宫",
         "brasilia-cathedral":"巴西利亚大教堂","great-mosque-djenne":"杰内大清真寺"}

def button(page, name):
    return page.get_by_role("button", name=name, exact=True)

def focus_hotspot(page, label):
    marker = button(page, f"查看结构细节：{label}")
    if marker.is_visible():
        marker.click()
    else:
        button(page, "建筑介绍").click()
        page.get_by_role("button").filter(has_text=f"{label}聚焦").click()
        button(page, "收起介绍").click()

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
    return frame_summary(frames)

def frame_summary(frames):
    times = [b["time"] - a["time"] for a, b in zip(frames, frames[1:])]
    updates = [frame for frame in frames if frame["shadowUpdate"]]
    return {"n":len(times), "medianMs":statistics.median(times),
        "p95Ms":sorted(times)[math.ceil(len(times) * .95)-1],
        "longOver32Ms":sum(t > 32 for t in times),
        "medianCpuSubmitMs":statistics.median(f["submitMs"] for f in frames),
        "lastCalls":frames[-1]["calls"], "lastTriangles":frames[-1]["triangles"],
        "shadowUpdateFrames":len(updates), "maxShadowCalls":max((f["calls"] for f in updates),default=None),
        "maxShadowTriangles":max((f["triangles"] for f in updates),default=None)}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dev", default="http://127.0.0.1:3000/")
    parser.add_argument("--production", default="http://127.0.0.1:4173/")
    parser.add_argument("--landmark", choices=list(FOCUS), default="pisa-tower")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    landmark = args.landmark
    selected = LANDING + f'[data-mode="building:{landmark}"]'
    close_target = {
        "golden-gate-bridge": ("桥面下的加劲桁架", .22, .016, .0015),
        "eiffel": ("四向基底拱脚", .8, .04, .006),
        "elizabeth-tower": ("四面钟盘", .55, .04, .004),
        "parthenon": ("8×17 多立克围廊", .48, .035, .004),
        "temple-of-heaven": ("朱红列柱殿身", .48, .035, .004),
        "taj-mahal": ("高耸尖拱门廊", .48, .035, .004),
        "giza-pyramid": ("北面原入口与盗洞", .48, .035, .004),
        "colosseum": ("四层券柱式外墙", .48, .035, .004),
        "empire-state": ("五层街区基座", .48, .028, .004),
        "sagrada-familia": ("诞生立面", .48, .028, .004),
        "angkor-wat": ("叠涩回廊", .48, .028, .004),
        "petronas-towers": ("41–42 层双层空中天桥", .42, .028, .004),
        "st-basils": ("西面阶梯门廊", .55, .029, .004),
        "hagia-sophia": ("西侧双前厅", .56, .026, .004),
        "neuschwanstein": ("红砖阶梯山墙门楼", .48, .022, .004),
        "petra-treasury": ("前庭台阶与门槛", .51, .025, .004),
        "burj-khalifa": ("裙房入口与雨棚", .36, .016, .003),
        "cheong-wa-dae": ("花岗岩柱廊与迎宾门廊", .45, .020, .004),
        "potala-palace": ("德阳厦东平台与入口", .49, .022, .004),
        "hungarian-parliament": ("科苏特广场三券主入口", .46, .021, .004),
        "white-house": ("帕拉第奥窗楣与东西柱廊", .42, .021, .004),
        "brasilia-cathedral": ("下沉坡道与入口暗廊", .46, .020, .004),
        "great-mosque-djenne": ("外露棕榈木脚手梁（Toron）", .46, .020, .004),
    }.get(landmark)
    output = args.output or ROOT.parent / landmark
    shots = output / 'acceptance'
    shots.mkdir(parents=True,exist_ok=True)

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
        if close_target:
            focus_hotspot(page, close_target[0])
            page.wait_for_timeout(1000)
        box = page.locator(selected).bounding_box()
        x,y = box["width"]*.60, box["y"]+box["height"]*.44
        page.mouse.move(x,y)
        for _ in range(6):
            page.mouse.wheel(0,-2250)
            page.wait_for_timeout(55)
        page.wait_for_timeout(700)
        near = page.evaluate("window.landmarkSample")
        assert math.dist(near["position"], near["target"]) < (close_target[1] if close_target else 2.4 if landmark == "pisa-tower" else 4.1), near
        if close_target:
            page.evaluate("window.landmarkFrames = []")
        page.mouse.down()
        if close_target:
            for step in range(1, 122):
                page.mouse.move(x + step * 1.24, y + step * .14)
                page.wait_for_timeout(8)
        else:
            page.mouse.move(x+160,y+20,steps=16)
        page.mouse.up()
        page.wait_for_timeout(350)
        orbited = page.evaluate("window.landmarkSample")
        assert math.dist(near["position"],orbited["position"]) > (close_target[2] if close_target else .12 if landmark == "sydney-opera" else .18), (near,orbited)
        page.screenshot(path=shots / "max-zoom-orbit.png")
        user_drag = None
        if close_target:
            user_drag = frame_summary(page.evaluate("window.landmarkFrames.splice(0, 121)"))
            page.evaluate("window.landmarkFrames = null")
            page.mouse.move(x,y)
            page.mouse.down(button="right")
            page.mouse.move(x+130,y+22,steps=12)
            page.mouse.up(button="right")
            page.wait_for_timeout(450)
            panned = page.evaluate("window.landmarkSample")
            assert math.dist(orbited["target"],panned["target"]) > close_target[3], panned
            user_drag["panTargetShift"] = math.dist(orbited["target"],panned["target"])

        button(page,"全景").click()
        focus_samples = {}
        detail_orbit = None
        for label in FOCUS[landmark]:
            focus_hotspot(page, label)
            page.wait_for_timeout(1000)
            assert page.get_by_text(f"结构观察点 · {label}", exact=True).is_visible()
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
        if close_target:
            page.evaluate("location.hash='#landmarks'")
            page.locator(GLOBE).wait_for()
            select(page, landmark)
            page.wait_for_function("(id)=>window.landmarkSample?.id===id", arg=landmark)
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
        if landmark == "sydney-opera" or close_target:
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
            narrow.wait_for_timeout(450)
            touch = context.new_cdp_session(narrow)
            old = narrow.evaluate("window.landmarkSample")
            graph = narrow.locator(selected + " canvas").bounding_box()
            assert graph is not None
            center = narrow.evaluate("""([rect, offsets]) => {
                const canvasHit = (x, y) => document.elementFromPoint(x, y)?.tagName === 'CANVAS';
                for (const height of [.4, .34, .48, .3, .55]) {
                    const y = rect.y + rect.height * height;
                    for (const width of [.5, .45, .55, .37, .63]) {
                        const x = rect.x + rect.width * width;
                        if (offsets.every(dx => canvasHit(x + dx, y) && canvasHit(x - dx, y))) return [x, y];
                    }
                }
                return null;
            }""", [graph, [25, 36, 47, 58, 69, 80, 91, 102]])
            assert center, (width, graph)
            cx, cy = center
            def dispatch(kind, spread):
                pts = [{"x":cx+sign*spread,"y":cy,"id":j} for j,sign in enumerate([-1,1])]
                touch.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":[] if kind=="touchEnd" else pts})
            dispatch("touchStart",25)
            for span in [36,47,58,69,80,91,102]:
                dispatch("touchMove",span)
            dispatch("touchEnd",0)
            narrow.wait_for_timeout(380)
            new = narrow.evaluate("window.landmarkSample")
            assert math.dist(old["position"],old["target"]) > math.dist(new["position"],new["target"]), (width, old, new)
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
        "viewport":{"width":1440,"height":900},"dpr":1,
        "staticRenderLoop":idle,"rotatingRenderLoop":orbit,"near":near,"orbitedNear":orbited,
        "userDrag":user_drag,
        "focus":focus_samples,"detailOrbit":detail_orbit,
        "gpuResources":{"initial":globe,"afterFirst":globe_after,"afterSwitches":final_globe},
        "productionResources":resources,"focusAfterEscape":focused,"narrow":mobile,"recovery":recover,
        "webglUnavailableFallback":"visible, dossier usable","errors":errors+prod_errors}
    (output / "acceptance.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({k:result[k] for k in ["browser","renderer","staticRenderLoop","rotatingRenderLoop","productionResources","errors"]},ensure_ascii=False))

if __name__ == "__main__":
    main()
