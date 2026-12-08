// The gallery lives in this browser (IndexedDB): photos, videos and frames
// never leave the device unless you download or share them.
//   item: {id, kind: "photo" | "video" | "frame", camera, cameraName, created,
//          blob, thumb, original?, info?}
const DB = "vintage-camera"
let dbp = null

function open() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore("items", { keyPath: "id", autoIncrement: true })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbp
}
async function tx(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction("items", mode)
    const r = fn(t.objectStore("items"))
    t.oncomplete = () => resolve(r?.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error ?? new Error("armazenamento cheio ou indisponível"))
  })
}

export const add = (item) => tx("readwrite", (s) => s.add({ created: Date.now(), ...item }))
export const remove = (id) => tx("readwrite", (s) => s.delete(id))
export const get = (id) => tx("readonly", (s) => s.get(id))
export async function list() {
  const all = (await tx("readonly", (s) => s.getAll())) ?? []
  return all.sort((a, b) => b.created - a.created)
}
export async function latest() {
  return (await list())[0] ?? null
}

/** small JPEG thumbnail of an image or video frame source */
export async function thumbOf(source, w, h, size = 320) {
  const k = size / Math.max(w, h)
  const c = new OffscreenCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)))
  c.getContext("2d").drawImage(source, 0, 0, c.width, c.height)
  return c.convertToBlob({ type: "image/jpeg", quality: 0.8 })
}
