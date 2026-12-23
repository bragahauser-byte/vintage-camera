// HEIC → pixels, for browsers that do not open HEIC (all but Safari). libheif
// is only downloaded when such a file is chosen, and runs in this worker: the
// photo does not leave the device.
importScripts("vendor/libheif/libheif-bundle.js")
self.onmessage = async ({ data }) => {
  try {
    const lib = await (typeof libheif === "function" ? libheif() : libheif)
    const [image] = new lib.HeifDecoder().decode(new Uint8Array(data.bytes))
    if (!image) throw new Error("arquivo HEIC sem imagem")
    const w = image.get_width(), h = image.get_height()
    const out = await new Promise((ok, no) => image.display({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }, (d) => (d ? ok(d) : no(new Error("HEIC não suportado")))))
    self.postMessage({ ok: true, w, h, pixels: out.data.buffer }, [out.data.buffer])
  } catch (e) {
    self.postMessage({ ok: false, error: String(e?.message ?? e) })
  }
}
