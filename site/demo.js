// "Teste com sua foto": the photo is scaled down in a canvas, then rendered by
// the engine in a Web Worker. Nothing leaves the visitor's device.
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

  async function load(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      status.textContent = "Use uma foto JPEG, PNG ou WebP."
      return
    }
    status.textContent = "Preparando a foto…"
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" })
    const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height)))
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k))
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    input = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.95 })).arrayBuffer())
    $("#dropText").textContent = `${file.name} · ${c.width}×${c.height}`
    $("#run").disabled = false
    status.textContent = "Pronto. Escolha a câmera e a luz, e toque em Revelar."
  }

  async function run() {
    if (!input || busy) return
    busy = true
    $("#run").disabled = true
    const cam = cameras.find((c) => c.id === sel.value)
    status.textContent = `Revelando como ${cam.name}…`
    const profile = await fetch(`profiles/${cam.id}.json`).then((r) => r.text())
    worker ??= new Worker("worker.js")
    const res = await new Promise((resolve) => {
      worker.onmessage = (e) => resolve(e.data)
      worker.onerror = (e) => resolve({ ok: false, error: e.message || "falha ao carregar o motor" })
      worker.postMessage({ bytes: input.slice(), profile, ev: Number($("#demoEv").value), flash: $("#demoFlash").checked, maxPixels: MAX_PIXELS })
    })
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
    $("#demoExpo").textContent = `${cam.name} · ${i.width}×${i.height} · ISO ${i.iso} · ${shutter(i.shutterS)} · f/${i.fNumber} · erro ${i.errorStops >= 0 ? "+" : ""}${i.errorStops} EV · ${i.note}`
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
