// Runs the engine (engine.js, compiled from Dart) off the page's thread.
//   {type: "scene", bytes}  → the scene light in the photo's EXIF
//   {type: "render", ...}   → the photo as the chosen camera
importScripts("engine.js")
onmessage = (e) => {
  const m = e.data
  const t = performance.now()
  try {
    if (m.type === "scene") {
      postMessage({ ok: true, scene: JSON.parse(self.vcScene(m.bytes)) })
      return
    }
    const r = self.vcRender(m.bytes, m.profile, m.ev, m.flash, m.maxPixels)
    postMessage({ ok: true, ms: Math.round(performance.now() - t), info: JSON.parse(r.info), jpeg: r.jpeg }, [r.jpeg.buffer])
  } catch (err) {
    postMessage({ ok: false, error: String(err && err.message ? err.message : err) })
  }
}
