// Runs the engine (engine.js, compiled from Dart) off the page's thread.
//   {id, type: "scene", bytes}               → the scene light in the photo's EXIF
//   {id, type: "expose", profile, ev, flash} → the camera's exposure for a scene
//   {id, type: "render", ...}                → the photo as the chosen camera
// Every answer carries the request's id.
importScripts("engine.js")
onmessage = (e) => {
  const m = e.data
  const id = m.id
  const t = performance.now()
  try {
    if (m.type === "scene") {
      postMessage({ id, ok: true, scene: JSON.parse(self.vcScene(m.bytes)) })
      return
    }
    if (m.type === "expose") {
      postMessage({ id, ok: true, exposure: JSON.parse(self.vcExpose(m.profile, m.ev, m.flash)) })
      return
    }
    const r = self.vcRender(m.bytes, m.profile, m.ev, m.flash, m.maxPixels)
    postMessage({ id, ok: true, ms: Math.round(performance.now() - t), info: JSON.parse(r.info), jpeg: r.jpeg }, [r.jpeg.buffer])
  } catch (err) {
    postMessage({ id, ok: false, error: String(err && err.message ? err.message : err) })
  }
}
