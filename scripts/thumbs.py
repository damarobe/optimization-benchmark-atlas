"""Render card thumbnails from each problem's live 3-D viewport.

Usage: python3 -m http.server 8765 &   then   python3 scripts/thumbs.py [--chrome /path/to/chrome]
Requires: pip install playwright pillow
"""
import asyncio, io, sys, pathlib
from playwright.async_api import async_playwright
from PIL import Image

IDS = ['weldedbeam', 'pressurevessel', 'springdesign', 'threebartruss', 'speedreducer', 'geartrain', 'cantileverbeam',
       'truss10', 'himmelblau', 'eld3', 'lennardjones', 'fmsynth', 'polyphase', 'antennaula', 'ik6dof',
       'heatexchanger', 'tubularcolumn', 'ibeam', 'haverly', 'carsideimpact', 'truss25',
       'gascycle', 'reactornetwork', 'truss17', 'truss72',
       'discclutch', 'corrugatedbulkhead', 'rollingbearing', 'eld13',
       'tersoffb', 'tersoffc', 'rcbeam', 'helicalspring', 'steppedcantilever10', 'speedreducer9', 'sellar', 'satellitedesign', 'borehole', 'wingweight', 'columnbuckling', 'allison', 'eulerbeam', 'eulerbeammixed', 'miniaerowing', 'car', 'pearl', 'truss25d', 'truss72d4', 'truss72d1', 'qpowermodel', 'reactivitymodel', 'portfolioport2', 'thinnedarray', 'truss120d', 'truss200d', 'planetarygear', 'stepconepulley', 'robotgripper', 'hydrostaticbearing', 'fourstagegearbox', 'truss10freq', 'springcec30', 'pistonlever', 'hen1', 'hen2', 'alkylation', 'blendpool', 'nonsharpsep', 'processsynth1', 'processsynth2', 'flowsheet', 'tworeactor', 'processsynth7', 'processdesign', 'batchplant', 'refrigeration', 'topology', 'wdstrn', 'wdstln', 'wdsbak', 'wdsnyt', 'wdsbla', 'wdshan', 'wdsgoy', 'wdsfos', 'wdspes']
ONLY = [a for a in sys.argv[1:] if not a.startswith('--') and a in IDS]
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'img' / 'thumbs'
BASE = 'http://localhost:8765'


async def main():
    chrome = sys.argv[sys.argv.index('--chrome') + 1] if '--chrome' in sys.argv else None
    if chrome in ONLY: ONLY.remove(chrome)
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        kw = {'args': ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}
        if chrome:
            kw['executable_path'] = chrome
        b = await p.chromium.launch(**kw)
        pg = await b.new_page(viewport={'width': 1500, 'height': 1000}, device_scale_factor=1.5)
        for i in (ONLY or IDS):
            await pg.goto(f'{BASE}/problems/{i}.html')
            await pg.wait_for_timeout(3500)
            await pg.add_style_tag(content='.viewport .hud,.viewport .toolbar,.viewport .legend,.label3d{display:none!important}')
            await pg.wait_for_timeout(400)
            png = await pg.locator('#vp').screenshot()
            im = Image.open(io.BytesIO(png)).convert('RGB')
            w, h = im.size
            tw = int(h * 1.6)
            if tw < w:
                im = im.crop(((w - tw) // 2, 0, (w - tw) // 2 + tw, h))
            im.resize((960, 600), Image.LANCZOS).save(OUT / f'{i}.jpg', quality=84, optimize=True)
            print('thumb', i)
        await b.close()

asyncio.run(main())
