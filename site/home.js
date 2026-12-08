// The home screen: waves of colour and the clock.
//
// The waves follow the behaviour measured on gasparian.co (8 Dec 2026): rings
// of colour around a centre far below the screen (53.5 % across, 176.5 %
// down), one colour every third of the radius, interpolated, moving outward
// by about 6.4 % of the radius per second (a colour takes ~5.2 s to replace
// the next), never restarting. Our own implementation (a WebGL fragment
// shader), and our own colours: Apple's system colours (Default, light) from
// tokens.css, paired cool with warm, with systemGray6 as the pale band
// between pairs (the reference also has one pale band in three). The sequence
// has 18 stops, so the whole palette passes in about 94 s and then continues.
// The phase is kept for the session: leaving the home and coming back goes on
// where it was. With "reduce motion" one still frame is drawn; without WebGL
// the CSS fallback of .home stays.

const STOPS = [
  "--gray6-l", "--blue-l", "--orange-l",
  "--gray6-l", "--cyan-l", "--pink-l",
  "--gray6-l", "--indigo-l", "--yellow-l",
  "--gray6-l", "--teal-l", "--red-l",
  "--gray6-l", "--purple-l", "--green-l",
  "--gray6-l", "--mint-l", "--brown-l",
]
const STOP_S = 33.33 / 6.4 // seconds for one colour to move one band outward
const START_KEY = "vintage-camera/home-t0"

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 uRes;
uniform float uShift;           // stops passed since the start
uniform vec3 uStops[${STOPS.length}];
float hash(vec2 q) { q = fract(q * vec2(443.897, 441.423)); q += dot(q, q.yx + 19.19); return fract((q.x + q.y) * q.x); }
void main() {
  vec2 px = vec2(uv.x, 1.0 - uv.y) * uRes;           // pixels, origin top left
  vec2 c = vec2(0.535, 1.765) * uRes;                 // the centre, below the screen
  // CSS "circle farthest-corner": the radius reaches the farthest corner
  float R = max(length(c - vec2(0.0)), length(c - vec2(uRes.x, 0.0)));
  float r = length(px - c) / R;                      // 0 at the centre, 1 at that corner
  float u = r * 3.0 - uShift;                        // one stop per third of the radius
  float n = float(${STOPS.length});
  float i = mod(floor(u), n);
  float k = fract(u);
  int a = int(mod(n - 1.0 - i, n));                  // stops move outward: inner = newer
  int b = int(mod(n - 2.0 - i, n));
  vec3 col = mix(uStops[a], uStops[b], k);
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;      // dither against banding
  o = vec4(col, 1.0);
}`

function hexOf(name) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const h = v.replace("#", "")
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
}

export function startHome({ canvas, home, clock, place }) {
  // ── clock: the visitor's own time, with the place their browser reports ──
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""
  place.textContent = tz.split("/").pop()?.replace(/_/g, " ") ?? ""
  const fmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  let clockTimer = 0
  const tick = () => {
    const now = new Date()
    clock.textContent = fmt.format(now)
    clock.dateTime = now.toISOString()
    clockTimer = setTimeout(tick, 1000 - (now.getMilliseconds() % 1000) + 5)
  }

  // ── waves ──
  let gl = null, u = {}
  try {
    gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" })
    if (gl) {
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      const prog = gl.createProgram()
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, "p")
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      for (const n of ["uRes", "uShift", "uStops"]) u[n] = gl.getUniformLocation(prog, n)
      // the colours come from the tokens: one source of truth
      gl.uniform3fv(u.uStops, new Float32Array(STOPS.flatMap(hexOf)))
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
  let raf = 0, running = false

  function resize() {
    // the bands are smooth: half the device pixels (max 1×) is plenty
    const k = Math.min(1, devicePixelRatio || 1) * 0.5
    const w = Math.max(64, Math.round(innerWidth * k)), h = Math.max(64, Math.round(innerHeight * k))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  function draw() {
    if (!gl) return
    resize()
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(u.uRes, canvas.width, canvas.height)
    gl.uniform1f(u.uShift, still.matches ? 1.6 : (Date.now() - t0) / 1000 / STOP_S)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function frame() {
    if (!running) return
    draw()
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
