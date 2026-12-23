// Poster Studio — projects saved in this browser, in a database of their own.
// The gallery's database (store.js) is never upgraded or written by this file:
// a problem here cannot reach the photos.
//   project: {id, name, created, updated, format, boards, thumb}
//   asset:   {id, name, w, h, blob}            a file brought from the device
//            {id, name, w, h, gallery, part}   a photo of the gallery, by reference
const DB = "vintage-camera-posters"
let dbp = null
function open() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore("projects", { keyPath: "id" })
      req.result.createObjectStore("assets", { keyPath: "id" })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbp = null; reject(req.error) }
  })
  return dbp
}
async function tx(name, mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(name, mode)
    const r = fn(t.objectStore(name))
    t.oncomplete = () => resolve(r?.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error ?? new Error("armazenamento cheio ou indisponível"))
  })
}
const put = (name, v) => tx(name, "readwrite", (s) => s.put(v))
// Some browsers refuse a Blob in IndexedDB (WebKit in private windows). The
// bytes themselves are always accepted.
const FULL = "QuotaExceededError"
export async function saveProject(p) {
  try { return await put("projects", p) } catch (e) {
    if (e?.name === FULL || !p.thumb) throw e
    return put("projects", { ...p, thumb: null })
  }
}
export async function saveAsset(a) {
  try { return await put("assets", a) } catch (e) {
    if (e?.name === FULL || !a.blob) throw e
    return put("assets", { ...a, blob: null, bytes: await a.blob.arrayBuffer(), type: a.blob.type })
  }
}
export async function getAsset(id) {
  const a = await tx("assets", "readonly", (s) => s.get(id))
  return a?.bytes ? { ...a, blob: new Blob([a.bytes], { type: a.type }) } : a
}
export const getProject = (id) => tx("projects", "readonly", (s) => s.get(id))
export const removeProject = (id) => tx("projects", "readwrite", (s) => s.delete(id))
export const listProjects = async () => ((await tx("projects", "readonly", (s) => s.getAll())) ?? []).sort((a, b) => b.updated - a.updated)
export const assetKeys = async () => (await tx("assets", "readonly", (s) => s.getAllKeys())) ?? []
export const removeAsset = (id) => tx("assets", "readwrite", (s) => s.delete(id))

export const assetsOf = (project) => new Set(Object.values(project.boards).flatMap((b) => b.layers.map((l) => l.asset).filter(Boolean)))
/** drops the files no saved project uses; keep: ids in use right now */
export async function sweep(keep = new Set()) {
  const used = new Set(keep)
  for (const p of await listProjects()) for (const id of assetsOf(p)) used.add(id)
  for (const id of await assetKeys()) if (!used.has(id)) await removeAsset(id)
}
