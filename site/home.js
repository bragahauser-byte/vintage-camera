// The home screen's background and clock.
//
// The background is our own fragment shader: wide bands of film light (paper
// cream, amber, burnt orange, dusk blue) that grow out of a point below the
// screen, very slowly, with a soft drift so the rings are never perfect. It
// is drawn at a fraction of the screen's resolution (the bands are smooth, so
// nothing is lost) and only while the home is on screen and the tab visible.
// The phase comes from a start time kept for the session, so leaving the home
// and coming back continues the movement instead of restarting it. With
// "reduce motion" one still frame is drawn. Without WebGL the CSS gradient of
// .home stays.

const CYCLE_S = 26 // one full band passes in 26 s: calm, but visibly alive
const START_KEY = "vintage-camera/home-t0"

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 uRes; uniform float uPhase; uniform float uTime;
// palette, linear-ish sRGB: cream paper, amber, burnt orange (halation), dusk blue
const vec3 C0 = vec3(0.925, 0.851, 0.776);
const vec3 C1 = vec3(0.851, 0.604, 0.282);
const vec3 C2 = vec3(0.690, 0.306, 0.157);
const vec3 C3 = vec3(0.176, 0.318, 0.471);
vec3 palette(float t) {
  t = fract(t) * 4.0;
  float k = fract(t); k = k * k * (3.0 - 2.0 * k);
  if (t < 1.0) return mix(C0, C1, k);
  if (t < 2.0) return mix(C1, C2, k);
  if (t < 3.0) return mix(C2, C3, k);
  return mix(C3, C0, k);
}
float hash(vec2 q) { q = fract(q * vec2(443.897, 441.423)); q += dot(q, q.yx + 19.19); return fract((q.x + q.y) * q.x); }
void main() {
  float aspect = uRes.x / uRes.y;
  vec2 q = vec2((uv.x - 0.5) * aspect, uv.y);
  // the source sits below the bottom edge and drifts a little
  vec2 c = vec2(0.08 * sin(uTime * 0.031), -0.62 + 0.05 * sin(uTime * 0.023));
  vec2 d = q - c;
  d.x *= 0.82;
  float r = length(d);
  // gentle warp so the bands breathe instead of being perfect circles
  r += 0.035 * sin(atan(d.y, d.x) * 3.0 + uTime * 0.05) * r;
  vec3 col = palette(r * 0.72 - uPhase);
  // a slow vertical falloff: deeper at the top
  col *= mix(0.74, 1.0, smoothstep(1.15, 0.2, uv.y * 1.0 + 0.1));
  // ordered dither against banding on 8-bit screens
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`

export function startHome({ canvas, home, clock, place }) {
  // ── clock: the visitor's own time, with the place their browser reports ──
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""
  const city = tz.split("/").pop()?.replace(/_/g, " ") ?? ""
  place.textContent = city
  const fmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  let clockTimer = 0
  const tick = () => {
    const now = new Date()
    clock.textContent = fmt.format(now)
    clock.dateTime = now.toISOString()
    clockTimer = setTimeout(tick, 1000 - (now.getMilliseconds() % 1000) + 5)
  }

  // ── background ──
  let gl = null, prog = null, u = {}
  try {
    gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" })
    if (gl) {
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      prog = gl.createProgram()
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      gl.useProgram(prog)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, "p")
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      for (const n of ["uRes", "uPhase", "uTime"]) u[n] = gl.getUniformLocation(prog, n)
    }
  } catch {
    gl = null
  }
  if (!gl) canvas.hidden = true

  let t0 = Number(sessionStorage.getItem(START_KEY))
  if (!t0) {
    t0 = Date.now()
    try { sessionStorage.setItem(START_KEY, String(t0)) } catch {}
  }
  const still = matchMedia("(prefers-reduced-motion: reduce)")
  let raf = 0, running = false, last = 0

  function resize() {
    // a third of the device pixels is plenty for smooth bands, and cheap
    const k = Math.min(1, (devicePixelRatio || 1)) * 0.34
    const w = Math.max(64, Math.round(innerWidth * k)), h = Math.max(64, Math.round(innerHeight * k))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }
  function draw() {
    if (!gl) return
    resize()
    const t = (Date.now() - t0) / 1000
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(u.uRes, canvas.width, canvas.height)
    gl.uniform1f(u.uPhase, still.matches ? 0.18 : t / CYCLE_S)
    gl.uniform1f(u.uTime, still.matches ? 0 : t)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function frame(now) {
    if (!running) return
    // 30 frames a second is smooth for this speed and halves the GPU work
    if (now - last >= 32) {
      last = now
      draw()
    }
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (running) return
    running = true
    tick()
    if (still.matches || !gl) { draw(); return }
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
    clearTimeout(clockTimer)
  }
  const sync = () => (!home.hidden && !document.hidden ? start() : stop())
  document.addEventListener("visibilitychange", sync)
  addEventListener("resize", () => { if (running) draw() })
  still.addEventListener?.("change", () => { stop(); sync() })
  new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ["hidden"] })
  sync()
  return { start, stop }
}
