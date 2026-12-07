// "Teste com sua foto": the scene light is read from the original file's EXIF
// (the canvas below drops it), the photo is scaled down in a canvas, then
// rendered by the engine in a Web Worker. Nothing leaves the visitor's device.
const $ = (s) => document.querySelector(s)
const MAX_PIXELS = 1_200_000

export function start(cameras) {
  const sel = $("#demoCam")
  sel.append(...cameras.map((c) => new Option(c.name, c.id)))
  sel.value = "contax-t2"
  const status = $("#demoStatus")
  let worker = null
  let input = null
  let busy = false
  let lastUrl = null

  const shutter = (s) => (s >= 1 ? `${s} s` : `1/${Math.round(1 / s)} s`)
  const evSel = $("#demoEv")
  const exifOpt = new Option("", "exif")

  const ask = (msg, transfer = []) =>
    new Promise((resolve) => {
      worker ??= new Worker("worker.js")
      worker.onmessage = (e) => resolve(e.data)
      worker.onerror = (e) => resolve({ ok: false, error: e.message || "falha ao carregar o motor" })
      worker.postMessage(msg, transfer)
    })

  // the photo's own light, when its EXIF has it: becomes the first choice
  async function readScene(file) {
    if (evSel.value === "exif") evSel.value = "13"
    exifOpt.remove()
    const res = await ask({ type: "scene", bytes: new Uint8Array(await file.arrayBuffer()) })
    if (!res.ok || !res.scene.measured) return false
    const ev = res.scene.ev100
    exifOpt.text = `Da foto, pelo EXIF (EV ${ev.toFixed(1).replace(".", ",")})`
    exifOpt.dataset.ev = String(ev)
    evSel.prepend(exifOpt)
    evSel.value = "exif"
    $("#demoFlash").checked = res.scene.flashFired
    return true
  }

  async function load(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      status.textContent = "Use uma foto JPEG, PNG ou WebP."
      return
    }
    status.textContent = "Preparando a foto…"
    const fromExif = await readScene(file)
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" })
    const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height)))
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k))
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    input = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.95 })).arrayBuffer())
    $("#dropText").textContent = `${file.name} · ${c.width}×${c.height}`
    $("#run").disabled = false
    status.textContent = fromExif
      ? "Pronto. A luz da cena veio do EXIF da foto; dá para trocar. Toque em Revelar."
      : "Pronto. A foto não tem EXIF de exposição: escolha a luz da cena e toque em Revelar."
  }

  async function run() {
    if (!input || busy) return
    busy = true
    $("#run").disabled = true
    const cam = cameras.find((c) => c.id === sel.value)
    status.textContent = `Revelando como ${cam.name}…`
    const profile = await fetch(`profiles/${cam.id}.json`).then((r) => r.text())
    const ev = evSel.value === "exif" ? Number(exifOpt.dataset.ev) : evSel.value === "" ? NaN : Number(evSel.value)
    const res = await ask({ type: "render", bytes: input.slice(), profile, ev, flash: $("#demoFlash").checked, maxPixels: MAX_PIXELS })
    busy = false
    $("#run").disabled = false
    if (!res.ok) {
      status.textContent = `Não foi possível revelar: ${res.error}`
      return
    }
    if (lastUrl) URL.revokeObjectURL(lastUrl)
    lastUrl = URL.createObjectURL(new Blob([res.jpeg], { type: "image/jpeg" }))
    $("#demoImg").src = lastUrl
    $("#demoImg").hidden = false
    $("#demoPlaceholder").hidden = true
    const i = res.info
    $("#demoExpo").textContent = `${cam.name} · ${i.width}×${i.height} · ISO ${i.iso} · ${shutter(i.shutterS)} · f/${i.fNumber} · cena EV ${i.sceneEv100.toFixed(1)} · erro ${i.errorStops >= 0 ? "+" : ""}${i.errorStops} EV${i.shakePx >= 1 ? ` · tremido ${Math.round(i.shakePx)} px` : ""} · ${i.note}`
    const save = $("#demoSave")
    save.href = lastUrl
    save.download = `vintage-camera-${cam.id}.jpg`
    save.hidden = false
    status.textContent = `Revelada em ${(res.ms / 1000).toFixed(1)} s no seu navegador.`
  }

  $("#file").addEventListener("change", (e) => load(e.target.files[0]))
  const drop = $("#drop")
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over") })
  drop.addEventListener("dragleave", () => drop.classList.remove("over"))
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); load(e.dataTransfer.files[0]) })
  $("#run").addEventListener("click", run)
}
