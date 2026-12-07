// Live look: the engine's pipeline (lib/engine/pipeline.dart) ported to two
// WebGL2 passes, so the viewfinder shows each camera while you frame.
//
//   pass A (source → frame buffer, display values):
//     crop to the camera's format and zoom → lens geometry (distortion,
//     lateral chromatic aberration) → soft edges → exposure (the engine's
//     own numbers, from vcExpose) → old flash coverage → vignette →
//     CCD noise, noise reduction, highlight clip (digital) → tone and colour,
//     thin-negative fog, fade.
//   pass B (frame buffer → screen):
//     film or dye grain and sharpening, or the Video8 path for the Handycam
//     (YIQ, luma and chroma bandwidth, chroma delay, line averaging, aperture
//     correction, streaky video noise, fields).
//
// Blurs use the source's mipmaps (trilinear) instead of the engine's box
// passes, and noise is a hash instead of the engine's seeded generator: the
// preview is an approximation at screen size and frame rate. The picture
// you keep is always made by the engine itself (engine.js in a worker).

const VS = `#version 300 es
in vec2 p;
out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const COMMON = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 o;
uniform vec2 uRes;      // output size, px
uniform float uTime;
float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float gauss(vec2 p) { // ~N(0,1) from four uniforms (as the engine does)
  return (hash(p) + hash(p + 17.3) + hash(p + 41.7) + hash(p + 73.1) - 2.0) * 1.732;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`

const FA = COMMON + `
uniform sampler2D uSrc;
uniform vec2 uSrcPx;       // source size, px
uniform vec4 uCrop;        // source uv = uCrop.xy + uv * uCrop.zw
uniform float uMirror;
uniform float uDist, uCA;  // distortion k; CA as fraction of the half diagonal at the corner
uniform float uEdgeLod, uCenterSharp;
uniform float uGain, uFlashK;
uniform vec3 uVig;         // amount, softness, rect-rounded (0/1)
uniform float uDigital, uNoise, uChroma, uClip, uNrLod, uNrStrength, uNrEdge;
uniform float uMono, uSat, uTemp, uTint, uRB;
uniform vec4 uTone;        // contrast, toe, shoulder, blackLift
uniform float uWhite, uThin;
uniform vec3 uFadeS, uFadeH;

vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float toGamma(float c) { c = clamp(c, 0.0, 1.0); return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(c, 1.0 / 2.4) - 0.055; }

vec2 srcUv(vec2 q) {
  q = clamp(q, 0.0, 1.0);
  if (uMirror > 0.5) q.x = 1.0 - q.x;
  return uCrop.xy + q * uCrop.zw;
}
vec3 tap(vec2 q, float lod) { return toLinear(textureLod(uSrc, srcUv(q), lod).rgb); }

float smooth01(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

float toneCurve(float v) {
  float x = 0.5 + (v - 0.5) * uTone.x;
  if (uTone.y > 0.0 && x < 0.25) { float k = x / 0.25; x = 0.25 * (k + uTone.y * k * (1.0 - k) * 2.0); }
  if (uTone.z > 0.0 && x > 0.7) {
    float k = (x - 0.7) / 0.3;
    x = 0.7 + 0.3 * clamp(1.0 - pow(1.0 - clamp(k, 0.0, 1.5) / 1.5, 1.0 + uTone.z * 3.0), 0.0, 1.0);
  }
  x = clamp(x, 0.0, 1.0);
  return uTone.w + x * (uWhite - uTone.w);
}

void main() {
  vec2 px = uv * uRes;
  vec2 c = (uRes - 1.0) * 0.5;
  float half_ = length(c);
  vec2 d = px - c;
  float rr = dot(d, d) / (half_ * half_);
  float r = sqrt(rr);

  // lens geometry: green on the distortion, red and blue spread by CA
  float k = 1.0 + uDist * rr;
  float kr = k * (1.0 + uCA * r), kb = k * (1.0 - uCA * r);
  vec2 qg = (c + d * k) / uRes, qr = (c + d * kr) / uRes, qb = (c + d * kb) / uRes;
  // soft edges: blend towards a blurred sample outside the sharp centre
  float m = smooth01(uCenterSharp, 1.0, r);
  float lod = uEdgeLod * m;
  vec3 s = vec3(tap(qr, lod).r, tap(qg, lod).g, tap(qb, lod).b);

  s *= uGain;
  vec2 n = uv * 2.0 - 1.0;
  if (uFlashK > 0.0) { float f = dot(n, n) / 2.0; s *= 1.0 - uFlashK * f * (2.0 - f); }
  if (uVig.x > 0.0) {
    float dv = uVig.z > 0.5 ? pow(pow(abs(n.x), 4.0) + pow(abs(n.y), 4.0), 0.25) / pow(2.0, 0.25) : length(n) / sqrt(2.0);
    s *= 1.0 - uVig.x * smooth01(1.0 - uVig.y, 1.0, dv);
  }

  if (uDigital > 0.5) {
    // noise reduction first here (the engine adds noise, then smooths it;
    // smoothing a clean frame and adding the surviving noise looks the same)
    if (uNrStrength > 0.0) {
      vec3 b = tap(qg, max(lod, uNrLod)) * uGain;
      vec3 dd = abs(s - b);
      vec3 keep = exp(-dd / uNrEdge);
      s += (b - s) * uNrStrength * keep;
    }
    float l = luma(s);
    float amp = sqrt(max(l, 0.0) + 0.02);
    vec2 cell = floor(px) + fract(uTime) * 97.0;
    float nl = gauss(cell) * uNoise * amp * (1.0 - 0.6 * uNrStrength);
    vec2 cc = floor(px / 2.0) + fract(uTime) * 61.0; // demosaic: chroma noise over ~2 px
    float u = gauss(cc + 5.1) * uChroma * amp * 2.2, v = gauss(cc + 9.7) * uChroma * amp * 2.2;
    s = max(vec3(0.0), s + vec3(nl + v, nl - (u + v) * 0.3, nl + u));
    s = min(vec3(1.0), s / uClip);
  }

  vec3 g = vec3(toGamma(s.r), toGamma(s.g), toGamma(s.b));
  if (uMono > 0.5) {
    g = vec3(0.30 * g.r + 0.59 * g.g + 0.11 * g.b);
  } else {
    g.r *= 1.0 + uTemp; g.b *= 1.0 - uTemp; g.g *= 1.0 - uTint;
    float l = luma(g), sat = uSat;
    if (uRB > 0.0) {
      float mx = max(g.r, max(g.g, g.b));
      float red = mx == g.r ? clamp(g.r - g.g, 0.0, 1.0) : 0.0;
      float blue = mx == g.b ? clamp(g.b - g.g, 0.0, 1.0) : 0.0;
      sat += uRB * min(1.0, (red + blue) * 3.0);
    }
    g = l + (g - l) * sat;
  }
  g = vec3(toneCurve(g.r), toneCurve(g.g), toneCurve(g.b));
  if (uThin > 0.0) {
    float th = clamp(uThin, 0.0, 5.0), flatten = 1.0 / (1.0 + 0.16 * th), fog = min(0.11, 0.028 * th);
    g = fog * vec3(1.05, 1.0, 0.8) + (0.3 + (g - 0.3) * flatten) * (1.0 - fog);
  }
  if (uMono < 0.5) {
    float l = luma(g);
    g += uFadeS * (1.0 - l) * (1.0 - l) + uFadeH * l * l;
  }
  o = vec4(clamp(g, 0.0, 1.0), 1.0);
}`

const FB = COMMON + `
uniform sampler2D uImg;
uniform float uType;            // 0 none, 1 film, 2 dye, 3 video
uniform float uGrain, uGrainPx, uMonoB;
uniform vec3 uSharp;            // amount, radius px, edge only
uniform vec3 uVid;              // luma sigma px, chroma sigma px, chroma delay px
uniform vec2 uVidNoise;         // amount, low-light gain (already mixed with scene)
uniform float uVAvg;            // chroma vertical average (lines)

vec3 at(vec2 p) { return texture(uImg, p / uRes).rgb; }
vec3 hblur(vec2 p, float sigma) { // 9 taps, gaussian, horizontal
  if (sigma < 0.3) return at(p);
  vec3 a = vec3(0.0); float w = 0.0;
  for (int i = -4; i <= 4; i++) { float x = float(i) * sigma * 0.75; float k = exp(-0.5 * x * x / (sigma * sigma)); a += at(p + vec2(x, 0.0)) * k; w += k; }
  return a / w;
}
vec3 blur2(vec2 p, float r) { // small 2D blur for sharpening
  vec3 a = at(p) * 4.0;
  a += (at(p + vec2(r, 0.0)) + at(p - vec2(r, 0.0)) + at(p + vec2(0.0, r)) + at(p - vec2(0.0, r))) * 2.0;
  a += at(p + vec2(r, r)) + at(p - vec2(r, r)) + at(p + vec2(r, -r)) + at(p + vec2(-r, r));
  return a / 16.0;
}
const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
// value noise with grains of about s px, unit-ish sigma
float grainField(vec2 p, float s, float seed) {
  vec2 q = p / max(s, 1.0) + seed;
  vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
  float a = gauss(i), b = gauss(i + vec2(1, 0)), c = gauss(i + vec2(0, 1)), d = gauss(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * (s > 1.0 ? 1.6 : 1.0);
}

void main() {
  vec2 p = uv * uRes;
  vec3 c;
  if (uType == 3.0) {
    // Video8
    vec2 pl = vec2(p.x, floor(p.y / uVAvg) * uVAvg + 0.5);
    vec3 yy = toYIQ * hblur(p, uVid.x);
    vec3 ch = toYIQ * hblur(pl - vec2(uVid.z, 0.0), uVid.y);
    float y = yy.x;
    float yb = (toYIQ * hblur(p, uVid.x + uSharp.y)).x;
    y += (y - yb) * uSharp.x;
    // horizontal streaks: noise correlated along the line, renewed each field
    float field = floor(uTime * 59.94);
    float nz = grainField(vec2(p.x, p.y * 8.0), 1.5 * uRes.x / 640.0, field * 0.37);
    float amp = uVidNoise.x + uVidNoise.y * clamp(1.0 - y, 0.0, 1.0) * 0.5;
    y += nz * amp;
    c = clamp(toRGB * vec3(y, ch.y, ch.z), 0.0, 1.0);
    // fields: each line a little softer vertically
    vec3 up = clamp(toRGB * vec3((toYIQ * at(p + vec2(0.0, 1.0))).x, ch.yz), 0.0, 1.0);
    vec3 dn = clamp(toRGB * vec3((toYIQ * at(p - vec2(0.0, 1.0))).x, ch.yz), 0.0, 1.0);
    c = c * 0.6 + (up + dn) * 0.2;
  } else {
    c = at(p);
    if (uSharp.x > 0.0) {
      vec3 dd = c - blur2(p, max(uSharp.y, 0.7));
      if (uSharp.z < 0.5 || abs(luma(dd)) >= 0.02) c = clamp(c + dd * uSharp.x, 0.0, 1.0);
    }
    if (uType > 0.0 && uGrain > 0.0) {
      float l = luma(c);
      float wgt = 0.3 + 2.4 * l * (1.0 - l) + 0.25 * (1.0 - l);
      float seed = floor(uTime * 24.0) * 13.7; // film grain changes per frame, at 24 fps
      float n = grainField(p, uType == 2.0 ? uGrainPx * 1.6 : uGrainPx, seed) * uGrain * wgt;
      float cn = (uMonoB > 0.5 || uType == 2.0) ? 0.0 : grainField(p, uGrainPx + 0.6, seed + 3.3) * uGrain * wgt * 0.18;
      c = clamp(c + vec3(n + cn, n - cn * 0.4, n - cn), 0.0, 1.0);
    }
  }
  o = vec4(c, 1.0);
}`

function compile(gl, vs, fs) {
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh))
    gl.attachShader(prog, sh)
  }
  gl.bindAttribLocation(prog, 0, "p")
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
  const u = {}
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(prog, i).name
    u[name] = gl.getUniformLocation(prog, name)
  }
  return { prog, u }
}

/** interpolates the sensor's luma noise table at an ISO (log scale) */
function noiseAt(table, iso) {
  const pts = Object.entries(table).map(([k, v]) => [Math.log2(+k), v]).sort((a, b) => a[0] - b[0])
  const x = Math.log2(iso)
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t
    }
  }
  return pts.at(-1)[1]
}

export class Look {
  /** throws when WebGL2 is not available */
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" })
    if (!gl) throw new Error("WebGL2 indisponível")
    this.gl = gl
    this.canvas = canvas
    this.a = compile(gl, VS, FA)
    this.b = compile(gl, VS, FB)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.src = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.src)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    this.mid = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.mid)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.fbo = gl.createFramebuffer()
    this.midSize = [0, 0]
    this.profile = null
    this.expo = null
    this.zoom = 1
    this.mirror = false
    this.flash = false
    this.lowLight = 0
  }

  /** the camera to show; [expo] is the engine's exposure JSON for the scene */
  setCamera(profile, expo) {
    this.profile = profile
    this.expo = expo
  }

  /** output size for a source of [sw]×[sh] at about [longEdge] px */
  sizeFor(sw, sh, longEdge) {
    const p = this.profile
    const aspect = p.format.video ? 4 / 3 : p.format.aspect
    const landscape = sw >= sh
    // keep the capture's orientation: a portrait phone gives a portrait frame
    const a = landscape ? aspect : 1 / aspect
    const long = p.format.video ? Math.min(longEdge, 640) : longEdge
    return a >= 1 ? [long, Math.round(long / a)] : [Math.round(long * a), long]
  }

  /** draws [source] (video, image or bitmap of [sw]×[sh]) at [w]×[h] */
  draw(source, sw, sh, w, h, time) {
    const gl = this.gl, p = this.profile, r = p.render, e = this.expo
    if (!p || !e || !sw || !sh) return
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    if (this.midSize[0] !== w || this.midSize[1] !== h) {
      gl.bindTexture(gl.TEXTURE_2D, this.mid)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.mid, 0)
      this.midSize = [w, h]
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.src)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)

    // centre crop of the source to the output aspect, then zoom
    const outA = w / h, srcA = sw / sh
    let cw = 1, ch = 1
    if (srcA > outA) cw = outA / srcA
    else ch = srcA / outA
    cw /= this.zoom
    ch /= this.zoom
    const srcPerOut = (cw * sw) / w // source px per output px
    const long = Math.max(w, h)
    const lens = r.lens ?? {}
    const tone = r.tone ?? {}
    const col = r.color ?? {}
    const digital = Boolean(p.sensor)
    const half = Math.hypot((w - 1) / 2, (h - 1) / 2)

    const A = this.a
    gl.useProgram(A.prog)
    gl.uniform1i(A.u.uSrc, 0)
    gl.uniform2f(A.u.uRes, w, h)
    gl.uniform1f(A.u.uTime, time)
    gl.uniform2f(A.u.uSrcPx, sw, sh)
    gl.uniform4f(A.u.uCrop, (1 - cw) / 2, (1 - ch) / 2, cw, ch)
    gl.uniform1f(A.u.uMirror, this.mirror ? 1 : 0)
    gl.uniform1f(A.u.uDist, lens.distortion ?? 0)
    gl.uniform1f(A.u.uCA, ((lens.chromaticAberration ?? 0) * (long / 1000)) / half)
    const edgeSigmaSrc = ((lens.edgeBlur ?? 0) * long) / 1000 * srcPerOut
    gl.uniform1f(A.u.uEdgeLod, edgeSigmaSrc > 0 ? Math.log2(1 + edgeSigmaSrc * 1.5) : 0)
    gl.uniform1f(A.u.uCenterSharp, lens.centerSharpRadius ?? 1)
    gl.uniform1f(A.u.uGain, 2 ** (e.visibleStops ?? 0))
    const flashK = { flashcube: 0.5, "bulb-external": 0.5, "built-in": 0.32, "hotshoe-external": 0.22 }[p.flash?.type] ?? 0
    gl.uniform1f(A.u.uFlashK, this.flash && e.flash ? flashK : 0)
    gl.uniform3f(A.u.uVig, lens.vignette ?? 0, lens.vignetteSoftness ?? 0.5, lens.vignetteShape === "rect-rounded" ? 1 : 0)
    gl.uniform1f(A.u.uDigital, digital ? 1 : 0)
    if (digital) {
      const s = p.sensor, iso = e.iso
      const sigma = noiseAt(s.noise.lumaAtIso, iso) * (1 + Math.max(0, -Math.min(0, e.errorStops)))
      gl.uniform1f(A.u.uNoise, sigma)
      gl.uniform1f(A.u.uChroma, sigma * (s.noise.chromaRatio ?? 0))
      gl.uniform1f(A.u.uClip, s.highlightClip ?? 1)
      const nr = s.noiseReduction ?? {}
      const start = nr.startIso ?? 99999
      let strength = 0, radius = 1
      if (iso >= start && nr.strength > 0) {
        const over = Math.log2(iso / start) + 1
        strength = Math.min(1, Math.max(0, (nr.strength * over) / 2))
        radius = nr.watercolor ? 1.4 + over * 0.9 : 1.0 + over * 0.4
      }
      const scale = long / Math.max(s.width, s.height) // engine radius is in sensor px
      gl.uniform1f(A.u.uNrLod, Math.log2(1 + radius * scale * srcPerOut * 1.5))
      gl.uniform1f(A.u.uNrStrength, strength)
      gl.uniform1f(A.u.uNrEdge, nr.watercolor ? 0.08 : 0.04)
    } else {
      gl.uniform1f(A.u.uNrStrength, 0)
      gl.uniform1f(A.u.uClip, 1)
    }
    gl.uniform1f(A.u.uMono, r.monochrome ? 1 : 0)
    gl.uniform1f(A.u.uSat, col.saturation ?? 1)
    gl.uniform1f(A.u.uTemp, col.tempShift ?? 0)
    gl.uniform1f(A.u.uTint, col.tint ?? 0)
    gl.uniform1f(A.u.uRB, col.redBlueBoost ?? 0)
    gl.uniform4f(A.u.uTone, tone.contrast ?? 1, tone.toe ?? 0, tone.shoulder ?? 0, tone.blackLift ?? 0)
    gl.uniform1f(A.u.uWhite, tone.whiteClip ?? 1)
    const lu = p.exposure?.latitude?.under
    gl.uniform1f(A.u.uThin, !digital && !p.format.video && lu != null ? Math.max(0, -e.errorStops - lu) : 0)
    gl.uniform3fv(A.u.uFadeS, col.fade?.shadows ?? [0, 0, 0])
    gl.uniform3fv(A.u.uFadeH, col.fade?.highlights ?? [0, 0, 0])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.viewport(0, 0, w, h)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    const B = this.b
    gl.useProgram(B.prog)
    gl.bindTexture(gl.TEXTURE_2D, this.mid)
    gl.uniform1i(B.u.uImg, 0)
    gl.uniform2f(B.u.uRes, w, h)
    gl.uniform1f(B.u.uTime, time)
    const g = r.grain ?? {}
    const sharp = r.sharpen ?? {}
    if (p.format.video) {
      const v = p.video
      const sigmaFor = (lines) => (w / ((lines * 4) / 3)) * 0.6
      gl.uniform1f(B.u.uType, 3)
      gl.uniform3f(B.u.uVid, sigmaFor(v.lumaHorizontalLines), sigmaFor(v.chromaHorizontalLines), ((col.chromaDelayPx ?? 0) * w) / 640)
      gl.uniform2f(B.u.uVidNoise, g.amount ?? 0, (g.lowLightGain ?? 0) * (1 + this.lowLight))
      gl.uniform1f(B.u.uVAvg, v.chromaVerticalAverage ?? 1)
      gl.uniform3f(B.u.uSharp, sharp.amount ?? 0, ((sharp.radius ?? 1) * w) / 640, 0)
    } else {
      const type = { film: 1, dye: 2 }[g.type] ?? 0
      const boost = Math.min(e.grainBoost ?? 0, 2.5)
      const amount = (g.amount ?? 0) * (1 + boost * ((g.underexposureBoost ?? 0) > 0 ? g.underexposureBoost : 0.5))
      gl.uniform1f(B.u.uType, type)
      gl.uniform1f(B.u.uGrain, amount)
      gl.uniform1f(B.u.uGrainPx, Math.max(1, ((g.size ?? 1) * long) / 2000))
      gl.uniform1f(B.u.uMonoB, r.monochrome ? 1 : 0)
      gl.uniform3f(B.u.uSharp, sharp.amount ?? 0, ((sharp.radius ?? 1) * long) / 2000, sharp.edgeOnly ? 1 : 0)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}
