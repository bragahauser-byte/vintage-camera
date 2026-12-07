// Runs the engine (engine.js, compiled from Dart) off the page's thread.
importScripts("engine.js")
onmessage = (e) => {
  const { bytes, profile, ev, flash, maxPixels } = e.data
  const t = performance.now()
  try {
    const r = self.vcRender(bytes, profile, ev, flash, maxPixels)
    postMessage({ ok: true, ms: Math.round(performance.now() - t), info: JSON.parse(r.info), jpeg: r.jpeg }, [r.jpeg.buffer])
  } catch (err) {
    postMessage({ ok: false, error: String(err && err.message ? err.message : err) })
  }
}
