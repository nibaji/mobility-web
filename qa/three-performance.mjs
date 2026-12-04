import assert from 'node:assert/strict';

function trackWebGL() {
  const getContext = HTMLCanvasElement.prototype.getContext;
  const probe = { context: null, backend: 'not reported', pending: [], gpu: [], tasks: [], capture: false };
  window.mobilityPerformance = probe;
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    const gl = getContext.call(this, kind, ...args);
    if (kind !== 'webgl2' || !gl || probe.context) return gl;
    probe.context = gl;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    if (debug) probe.backend = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    probe.timerSupported = Boolean(timer);
    const clear = gl.clear.bind(gl);
    let taskOpen = false;

    function collect() {
      if (!timer) return;
      const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
      if (disjoint) {
        probe.pending.forEach((query) => gl.deleteQuery(query));
        probe.pending.length = 0;
        probe.gpu.length = 0;
        return;
      }
      while (probe.pending.length && gl.getQueryParameter(probe.pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const query = probe.pending.shift();
        const result = gl.getQueryParameter(query, gl.QUERY_RESULT);
        if (result > 0) probe.gpu.push(result / 1e6);
        gl.deleteQuery(query);
      }
    }

    probe.collect = collect;
    gl.clear = function (...values) {
      // Three.js clears both the shadow target and the main framebuffer in one
      // synchronous draw. End the bracket after it submits both sets of calls.
      if (probe.capture && !taskOpen) {
        const start = performance.now();
        taskOpen = true;
        collect();
        const query = timer && gl.createQuery();
        if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        queueMicrotask(() => {
          if (query) {
            gl.endQuery(timer.TIME_ELAPSED_EXT);
            probe.pending.push(query);
          }
          probe.tasks.push(performance.now() - start);
          taskOpen = false;
        });
      }
      return clear(...values);
    };
    return gl;
  };
}

function summarize(samples) {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q) => Number(sorted[Math.ceil(q * sorted.length) - 1].toFixed(2));
  return { samples: samples.length, p50: at(.5), p95: at(.95) };
}

export async function measureWebGL(browser, base) {
  const viewport = { width: 1440, height: 900 };
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  try {
    await context.addInitScript(trackWebGL);
    const page = await context.newPage();
    await page.goto(`${base}/#exercise/22/inspect`);
    await page.getByRole('combobox', { name: 'Experimental renderer' }).selectOption('3d');
    const canvas = page.locator('canvas[role="img"]');
    await canvas.waitFor();
    await page.waitForFunction(() => window.mobilityPerformance.context);
    const drawingBuffer = await canvas.evaluate(({ width, height }) => ({ width, height }));
    // Warm shaders and shadow textures before collecting samples.
    await page.getByRole('slider', { name: 'Movement progress' }).fill('500');
    await page.getByRole('slider', { name: 'Movement progress' }).fill('0');
    const timing = await page.getByRole('button', { name: 'Play', exact: true }).evaluate(async (play) => {
      const probe = window.mobilityPerformance;
      const intervals = [];
      probe.capture = true;
      play.click();
      await new Promise((resolve) => {
        let previous;
        function frame(now) {
          if (previous !== undefined) intervals.push(now - previous);
          previous = now;
          if (intervals.reduce((total, interval) => total + interval, 0) >= 1800) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      probe.capture = false;
      for (let sample = 0; sample < 15 && probe.pending.length; sample++) {
        await new Promise(requestAnimationFrame);
        probe.collect();
      }
      return { intervals, tasks: probe.tasks, gpu: probe.gpu, backend: probe.backend, timerSupported: probe.timerSupported };
    });
    assert.ok(timing.tasks.length > 5, 'measure real browser-driven 3D playback');
    return {
      browser: browser.version(), viewport, drawingBuffer, backend: timing.backend, timerSupported: timing.timerSupported,
      frameIntervalMs: summarize(timing.intervals),
      drawTaskMs: summarize(timing.tasks),
      gpuTimerMs: summarize(timing.gpu),
    };
  } finally {
    await context.close();
  }
}
