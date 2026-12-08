// The image pipeline: one capture in, the photo the chosen camera would have
// made out of the same scene. Pure Dart over float buffers, so it runs in an
// isolate on the phone and in unit tests on any machine.
//
// Order (each step reads its numbers from the profile, see profile.dart):
//   crop to the camera's format → size → linear light → exposure (exposure.dart)
//   → lens: distortion, lateral chromatic aberration, soft edges, vignette
//   → sensor (digital: ISO noise, noise reduction, clipping) or film latitude
//   → tone curve → colour → grain → sharpening → frame (SX-70) → 8-bit.
// The Handycam goes through its own Video8 path (video8 below): YIQ, luma and
// chroma bandwidth, chroma delay, fields, aperture correction, video noise.

import 'dart:math' as math;
import 'dart:typed_data';

import 'package:image/image.dart' as img;

import 'exposure.dart';
import 'film.dart';
import 'profile.dart';

class RenderOptions {
  const RenderOptions({
    required this.scene,
    this.seed = 1,
    this.flash = false,
    this.maxPixels = 5000000,
    this.withFrame = true,
  });
  final SceneLight scene;
  final int seed;
  final bool flash;

  /// memory cap for the float buffers on a phone (see known-limitations.md)
  final int maxPixels;
  final bool withFrame;
}

class RenderResult {
  RenderResult(this.image, this.exposure, this.size, {this.shakePx = 0, this.film});

  /// what the colour negative path did (null for the original profiles)
  final FilmTrace? film;
  final img.Image image;
  final ExposureResult exposure;
  final (int, int) size;

  /// length of the hand-shake streak applied, in pixels of [size]
  final double shakePx;
}

// ── float RGB buffer ─────────────────────────────────────────────────────────

class Buf {
  Buf(this.w, this.h) : r = Float32List(w * h), g = Float32List(w * h), b = Float32List(w * h);
  final int w, h;
  final Float32List r, g, b;
  int get n => w * h;
  List<Float32List> get ch => [r, g, b];
}

final Float32List _toLinear = Float32List.fromList(
  List.generate(256, (i) {
    final c = i / 255;
    return c <= 0.04045 ? c / 12.92 : math.pow((c + 0.055) / 1.055, 2.4).toDouble();
  }),
);

double _toGamma(double c) {
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  return c <= 0.0031308 ? c * 12.92 : 1.055 * math.pow(c, 1 / 2.4) - 0.055;
}

double _smooth(double a, double b, double x) {
  final t = ((x - a) / (b - a)).clamp(0.0, 1.0);
  return t * t * (3 - 2 * t);
}

/// deterministic noise: xorshift32 + a 4-uniform approximation of a gaussian
class Rng {
  Rng(int seed) : _s = (seed == 0 ? 0x9e3779b9 : seed) & 0xffffffff;
  int _s;
  double next() {
    var x = _s;
    x ^= (x << 13) & 0xffffffff;
    x ^= x >> 17;
    x ^= (x << 5) & 0xffffffff;
    _s = x & 0xffffffff;
    return _s / 4294967296.0;
  }

  double gauss() => (next() + next() + next() + next() - 2) * 1.7320508;
}

// ── geometry ────────────────────────────────────────────────────────────────

/// centre crop of [src] to the camera's format, keeping the capture's orientation
img.Image cropToFormat(img.Image src, double aspect) {
  final portrait = src.height > src.width;
  final target = portrait ? 1 / aspect : aspect; // width / height
  var w = src.width;
  var h = src.height;
  if (w / h > target) {
    w = (h * target).round();
  } else {
    h = (w / target).round();
  }
  return img.copyCrop(src, x: (src.width - w) ~/ 2, y: (src.height - h) ~/ 2, width: w, height: h);
}

img.Image fitLongEdge(img.Image src, int longEdge, int maxPixels) {
  var scale = longEdge / math.max(src.width, src.height);
  final px = src.width * src.height * scale * scale;
  if (px > maxPixels) scale *= math.sqrt(maxPixels / px);
  if (scale >= 1) return src;
  return img.copyResize(
    src,
    width: (src.width * scale).round(),
    height: (src.height * scale).round(),
    interpolation: img.Interpolation.average,
  );
}

Buf toLinear(img.Image src) {
  final b = Buf(src.width, src.height);
  final bytes = src.getBytes(order: img.ChannelOrder.rgb);
  for (var i = 0, k = 0; i < b.n; i++, k += 3) {
    b.r[i] = _toLinear[bytes[k]];
    b.g[i] = _toLinear[bytes[k + 1]];
    b.b[i] = _toLinear[bytes[k + 2]];
  }
  return b;
}

// ── blur (three box passes ≈ gaussian), per channel ─────────────────────────

void _boxH(Float32List src, Float32List dst, int w, int h, int r) {
  if (r < 1) {
    dst.setAll(0, src);
    return;
  }
  final inv = 1 / (2 * r + 1);
  for (var y = 0; y < h; y++) {
    final row = y * w;
    var acc = 0.0;
    for (var i = -r; i <= r; i++) {
      acc += src[row + i.clamp(0, w - 1)];
    }
    for (var x = 0; x < w; x++) {
      dst[row + x] = acc * inv;
      acc += src[row + (x + r + 1).clamp(0, w - 1)] - src[row + (x - r).clamp(0, w - 1)];
    }
  }
}

void _boxV(Float32List src, Float32List dst, int w, int h, int r) {
  if (r < 1) {
    dst.setAll(0, src);
    return;
  }
  final inv = 1 / (2 * r + 1);
  for (var x = 0; x < w; x++) {
    var acc = 0.0;
    for (var i = -r; i <= r; i++) {
      acc += src[i.clamp(0, h - 1) * w + x];
    }
    for (var y = 0; y < h; y++) {
      dst[y * w + x] = acc * inv;
      acc += src[(y + r + 1).clamp(0, h - 1) * w + x] - src[(y - r).clamp(0, h - 1) * w + x];
    }
  }
}

/// gaussian-like blur of sigma ≈ [sigma] px into a new channel
Float32List blur(Float32List c, int w, int h, double sigma, {bool horizontalOnly = false}) {
  final out = Float32List.fromList(c);
  if (sigma < 0.3) return out;
  final tmp = Float32List(c.length);
  // three boxes of radius r have variance 3·r(r+1)/3 = r(r+1)
  final r = math.max(1, (math.sqrt(sigma * sigma + 0.25) - 0.5).round());
  for (var pass = 0; pass < 3; pass++) {
    _boxH(out, tmp, w, h, r);
    if (horizontalOnly) {
      out.setAll(0, tmp);
    } else {
      _boxV(tmp, out, w, h, r);
    }
  }
  return out;
}

// ── lens ────────────────────────────────────────────────────────────────────

double _sample(Float32List c, int w, int h, double x, double y) {
  x = x.clamp(0, w - 1.001);
  y = y.clamp(0, h - 1.001);
  final x0 = x.floor(), y0 = y.floor();
  final fx = x - x0, fy = y - y0;
  final i = y0 * w + x0;
  final a = c[i] + (c[i + 1] - c[i]) * fx;
  final b = c[i + w] + (c[i + w + 1] - c[i + w]) * fx;
  return a + (b - a) * fy;
}

/// barrel distortion (+k) and lateral chromatic aberration in one remap
Buf lensGeometry(Buf s, LensParams l) {
  if (l.distortion == 0 && l.chromaticAberration == 0) return s;
  final o = Buf(s.w, s.h);
  final cx = (s.w - 1) / 2, cy = (s.h - 1) / 2;
  final half = math.sqrt(cx * cx + cy * cy);
  // CA in the profile is px at the corner of a 1000 px long edge
  final ca = l.chromaticAberration * (math.max(s.w, s.h) / 1000) / half;
  for (var y = 0; y < s.h; y++) {
    for (var x = 0; x < s.w; x++) {
      final dx = x - cx, dy = y - cy;
      final rr = (dx * dx + dy * dy) / (half * half);
      final k = 1 + l.distortion * rr;
      final i = y * s.w + x;
      o.g[i] = _sample(s.g, s.w, s.h, cx + dx * k, cy + dy * k);
      final kr = k * (1 + ca * math.sqrt(rr) * half / half);
      final kb = k * (1 - ca * math.sqrt(rr) * half / half);
      o.r[i] = _sample(s.r, s.w, s.h, cx + dx * kr, cy + dy * kr);
      o.b[i] = _sample(s.b, s.w, s.h, cx + dx * kb, cy + dy * kb);
    }
  }
  return o;
}

/// soft corners: the image blurs outside the sharp centre (simple lenses)
void edgeSoftness(Buf s, LensParams l) {
  if (l.edgeBlur <= 0) return;
  final sigma = l.edgeBlur * math.max(s.w, s.h) / 1000;
  final cx = (s.w - 1) / 2, cy = (s.h - 1) / 2;
  final half = math.sqrt(cx * cx + cy * cy);
  for (final c in s.ch) {
    final bl = blur(c, s.w, s.h, sigma);
    for (var y = 0; y < s.h; y++) {
      for (var x = 0; x < s.w; x++) {
        final dx = (x - cx) / half, dy = (y - cy) / half;
        final m = _smooth(l.centerSharpRadius, 1.0, math.sqrt(dx * dx + dy * dy));
        final i = y * s.w + x;
        c[i] += (bl[i] - c[i]) * m;
      }
    }
  }
}

double vignetteAt(LensParams l, double nx, double ny) {
  // nx, ny in −1…1 across the frame
  final double d;
  if (l.vignetteShape == VignetteShape.rectRounded) {
    // squarish falloff that follows the frame's edges (LC-A)
    d = math.pow(math.pow(nx.abs(), 4) + math.pow(ny.abs(), 4), 0.25).toDouble() / math.pow(2, 0.25);
  } else {
    d = math.sqrt(nx * nx + ny * ny) / math.sqrt2;
  }
  return 1 - l.vignette * _smooth(1 - l.vignetteSoftness, 1.0, d);
}

void vignette(Buf s, LensParams l) {
  if (l.vignette <= 0) return;
  for (var y = 0; y < s.h; y++) {
    final ny = (y / (s.h - 1)) * 2 - 1;
    for (var x = 0; x < s.w; x++) {
      final v = vignetteAt(l, (x / (s.w - 1)) * 2 - 1, ny);
      final i = y * s.w + x;
      s.r[i] *= v;
      s.g[i] *= v;
      s.b[i] *= v;
    }
  }
}

/// The flash lights the middle of the frame more than its corners (the small
/// reflector of a flashcube or bulb most of all). The capture's own flash light
/// is already in the picture; this adds the old flash's narrower coverage.
/// Light falloff with distance needs depth, which a photo does not have: not
/// simulated (known-limitations.md).
void flashCoverage(Buf s, FlashParams f) {
  final k = switch (f.type) {
    FlashType.flashcube || FlashType.bulbExternal => 0.5,
    FlashType.builtIn => 0.32,
    FlashType.hotshoeExternal => 0.22,
    FlashType.none => 0.0,
  };
  if (k == 0) return;
  for (var y = 0; y < s.h; y++) {
    final ny = (y / (s.h - 1)) * 2 - 1;
    for (var x = 0; x < s.w; x++) {
      final nx = (x / (s.w - 1)) * 2 - 1;
      final rr = (nx * nx + ny * ny) / 2;
      final v = 1 - k * rr * (2 - rr);
      final i = y * s.w + x;
      s.r[i] *= v;
      s.g[i] *= v;
      s.b[i] *= v;
    }
  }
}

// ── tone and colour (display values 0–1) ────────────────────────────────────

// ── hand shake ───────────────────────────────────────────────────────────────
// The handheld rule of thumb: at 1/(35 mm equivalent focal length) the shake
// streak is about the 0.03 mm circle of confusion of a 35 mm frame (36 mm
// long side). The streak grows linearly with the shutter time from there,
// capped at 5% of the long side (a real 10 s handheld frame is a smear; the
// cap and the linear growth are tuned, not measured). The phone's capture is
// taken as sharp, and flash freezes the subject, so neither adds shake.

/// Streak length in pixels for [shutterS] on a picture [longEdgePx] long.
double shakeBlurPx(CameraProfile p, double shutterS, int longEdgePx) {
  final f = p.equivFocalMm;
  if (f == null || p.isVideo || shutterS <= 0) return 0;
  final mm = 0.03 * f * shutterS; // on the 36 mm side of a 35 mm frame
  final px = mm / 36 * longEdgePx;
  return math.min(px, 0.05 * longEdgePx);
}

/// Smears [s] along a straight line of [px] pixels at an angle drawn from
/// [seed] (mostly horizontal, as hands shake more side to side).
void handShake(Buf s, double px, int seed) {
  if (px < 1) return;
  final rng = Rng(seed * 7919 + 17);
  final a = (rng.next() - 0.5) * math.pi * 0.6; // ±54° from horizontal
  final dx = math.cos(a), dy = math.sin(a);
  final taps = math.min(32, px.ceil() + 1);
  for (final c in s.ch) {
    final src = Float32List.fromList(c);
    for (var y = 0; y < s.h; y++) {
      for (var x = 0; x < s.w; x++) {
        var acc = 0.0;
        for (var k = 0; k < taps; k++) {
          final t = (k / (taps - 1) - 0.5) * px;
          acc += _sample(src, s.w, s.h, x + dx * t, y + dy * t);
        }
        c[y * s.w + x] = acc / taps;
      }
    }
  }
}

double toneCurve(Tone t, double v) {
  // contrast around middle grey of the print
  var x = 0.5 + (v - 0.5) * t.contrast;
  // toe: shadows roll in instead of crushing
  if (t.toe > 0 && x < 0.25) {
    final k = x / 0.25;
    x = 0.25 * (k + t.toe * k * (1 - k) * 2);
  }
  // shoulder: highlights roll off before they clip
  if (t.shoulder > 0 && x > 0.7) {
    final k = (x - 0.7) / 0.3;
    x = 0.7 + 0.3 * (1 - math.pow(1 - k.clamp(0.0, 1.5) / 1.5, 1 + t.shoulder * 3) * 1).clamp(0.0, 1.0);
  }
  x = x.clamp(0.0, 1.0);
  return t.blackLift + x * (t.whiteClip - t.blackLift);
}

double _luma(double r, double g, double b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/// [thin]: stops of underexposure past the film's latitude. The negative is
/// thin; the lab prints it up as far as it can, so the print is murky rather
/// than black: lifted, flat shadows with a warm-green fog.
void toneAndColor(Buf s, CameraProfile p, {double thin = 0}) {
  final t = p.tone, c = p.color;
  final th = thin.clamp(0.0, 5.0);
  final flatten = 1 / (1 + 0.16 * th);
  final fog = math.min(0.11, 0.028 * th);
  for (var i = 0; i < s.n; i++) {
    var r = _toGamma(s.r[i]), g = _toGamma(s.g[i]), b = _toGamma(s.b[i]);
    if (p.monochrome) {
      // panchromatic black and white
      final l = 0.30 * r + 0.59 * g + 0.11 * b;
      r = g = b = l;
    } else {
      // white balance character
      r *= 1 + c.tempShift;
      b *= 1 - c.tempShift;
      g *= 1 - c.tint;
      // saturation around luma, with an optional push on reds and blues (F30)
      final l = _luma(r, g, b);
      var sat = c.saturation;
      if (c.redBlueBoost > 0) {
        final mx = math.max(r, math.max(g, b));
        final redness = mx == r ? (r - g).clamp(0.0, 1.0) : 0.0;
        final blueness = mx == b ? (b - g).clamp(0.0, 1.0) : 0.0;
        sat += c.redBlueBoost * math.min(1, (redness + blueness) * 3);
      }
      r = l + (r - l) * sat;
      g = l + (g - l) * sat;
      b = l + (b - l) * sat;
    }
    r = toneCurve(t, r);
    g = toneCurve(t, g);
    b = toneCurve(t, b);
    if (th > 0) {
      r = fog * 1.05 + (0.3 + (r - 0.3) * flatten) * (1 - fog);
      g = fog * 1.0 + (0.3 + (g - 0.3) * flatten) * (1 - fog);
      b = fog * 0.8 + (0.3 + (b - 0.3) * flatten) * (1 - fog);
    }
    // fade: dyes and paper colour in shadows and highlights
    if (!p.monochrome) {
      final l = _luma(r, g, b);
      final sh = (1 - l) * (1 - l), hi = l * l;
      r += c.fadeShadows[0] * sh + c.fadeHighlights[0] * hi;
      g += c.fadeShadows[1] * sh + c.fadeHighlights[1] * hi;
      b += c.fadeShadows[2] * sh + c.fadeHighlights[2] * hi;
    }
    s.r[i] = r.clamp(0.0, 1.0);
    s.g[i] = g.clamp(0.0, 1.0);
    s.b[i] = b.clamp(0.0, 1.0);
  }
}

// ── film grain, dye clouds, sensor and video noise ──────────────────────────

/// small-radius true gaussian (the box approximation spreads a 0.5 px grain
/// over 3 px); falls back to [blur] for larger sigmas
Float32List gaussBlur(Float32List c, int w, int h, double sigma) {
  if (sigma < 0.2) return Float32List.fromList(c);
  if (sigma > 2) return blur(c, w, h, sigma);
  final r = (sigma * 3).ceil();
  final k = List<double>.generate(2 * r + 1, (i) => math.exp(-((i - r) * (i - r)) / (2 * sigma * sigma)));
  final sum = k.fold<double>(0, (a, b) => a + b);
  for (var i = 0; i < k.length; i++) {
    k[i] /= sum;
  }
  final tmp = Float32List(c.length), out = Float32List(c.length);
  for (var y = 0; y < h; y++) {
    final row = y * w;
    for (var x = 0; x < w; x++) {
      var a = 0.0;
      for (var j = -r; j <= r; j++) {
        a += c[row + (x + j).clamp(0, w - 1)] * k[j + r];
      }
      tmp[row + x] = a;
    }
  }
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      var a = 0.0;
      for (var j = -r; j <= r; j++) {
        a += tmp[(y + j).clamp(0, h - 1) * w + x] * k[j + r];
      }
      out[y * w + x] = a;
    }
  }
  return out;
}

Float32List _unitNoise(Rng rng, int w, int h, double sigma) {
  final n = w * h;
  final f = Float32List(n);
  for (var i = 0; i < n; i++) {
    f[i] = rng.gauss();
  }
  final g = gaussBlur(f, w, h, sigma);
  // blurring lowers the amplitude: bring it back to unit sigma
  var sd = 0.0;
  for (var i = 0; i < n; i += 7) {
    sd += g[i] * g[i];
  }
  sd = math.sqrt(sd / (n / 7));
  if (sd > 0) {
    for (var i = 0; i < n; i++) {
      g[i] /= sd;
    }
  }
  return g;
}

/// Film grain in display values. Grain size is relative to the negative, not
/// the phone: [GrainParams.size] 1 ≈ a 35 mm ISO 200–400 grain, which at the
/// output sizes used here is about one pixel. Mostly luminance: the colour
/// part of a negative's grain is a small fraction of it, and instant film has
/// none (dye clouds are soft and low).
void filmGrain(Buf s, CameraProfile p, int seed, double boost) {
  final gp = p.grain;
  if (gp.type == GrainType.none || gp.amount <= 0) return;
  final rng = Rng(seed);
  final px = gp.size * math.max(s.w, s.h) / 2000;
  final dye = gp.type == GrainType.dye;
  // correlation of the grain field: a grain smaller than a pixel is white noise
  final sigma = dye ? px * 1.6 : math.max(0.0, px - 0.75) * 0.8;
  final gf = _unitNoise(rng, s.w, s.h, sigma);
  // underexposed negatives get grainier, but only up to a point: past it the
  // print is just murky (the fog and lost contrast are in toneAndColor)
  final b = math.min(boost, 2.5);
  final amount = gp.amount * (1 + b * (gp.underexposureBoost > 0 ? gp.underexposureBoost : 0.5));
  final colorField = p.monochrome || dye ? null : _unitNoise(rng, s.w, s.h, sigma + 0.6);
  const colorShare = 0.18;
  for (var i = 0; i < s.n; i++) {
    final l = _luma(s.r[i], s.g[i], s.b[i]);
    // most visible in the print's mid-tones and shadows, least in its whites
    final wgt = 0.3 + 2.4 * l * (1 - l) + 0.25 * (1 - l);
    final n = gf[i] * amount * wgt;
    final cn = colorField == null ? 0.0 : colorField[i] * amount * wgt * colorShare;
    s.r[i] = (s.r[i] + n + cn).clamp(0.0, 1.0);
    s.g[i] = (s.g[i] + n - cn * 0.4).clamp(0.0, 1.0);
    s.b[i] = (s.b[i] + n - cn).clamp(0.0, 1.0);
  }
}

/// CCD noise at the simulated ISO, then the camera's own noise reduction.
/// Applied before tone (it is a sensor property), in linear light.
void sensorNoise(Buf s, SensorParams sp, double iso, double underStops, int seed) {
  final rng = Rng(seed ^ 0x5bd1e995);
  final sigma = sp.noiseAt(iso) * (1 + math.max(0, underStops));
  final chroma = sigma * sp.chromaRatio;
  // shot-noise-like: grows with the square root of the signal
  final cr = Float32List(s.n), cb = Float32List(s.n);
  for (var i = 0; i < s.n; i++) {
    cr[i] = rng.gauss();
    cb[i] = rng.gauss();
  }
  // demosaicing correlates chroma noise over a couple of pixels
  final crb = blur(cr, s.w, s.h, 1.2), cbb = blur(cb, s.w, s.h, 1.2);
  for (var i = 0; i < s.n; i++) {
    final l = _luma(s.r[i], s.g[i], s.b[i]);
    final amp = math.sqrt(l + 0.02);
    final n = rng.gauss() * sigma * amp;
    final u = crb[i] * chroma * amp * 2.2, v = cbb[i] * chroma * amp * 2.2;
    s.r[i] = math.max(0, s.r[i] + n + v);
    s.g[i] = math.max(0, s.g[i] + n - (u + v) * 0.3);
    s.b[i] = math.max(0, s.b[i] + n + u);
  }
  // noise reduction from its start ISO; the F30's is strong enough at high ISO
  // to smear fine detail into flat patches ("watercolour")
  if (iso < sp.nrStartIso || sp.nrStrength <= 0) return;
  final over = log2(iso / sp.nrStartIso) + 1;
  final strength = (sp.nrStrength * over / 2).clamp(0.0, 1.0);
  final radius = sp.watercolor ? 1.4 + over * 0.9 : 1.0 + over * 0.4;
  for (final c in s.ch) {
    final bl = blur(c, s.w, s.h, radius);
    for (var i = 0; i < s.n; i++) {
      // edge-aware: smooth where neighbours agree, keep strong edges
      final d = (c[i] - bl[i]).abs();
      final keep = math.exp(-d / (sp.watercolor ? 0.08 : 0.04));
      c[i] += (bl[i] - c[i]) * strength * keep;
    }
  }
}

void unsharp(Buf s, double amount, double radius, {bool edgeOnly = false, bool horizontalOnly = false}) {
  if (amount <= 0) return;
  for (final c in s.ch) {
    final bl = blur(c, s.w, s.h, radius, horizontalOnly: horizontalOnly);
    for (var i = 0; i < s.n; i++) {
      final d = c[i] - bl[i];
      if (edgeOnly && d.abs() < 0.02) continue;
      c[i] = (c[i] + d * amount).clamp(0.0, 1.0);
    }
  }
}

// ── Video8 ──────────────────────────────────────────────────────────────────

/// Handycam CCD-TR55 still/frame: NTSC Video8 bandwidth and fields.
/// [s] is in display values already (after tone and colour).
Buf video8(Buf s, CameraProfile p, int seed, double lowLight) {
  final v = p.video!;
  final w = s.w, h = s.h;
  // YIQ
  final y = Float32List(s.n), iq = Float32List(s.n), qq = Float32List(s.n);
  for (var k = 0; k < s.n; k++) {
    final r = s.r[k], g = s.g[k], b = s.b[k];
    y[k] = 0.299 * r + 0.587 * g + 0.114 * b;
    iq[k] = 0.596 * r - 0.274 * g - 0.322 * b;
    qq[k] = 0.211 * r - 0.523 * g + 0.312 * b;
  }
  // horizontal resolution: "N lines" = N resolvable lines per picture height,
  // so a line across the 4:3 width holds N·4/3 of them; filter to that
  double sigmaFor(int lines) => (w / (lines * 4 / 3)) * 0.6;
  final yf = blur(y, w, h, sigmaFor(v.lumaHorizontalLines), horizontalOnly: true);
  var i2 = blur(iq, w, h, sigmaFor(v.chromaHorizontalLines), horizontalOnly: true);
  var q2 = blur(qq, w, h, sigmaFor(v.chromaHorizontalLines), horizontalOnly: true);
  // colour-under recording also averages chroma over neighbouring lines
  final avg = (p.raw['video']?['chromaVerticalAverage'] as num?)?.toInt() ?? 1;
  if (avg > 1) {
    for (var row = 0; row + 1 < h; row += avg) {
      for (var x = 0; x < w; x++) {
        final a = row * w + x, b = (row + 1) * w + x;
        final mi = (i2[a] + i2[b]) / 2, mq = (q2[a] + q2[b]) / 2;
        i2[a] = i2[b] = mi;
        q2[a] = q2[b] = mq;
      }
    }
  }
  // chroma arrives a little after luma
  final delay = p.color.chromaDelayPx * w / 640;
  if (delay > 0) {
    final si = Float32List(s.n), sq = Float32List(s.n);
    for (var row = 0; row < h; row++) {
      for (var x = 0; x < w; x++) {
        si[row * w + x] = _sample(i2, w, h, x - delay, row.toDouble());
        sq[row * w + x] = _sample(q2, w, h, x - delay, row.toDouble());
      }
    }
    i2 = si;
    q2 = sq;
  }
  // aperture correction (the camera's horizontal sharpening): small halos
  final yb = blur(yf, w, h, p.sharpenRadius * w / 640, horizontalOnly: true);
  final rng = Rng(seed ^ 0x27d4eb2d);
  // video noise: streaky (horizontal), much stronger in low light
  final noise = Float32List(s.n);
  for (var k = 0; k < s.n; k++) {
    noise[k] = rng.gauss();
  }
  final nh = blur(noise, w, h, 1.5 * w / 640, horizontalOnly: true);
  final o = Buf(w, h);
  for (var row = 0; row < h; row++) {
    for (var x = 0; x < w; x++) {
      final k = row * w + x;
      var yy = yf[k] + (yf[k] - yb[k]) * p.sharpenAmount;
      final amp = p.grain.amount + p.grain.lowLightGain * (lowLight + (1 - yy).clamp(0.0, 1.0) * 0.5);
      yy += nh[k] * amp;
      o.r[k] = (yy + 0.956 * i2[k] + 0.621 * q2[k]).clamp(0.0, 1.0);
      o.g[k] = (yy - 0.272 * i2[k] - 0.647 * q2[k]).clamp(0.0, 1.0);
      o.b[k] = (yy - 1.106 * i2[k] + 1.703 * q2[k]).clamp(0.0, 1.0);
    }
  }
  // fields: a still from interlaced video holds two fields; each line is a
  // little softer vertically than a progressive frame
  if (v.interlaced) {
    for (final c in o.ch) {
      final src = Float32List.fromList(c);
      for (var row = 1; row < h - 1; row++) {
        for (var x = 0; x < w; x++) {
          final k = row * w + x;
          c[k] = src[k] * 0.6 + (src[k - w] + src[k + w]) * 0.2;
        }
      }
    }
  }
  return o;
}

// ── SX-70 print ─────────────────────────────────────────────────────────────

/// The instant print: square image on its white frame. SX-70 prints are about
/// 88 × 107 mm with a 79 × 79 mm image, the wide strip (the chemical pod) at
/// the bottom (see 03-polaroid-sx70.md).
img.Image sx70Frame(img.Image photo) {
  final s = photo.width; // square
  final mm = s / 79.0;
  final side = (4.5 * mm).round(), top = (5.8 * mm).round(), bottom = (22.2 * mm).round();
  final out = img.Image(width: s + side * 2, height: s + top + bottom);
  img.fill(out, color: img.ColorRgb8(244, 242, 235));
  img.compositeImage(out, photo, dstX: side, dstY: top);
  return out;
}

/// SX-70 development, t from 0 (ejected) to 1 (developed): the picture starts
/// blue-green and dark, warms and gains contrast. Returns a 4×5 colour matrix
/// for the UI to show the finished photo "developing". The chemistry is not
/// simulated, only its look over time, compressed to the profile's seconds.
List<double> sx70DevelopMatrix(double t) {
  t = t.clamp(0.0, 1.0);
  final e = 1 - math.pow(1 - t, 2.2).toDouble();
  final contrast = 0.15 + 0.85 * e;
  final lift = (1 - e) * 0.32;
  final r = contrast * (0.55 + 0.45 * e), g = contrast * (0.78 + 0.22 * e), b = contrast;
  return [
    r,
    0,
    0,
    0,
    (lift * 0.55) * 255,
    0,
    g,
    0,
    0,
    (lift * 0.95) * 255,
    0,
    0,
    b,
    0,
    (lift * 1.05) * 255,
    0,
    0,
    0,
    1,
    0,
  ];
}

// ── the whole thing ─────────────────────────────────────────────────────────

RenderResult renderPhoto(img.Image capture, CameraProfile p, RenderOptions o) {
  final exposure = exposeFor(p, o.scene, flash: o.flash);
  var frame = cropToFormat(capture, p.isVideo ? 4 / 3 : p.aspect);
  final long = p.isVideo
      ? 640
      : p.isDigital
      ? math.max(p.sensor!.width, p.sensor!.height)
      : p.maxLongEdge;
  frame = fitLongEdge(frame, long, o.maxPixels);
  var s = toLinear(frame);

  if (p.film != null) {
    final shake = exposure.flash ? 0.0 : shakeBlurPx(p, exposure.shutterS, math.max(s.w, s.h));
    final trace = developFilm(s, p, exposure, seed: o.seed, shakePx: shake);
    return RenderResult(_to8bit(s), exposure, (s.w, s.h), shakePx: shake, film: trace);
  }

  // exposure (linear light)
  final gain = math.pow(2, exposure.visibleStops).toDouble();
  if (gain != 1) {
    for (final c in s.ch) {
      for (var i = 0; i < s.n; i++) {
        c[i] *= gain;
      }
    }
  }
  if (exposure.flash) flashCoverage(s, p.flash);
  final shakePx = exposure.flash ? 0.0 : shakeBlurPx(p, exposure.shutterS, math.max(s.w, s.h));
  handShake(s, shakePx, o.seed);
  // lens
  s = lensGeometry(s, p.lens);
  edgeSoftness(s, p.lens);
  vignette(s, p.lens);
  // sensor
  if (p.isDigital) {
    sensorNoise(s, p.sensor!, exposure.iso, -math.min(0.0, exposure.errorStops), o.seed);
    final clip = p.sensor!.highlightClip;
    for (final c in s.ch) {
      for (var i = 0; i < s.n; i++) {
        c[i] = math.min(1.0, c[i] / clip);
      }
    }
  }
  final lu = p.exposure.latitudeUnder;
  toneAndColor(s, p, thin: p.isFilm && lu != null ? math.max(0.0, -exposure.errorStops - lu) : 0);

  if (p.isVideo) {
    final lowLight = o.scene.measured ? _smooth(9, 4, o.scene.ev100) : 0.0;
    s = video8(s, p, o.seed, lowLight);
  } else {
    filmGrain(s, p, o.seed, exposure.grainBoost);
    unsharp(s, p.sharpenAmount, p.sharpenRadius * math.max(s.w, s.h) / 2000, edgeOnly: p.sharpenEdgeOnly);
  }

  var out = _to8bit(s);
  if (p.frame == 'sx70' && o.withFrame) out = sx70Frame(out);
  return RenderResult(out, exposure, (s.w, s.h), shakePx: shakePx);
}

img.Image _to8bit(Buf s) {
  final bytes = Uint8List(s.n * 3);
  for (var i = 0, k = 0; i < s.n; i++, k += 3) {
    bytes[k] = (s.r[i] * 255 + 0.5).floor().clamp(0, 255);
    bytes[k + 1] = (s.g[i] * 255 + 0.5).floor().clamp(0, 255);
    bytes[k + 2] = (s.b[i] * 255 + 0.5).floor().clamp(0, 255);
  }
  return img.Image.fromBytes(width: s.w, height: s.h, bytes: bytes.buffer, numChannels: 3);
}

/// JPEG bytes of a result, at the camera's own quality for the digital ones
Uint8List encodeResult(CameraProfile p, img.Image image) => img.encodeJpg(image, quality: p.jpegQuality ?? 94);
