"""Speed checks: the built game against its budgets. Exits non-zero when one is broken, so run it before merging and
again after the map grows.

    npm run build && python3 tools/speed-check.py dist [--gpu] [--json out.json]

Opens dist/index.html (the hosted build: world tiles fetched as needed) in headless Chromium and measures:
  - start-up: seconds until the game is ready, and the style's build time
  - memory: the JS heap after start, and after a walk
  - each zoom: draw calls, triangles and textures in one frame
  - a walk (ArrowUp, then Right, then Down, 108 steps of 1/24 s): the time a step takes, median and 90th percentile
  - a jump across the map (as a route or an address does): seconds until the ground round him is printed

Without --gpu it renders in software (SwiftShader, as in CI and the cloud workspace): the budgets below are for that and
are loose; a real GPU is several times faster. The numbers to watch are the ones that grow with the map: start-up,
memory, and the draw calls at the map zoom. Those must not grow when more tiles are added, since only the tiles round
the walker are loaded. Needs Playwright (pip install playwright; playwright install chromium).
"""
import argparse, collections, functools, http.server, json, sys, threading, time

# software rendering (SwiftShader) budgets; measured December 2026 at about 60-70 % of each
BUDGET = {
    'readySec': 8,
    'buildMs': 6000,
    'heapMB': 160,
    'heapAfterWalkMB': 190,
    'calls': {'close': 1400, 'street': 1500, 'neighbourhood': 2200, 'map': 5000},
    'stepMedianMs': 45,
    'stepP90Ms': 110,
    'jumpGroundSec': 12,
}


def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('root')
    ap.add_argument('--gpu', action='store_true')
    ap.add_argument('--json')
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    srv = serve(a.root)
    gl = ['--use-gl=angle', '--ignore-gpu-blocklist'] if a.gpu else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=gl + ['--enable-precise-memory-info'])
        pg = b.new_page(viewport={'width': 1100, 'height': 700})
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        t0 = time.time()
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html?capture&season=autumn')
        pg.wait_for_function('window.__capture && window.__capture.ready', timeout=240000)
        out['readySec'] = round(time.time() - t0, 1)
        out['buildMs'] = pg.evaluate('window.__papercraft.buildMs')
        out['tilesAtStart'] = pg.evaluate('window.__game.map.tiles().length')
        pg.evaluate('window.__papercraft.step(3)')
        out['heapMB'] = pg.evaluate('Math.round(performance.memory.usedJSHeapSize / 1e6)')
        out['calls'], out['triangles'], out['textures'] = {}, {}, {}
        for z in BUDGET['calls']:
            r = pg.evaluate("""(z) => { const P = window.__papercraft; window.__capture.zoom(z); P.step(4);
              P.renderer.info.autoReset = false; P.renderer.info.reset(); P.step(1 / 60); const i = P.renderer.info;
              P.renderer.info.autoReset = true; return [i.render.calls, i.render.triangles, i.memory.textures]; }""", z)
            out['calls'][z], out['triangles'][z], out['textures'][z] = r
        pg.evaluate("window.__capture.zoom('street')")
        times = []
        for key, n in [('ArrowUp', 36), ('ArrowRight', 36), ('ArrowDown', 36)]:
            pg.keyboard.down(key)
            for _ in range(n):
                times.append(pg.evaluate('(() => { const t0 = performance.now(); window.__papercraft.step(1/24); return performance.now() - t0; })()'))
            pg.keyboard.up(key)
        times.sort()
        out['stepMedianMs'] = round(times[len(times) // 2])
        out['stepP90Ms'] = round(times[int(len(times) * 0.9)])
        out['heapAfterWalkMB'] = pg.evaluate('Math.round(performance.memory.usedJSHeapSize / 1e6)')
        # a jump to the far corner of the play area: how long until the ground round him is printed
        moved = pg.evaluate("""(async () => { const g = window.__game, r = g.map.region, h = g.state.hero;
          const tx = h.x > (r.x0 + r.x1) / 2 ? r.x0 + 40 : r.x1 - 40, tz = h.z > (r.z0 + r.z1) / 2 ? r.z0 + 40 : r.z1 - 40;
          for (let i = 0; i < 80; i++) if (await g.goTo(tx + (i % 9) * 2, tz + Math.floor(i / 9) * 2)) return true;
          return false; })()""")
        t1 = time.time()
        done = False
        while moved and time.time() - t1 < 60 and not done:
            done = pg.evaluate("""(() => { window.__papercraft.step(1 / 30); const s = window.__style.stats?.().chunks;
              return Boolean(s) && s.waiting === 0; })()""")
        out['jumpGroundSec'] = round(time.time() - t1, 1) if moved and done else None
        if moved and not done:
            errors.append('the ground round him was not printed within 60 s of a jump')
        out['tilesAfterJump'] = pg.evaluate('window.__game.map.tiles().length')
        out['errors'] = errors[:5]
        b.close()

    broken = []
    for k, limit in BUDGET.items():
        if isinstance(limit, dict):
            broken += [f'{k}.{z}: {out[k][z]} > {lim}' for z, lim in limit.items() if out[k][z] > lim]
        elif out.get(k) is not None and out[k] > limit:
            broken.append(f'{k}: {out[k]} > {limit}')
    if errors:
        broken.append(f'page errors: {errors[:3]}')
    print(json.dumps(out, indent=1))
    if a.json:
        with open(a.json, 'w') as f:
            json.dump(out, f, indent=1)
    print('\n'.join(['OVER BUDGET:'] + broken) if broken else 'all within budget')
    sys.exit(1 if broken else 0)


if __name__ == '__main__':
    main()
