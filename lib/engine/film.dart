// Colour negative: the path of the catalogue configurations (profiles with a
// `film` block). The ten original profiles keep their own path (pipeline.dart).
//
// Stages, each one separate and each with its numbers from the profile:
//   input (linear sRGB of the phone's capture) and exposure
//   → optics: hand shake, distortion, lateral CA, soft edges, vignette that
//     falls as the lens is stopped down (catalogue lens, from reviews)
//   → emulsion
//       · spectral sensitivity: 3×3 matrix from the published curves
//       · halation (films without anti-halation layer): red glow around the
//         strong highlights only
//       · sharpness: one gaussian per layer with the layer's published MTF50
//       · characteristic curves: density per layer against log exposure
//       · grain: in density, from the RMS granularity (48 µm aperture) scaled
//         to the size of one output pixel on the negative (Selwyn's law)
//   → development and scan (apart from the emulsion)
//       · the lab corrects the exposure up to its range and balances grey
//       · inversion: density back to log exposure through each layer's gamma
//       · interimage (colour separation) and warmth, then a print curve
//   → output (sRGB, 8 bit).

import 'dart:math' as math;
import 'dart:typed_data';

import 'exposure.dart';
import 'pipeline.dart';
import 'profile.dart';

const double _log2of10 = 0.30103;

/// LensParams of a catalogue lens at the aperture the camera picked: the
/// corner falloff measured wide open disappears as the lens is stopped down
/// (gone after `clearStops`, as the reviews describe), soft corners too.
LensParams lensAt(LensModel? m, double fNumber) {
  if (m == null) return const LensParams();
  final stops = math.max(0.0, 2 * log2(fNumber / m.maxAperture));
  final left = math.max(0.0, 1 - stops / math.max(0.5, m.clearStops));
  final vEv = m.vignetteEv * (0.12 + 0.88 * left);
  return LensParams(
    vignette: 1 - math.pow(2, -vEv).toDouble(),
    vignetteSoftness: 0.85,
    distortion: m.distortionPct / 100,
    chromaticAberration: m.caPx * 1000 / 5616 * 1.25,
    edgeBlur: m.edgeSoft * 1.6 * (0.25 + 0.75 * left),
    centerSharpRadius: 0.45,
  );
}

/// σ in mm of the gaussian whose MTF crosses 50 % at [f50] cycles/mm
double sigmaMmForMtf50(double f50) => math.sqrt(math.ln2 / 2) / (math.pi * f50);

/// RMS granularity (density) seen through a square pixel of [pixelUm]
/// micrometres, from the value measured with a 48 µm circular aperture:
/// Selwyn, σ·√area constant. A 48 µm circle has the area of a 42.5 µm square.
double grainSigmaFor(double rms48, double pixelUm) => rms48 * 42.54 / math.max(1.0, pixelUm);

class FilmTrace {
  FilmTrace({required this.labStops, required this.pixelUm, required this.grainSigma, required this.mtfSigmaPx, required this.halationPx});

  /// exposure correction the lab printed in (stops, + when the negative was dense)
  final double labStops;

  /// size of one output pixel on the negative
  final double pixelUm;
  final double grainSigma;
  final List<double> mtfSigmaPx;
  final double halationPx;

  Map<String, dynamic> toJson() => {
    'labStops': (labStops * 100).round() / 100,
    'pixelUm': (pixelUm * 10).round() / 10,
    'grainSigmaD': (grainSigma * 10000).round() / 10000,
    'mtfSigmaPx': [for (final v in mtfSigmaPx) (v * 100).round() / 100],
    'halationPx': (halationPx * 10).round() / 10,
  };
}

/// Renders [s] (linear light, already cropped and sized, exposure gain NOT
/// applied) as the catalogue film. Returns display values 0–1 in [s].
FilmTrace developFilm(Buf s, CameraProfile p, ExposureResult e, {required int seed, double shakePx = 0}) {
  final f = p.film!;
  final long = math.max(s.w, s.h);
  final pxPerMm = long / f.frameMm[0];
  final pixelUm = 1000 / pxPerMm;

  // ── exposure on the negative: the real error, not what the print shows ──
  final gain = math.pow(2, e.errorStops).toDouble();
  if (gain != 1) {
    for (final c in s.ch) {
      for (var i = 0; i < s.n; i++) {
        c[i] *= gain;
      }
    }
  }
  if (e.flash) flashCoverage(s, p.flash);

  // ── optics ──
  handShake(s, shakePx, seed);
  final lens = lensAt(p.lensModel, e.fNumber);
  var o = lensGeometry(s, lens);
  edgeSoftness(o, lens);
  vignette(o, lens);

  // ── emulsion: spectral sensitivity ──
  final m = f.matrix;
  for (var i = 0; i < o.n; i++) {
    final r = o.r[i], g = o.g[i], b = o.b[i];
    o.r[i] = m[0] * r + m[1] * g + m[2] * b;
    o.g[i] = m[3] * r + m[4] * g + m[5] * b;
    o.b[i] = m[6] * r + m[7] * g + m[8] * b;
  }

  // ── halation: light that crossed the base and came back to the red layer ──
  var halPx = 0.0;
  final h = f.halation;
  if (h != null && h.strength > 0) {
    final threshold = 0.18 * math.pow(2, h.thresholdStops);
    final bright = Float32List(o.n);
    for (var i = 0; i < o.n; i++) {
      final y = 0.2126 * o.r[i] + 0.7152 * o.g[i] + 0.0722 * o.b[i];
      bright[i] = math.max(0.0, y - threshold).toDouble();
    }
    halPx = h.radiusMm * pxPerMm;
    final glow = blur(bright, o.w, o.h, math.max(0.6, halPx));
    final chans = o.ch;
    for (var k = 0; k < 3; k++) {
      final wgt = h.weights.length > k ? h.weights[k] * h.strength : 0.0;
      if (wgt == 0) continue;
      final c = chans[k];
      for (var i = 0; i < o.n; i++) {
        c[i] += glow[i] * wgt;
      }
    }
  }

  // ── emulsion: sharpness per layer (MTF50) ──
  final mtfPx = [for (final f50 in f.mtf50) sigmaMmForMtf50(f50) * pxPerMm];
  final layers = o.ch;
  for (var k = 0; k < 3; k++) {
    if (mtfPx[k] >= 0.25) layers[k].setAll(0, gaussBlur(layers[k], o.w, o.h, mtfPx[k]));
  }

  // ── emulsion: density per layer, then grain in density ──
  final sigmaD = grainSigmaFor(f.rms48, pixelUm);
  final rng = Rng(seed ^ 0x2545f491);
  final shared = Float32List(o.n);
  for (var i = 0; i < o.n; i++) {
    shared[i] = rng.gauss();
  }
  // grain clumps over about one grain (≈ 1–2 µm): below a pixel, white noise
  final corr = math.max(0.0, 2.0 / pixelUm - 0.25);
  final sharedB = corr > 0.2 ? gaussBlur(shared, o.w, o.h, corr) : shared;
  for (var k = 0; k < 3; k++) {
    final c = layers[k];
    final own = Float32List(o.n);
    for (var i = 0; i < o.n; i++) {
      own[i] = rng.gauss();
    }
    final ownB = corr > 0.2 ? gaussBlur(own, o.w, o.h, corr) : own;
    final dMin = f.curves[k].first.$2;
    for (var i = 0; i < o.n; i++) {
      final x = math.log(math.max(c[i], 1e-6)) / math.ln10 - math.log(0.18) / math.ln10;
      final d = f.density(k, x);
      // granularity grows with the square root of the density above base
      final net = math.max(0.0, d - dMin);
      final sd = sigmaD * math.sqrt(math.max(0.05, net));
      // the three dye layers are mostly independent; part of the clumping is shared
      c[i] = d + sd * (0.55 * sharedB[i] + 0.835 * ownB[i]);
    }
  }

  // ── development and scan ──
  // the lab reads the negative and prints the grey back to grey, up to its range
  final lab = e.errorStops.clamp(-f.labUnder, f.labOver).toDouble();
  final refX = lab * _log2of10;
  final d0 = [for (var k = 0; k < 3; k++) f.density(k, refX)];
  final sat = (1 + f.interimage) * f.scanSaturation;
  // print curve: a logistic in log exposure through grey → 0.461 (sRGB of
  // 18 %); slope 2.3 per decade, about 1.2× the sRGB slope at grey, as a
  // print is more contrasty than the scene (tuned)
  final kLog = 2.3 * f.scanContrast;
  final x0 = 0.156 / kLog;
  final span = f.scanHi - f.scanLo;
  for (var i = 0; i < o.n; i++) {
    // back to log exposure through each layer's gamma, relative to the print grey
    var xr = (layers[0][i] - d0[0]) / f.gamma[0];
    var xg = (layers[1][i] - d0[1]) / f.gamma[1];
    var xb = (layers[2][i] - d0[2]) / f.gamma[2];
    final mean = (xr + xg + xb) / 3;
    xr = mean + (xr - mean) * sat + f.warmth;
    xg = mean + (xg - mean) * sat;
    xb = mean + (xb - mean) * sat - f.warmth;
    o.r[i] = f.scanLo + span / (1 + math.exp(-kLog * (xr - x0)));
    o.g[i] = f.scanLo + span / (1 + math.exp(-kLog * (xg - x0)));
    o.b[i] = f.scanLo + span / (1 + math.exp(-kLog * (xb - x0)));
  }
  unsharp(o, f.scanSharpen, 0.8 * long / 2000);
  // copy back (lensGeometry may have made a new buffer)
  if (!identical(o, s)) {
    s.r.setAll(0, o.r);
    s.g.setAll(0, o.g);
    s.b.setAll(0, o.b);
  }
  return FilmTrace(labStops: lab, pixelUm: pixelUm, grainSigma: sigmaD, mtfSigmaPx: mtfPx, halationPx: halPx);
}
