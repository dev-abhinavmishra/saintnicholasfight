// ?bench=1: run the fight for a fixed time and report frame times.
// The numbers go to the console and to window.__BENCH. Nothing here runs without the flag.
//
// Address options: ?bench=1   ?q=low|medium|high|ultra   ?res=0.5   ?phase=2   ?seed=N   ?benchSec=20
// The knight cannot die during a bench, so the whole window is spent in the fight with its real moves, effects and list.
const clampSec = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

function percentile(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

export function run(G) {
  const params = new URLSearchParams(location.search);
  const seconds = clampSec(Number(params.get('benchSec')) || 20, 1, 600);
  const warmFrames = Math.max(0, Number(params.get('benchWarm')) || 2);
  const bench = {
    started: false, done: false, ok: false,
    requestedSec: seconds, measuredSec: 0, warmFrames,
    tier: null, quality: null, resolution: null, viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
    anchorAtMs: round(performance.now(), 1), fightStartedAtMs: null, gpu: null, ua: null,
    frames: 0, avgFps: 0, worstFrameMs: 0, p95FrameMs: 0, medianFrameMs: 0, bestFrameMs: 0,
    meanFrameMs: 0, drawCalls: 0, triangles: 0, programs: 0, errors: 0, state: null, phase: null,
  };
  window.__BENCH = bench;
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2');
    if (gl) {
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      bench.gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* only a label */ }
  bench.ua = navigator.userAgent;

  // The player stands still and cannot be hurt: every frame is a real fight frame, and the boss does not stop to a death screen.
  const keepAlive = () => { if (G.player) G.player.god = true; };
  keepAlive();

  let last = 0, t0 = 0, warm = 0, lastState = '';
  const times = [];
  let raf = 0;

  function finish(now) {
    if (bench.done) return;
    bench.done = true;
    bench.running = false;
    const sorted = times.slice().sort((a, b) => a - b);
    const n = times.length, span = t0 && now ? now - t0 : 0;
    const sum = times.reduce((a, b) => a + b, 0);
    const q = G.qualityCtl?.q || {};
    const size = G.render?.size || {};
    Object.assign(bench, {
      ok: n > 0, measuredSec: round(span / 1000, 3), frames: n,
      avgFps: span > 0 ? round((n * 1000) / span, 2) : 0,
      worstFrameMs: n ? round(sorted[n - 1], 2) : 0,
      p95FrameMs: n ? round(percentile(sorted, 0.95), 2) : 0,
      medianFrameMs: n ? round(percentile(sorted, 0.5), 2) : 0,
      bestFrameMs: n ? round(sorted[0], 2) : 0,
      meanFrameMs: n ? round(sum / n, 2) : 0,
      tier: q.tier || G.quality || null,
      quality: { tier: q.tier, eco: q.eco || 0, scale: q.scale, msaa: q.msaa, shadowMap: q.shadowMap, ao: q.ao, bloom: q.bloom, dof: q.dof, godrays: q.godrays, particles: q.particles, snow: q.snow, fur: q.fur, clothHz: q.clothHz },
      resolution: { w: size.w || 0, h: size.h || 0, outW: size.outW || 0, outH: size.outH || 0 },
      drawCalls: G.renderer?.info?.render?.calls || 0,
      triangles: G.renderer?.info?.render?.triangles || 0,
      programs: G.renderer?.info?.programs?.length || 0,
      errors: (window.__errors?.length || 0) + (G.errors?.length || 0),
      state: G.state, phase: G.boss?.phase ?? null,
      fightStartedAtMs: bench.fightStartedAtMs,
    });
    const line = `[bench] ${bench.tier} ${bench.resolution.w}x${bench.resolution.h}  ${bench.avgFps} fps avg  p95 ${bench.p95FrameMs} ms  worst ${bench.worstFrameMs} ms  frames ${bench.frames}  draws ${bench.drawCalls}  tris ${bench.triangles}  (${bench.measuredSec}s)`;
    console.log(line);
    console.log('[bench] ' + JSON.stringify(bench));
    G.bus?.emit?.('bench:done', { bench });
  }

  function observe(now) {
    if (bench.done) return;
    raf = requestAnimationFrame(observe);
    keepAlive();
    const s = G.state;
    // A pause, the letter or the result screen breaks the window: drop `last`, so the gap is not counted as one frame.
    if (s !== 'fight' || G.paused || G.covered) { lastState = s; last = 0; return; }
    if (bench.fightStartedAtMs == null) bench.fightStartedAtMs = round(performance.now(), 1);
    // First frame, or first frame after a break: prime the clock and do not count it.
    if (!last) { last = now; lastState = s; return; }
    if (!bench.started) {
      // Wait for the first real fight frames, then begin the timed window.
      if (warm++ < warmFrames) { last = now; return; }
      bench.started = true; t0 = now; last = now; bench.fightStartedAtMs = round(performance.now(), 1);
      lastState = s;
      return;
    }
    const dt = now - last;
    last = now;
    if (lastState !== s) { lastState = s; return; }
    if (dt > 0) times.push(dt);
    if (now - t0 >= seconds * 1000) finish(now);
  }

  raf = requestAnimationFrame(observe);
  return { bench, cancel() { bench.done = true; cancelAnimationFrame(raf); } };
}
