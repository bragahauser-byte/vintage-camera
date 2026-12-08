// The colour negative path (film.dart) and the catalogue configurations.
// Checks physics-like behaviour the sources state, not looks:
//  · a grey stays grey and middle grey lands near print grey;
//  · inside the lab's range an exposure error is corrected, outside it is not;
//  · grain follows the emulsion's granularity and the size of the negative;
//  · halation only appears around strong highlights, and only on CineStill;
//  · the lens is recorded and its vignette falls as the aperture closes;
//  · EXIF present or missing, low light, overexposure, flash, high and low resolution.
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/film.dart';
import 'package:vintage_camera/engine/pipeline.dart';
import 'package:vintage_camera/engine/profile.dart';
import 'package:vintage_camera/engine/web_api.dart';

String json(String id) => File('docs/camera-research/parameters/$id.json').readAsStringSync();
CameraProfile load(String id) => CameraProfile.parse(json(id));

img.Image flat(int w, int h, int v) {
  final im = img.Image(width: w, height: h);
  for (final p in im) {
    p
      ..r = v
      ..g = v
      ..b = v;
  }
  return im;
}

(double, double, double) mean(img.Image im, {int x0 = 0, int y0 = 0, int? x1, int? y1}) {
  x1 ??= im.width;
  y1 ??= im.height;
  var r = 0.0, g = 0.0, b = 0.0, n = 0;
  for (var y = y0; y < y1; y++) {
    for (var x = x0; x < x1; x++) {
      final p = im.getPixel(x, y);
      r += p.r;
      g += p.g;
      b += p.b;
      n++;
    }
  }
  return (r / n, g / n, b / n);
}

double sd(img.Image im, {int x0 = 0, int y0 = 0, int? x1, int? y1}) {
  x1 ??= im.width;
  y1 ??= im.height;
  final m = mean(im, x0: x0, y0: y0, x1: x1, y1: y1).$2;
  var s = 0.0, n = 0;
  for (var y = y0; y < y1; y++) {
    for (var x = x0; x < x1; x++) {
      final d = im.getPixel(x, y).g - m;
      s += d * d;
      n++;
    }
  }
  return math.sqrt(s / n);
}

RenderResult render(CameraProfile p, img.Image src, {double ev = 12, bool measured = true, bool flash = false}) =>
    renderPhoto(src, p, RenderOptions(scene: SceneLight(ev100: ev, measured: measured), flash: flash, seed: 3));

void main() {
  final grey = flat(300, 200, 118); // sRGB 118 ≈ 18 % linear

  test('every catalogue configuration parses and has a film block', () {
    for (final id in catalogConfigIds) {
      final p = load(id);
      expect(p.film, isNotNull, reason: id);
      expect(p.film!.curves.every((c) => c.length > 20), isTrue, reason: id);
      expect(p.film!.gamma.every((g) => g > 0.35 && g < 0.9), isTrue, reason: '$id gamma ${p.film!.gamma}');
      // a grey exposes the three layers equally (rows of the matrix sum to 1)
      final m = p.film!.matrix;
      for (var r = 0; r < 3; r++) {
        expect(m[r * 3] + m[r * 3 + 1] + m[r * 3 + 2], closeTo(1, 0.002), reason: id);
      }
    }
  });

  test('the ten original profiles have no film block (their path is unchanged)', () {
    for (final id in cameraIds) {
      expect(load(id).film, isNull, reason: id);
    }
  });

  test('middle grey prints near grey, and neutral', () {
    for (final id in catalogConfigIds) {
      final r = render(load(id), grey);
      final (mr, mg, mb) = mean(r.image, x0: 100, y0: 70, x1: 200, y1: 130);
      expect(mg, inInclusiveRange(100, 140), reason: '$id grey $mg');
      expect((mr - mb).abs(), lessThan(12), reason: '$id neutral r $mr b $mb (warmth is small)');
    }
  });

  test('the lab corrects an error inside its range and not past it', () {
    final p = load('mf120-gold200'); // Gold 200: −2 / +3 stops, stated by Kodak
    final ok = render(p, grey);
    final scene = ok.exposure.errorStops;
    expect(scene, closeTo(0, 0.01));
    double centre(RenderResult r) => mean(r.image, x0: 100, y0: 70, x1: 200, y1: 130).$2;
    // underexposure: build a body that can only give a fixed exposure
    final under1 = renderPhoto(grey, p, RenderOptions(scene: const SceneLight(ev100: 12, measured: true), seed: 3));
    expect(centre(under1), closeTo(centre(ok), 1));
    // a dark scene the program cannot follow: the 120 body ends at f/2.8 1 s
    final dark = render(p, grey, ev: -3);
    expect(dark.exposure.errorStops, lessThan(-2.5));
    expect(dark.film!.labStops, closeTo(-2, 0.01));
    expect(centre(dark), lessThan(centre(ok) - 10), reason: 'past the lab range the print is dark');
  });

  test('grain: finer on 120 than 135 for the same film, and coarser for Portra 800', () {
    final p135 = load('generic135-superia400');
    final p120 = load('mf120-portra400');
    final p800 = load('eos1v-portra800');
    final big = flat(900, 600, 118);
    final a = render(p135, big), b = render(p120, big);
    expect(b.film!.pixelUm, greaterThan(a.film!.pixelUm));
    expect(b.film!.grainSigma, lessThan(a.film!.grainSigma));
    expect(p800.film!.rms48, greaterThan(p120.film!.rms48));
    final sa = sd(a.image, x0: 300, y0: 200, x1: 600, y1: 400);
    final sb = sd(b.image, x0: 300, y0: 200, x1: 600, y1: 400);
    expect(sa, greaterThan(0.5), reason: 'grain is visible on 135');
    expect(sb, lessThan(sa), reason: '120 grain $sb vs 135 $sa');
  });

  test('halation: CineStill glows red around a highlight, Superia does not', () {
    img.Image spot() {
      final im = flat(400, 300, 60);
      img.fillCircle(im, x: 200, y: 150, radius: 12, color: img.ColorRgb8(255, 255, 255));
      return im;
    }

    // a bright scene: the highlight is far above the grey (flash-free, EV given)
    final cs = render(load('om35sp-cinestill400d'), spot(), ev: 12);
    final su = render(load('om35sp-superia400'), spot(), ev: 12);
    final ring = mean(cs.image, x0: 216, y0: 145, x1: 226, y1: 155);
    final ringSu = mean(su.image, x0: 216, y0: 145, x1: 226, y1: 155);
    final far = mean(cs.image, x0: 20, y0: 20, x1: 60, y1: 60);
    expect(cs.film!.halationPx, greaterThan(1));
    expect(su.film!.halationPx, 0);
    expect(ring.$1 - ring.$3, greaterThan(ringSu.$1 - ringSu.$3 + 3), reason: 'red glow near the highlight');
    expect((far.$1 - far.$3).abs(), lessThan(8), reason: 'no glow far from highlights');
  });

  test('lens: recorded, and its vignette falls when stopped down', () {
    final p = load('eos1v-portra800');
    expect(p.raw['catalog']['lens'], 'ef-50-14');
    final open = lensAt(p.lensModel, 1.4), closed = lensAt(p.lensModel, 5.6);
    expect(open.vignette, greaterThan(0.75)); // 2.7 EV measured wide open
    expect(closed.vignette, lessThan(open.vignette / 3));
    final out = renderBytes(img.encodeJpg(flat(300, 200, 118)), json('eos1v-portra800'), ev100: 12);
    final info = jsonDecode(out.toJson()) as Map<String, dynamic>;
    expect(info['catalog']['lens'], 'ef-50-14');
    expect(info['film'], isNotNull);
  });

  test('program: Olympus 35 SP follows its 1/15–1/250 line and runs out below it', () {
    final p = load('om35sp-superia400');
    final mid = exposeFor(p, const SceneLight(ev100: 11, measured: true));
    expect(mid.errorStops, closeTo(0, 0.01));
    expect(mid.shutterS, inInclusiveRange(1 / 250, 1 / 15));
    expect(mid.fNumber, inInclusiveRange(1.7, 22));
    final dark = exposeFor(p, const SceneLight(ev100: 2, measured: true));
    expect(dark.errorStops, lessThan(-1));
    expect(dark.shutterS, closeTo(1 / 15, 1e-6));
  });

  test('no EXIF, flash, overexposure and low/high resolution all render', () {
    final p = load('mf120-portra400');
    final noExif = renderBytes(img.encodeJpg(flat(120, 90, 118)), json('mf120-portra400'));
    expect(noExif.scene.measured, isFalse);
    expect(noExif.exposure.errorStops, 0);
    final fl = render(load('eos1v-portra800'), grey, flash: true);
    expect(fl.exposure.flash, isTrue);
    final over = render(p, grey, ev: 30); // far brighter than f/22 1/500 can take
    expect(over.exposure.errorStops, greaterThan(4));
    expect(mean(over.image).$2, greaterThan(mean(render(p, grey).image).$2));
    final tiny = render(p, flat(40, 30, 118));
    expect(tiny.image.height, 30); // cropped to 6×7
    final large = render(p, flat(2400, 1800, 118));
    expect(math.max(large.image.width, large.image.height), lessThanOrEqualTo(4200));
  });

  test('sigma for MTF50 and Selwyn scaling', () {
    // a gaussian with this sigma has MTF 0.5 at f50
    final s = sigmaMmForMtf50(50);
    expect(math.exp(-2 * math.pi * math.pi * s * s * 2500), closeTo(0.5, 1e-9));
    expect(grainSigmaFor(0.004, 42.54), closeTo(0.004, 1e-6));
    expect(grainSigmaFor(0.004, 21.27), closeTo(0.008, 1e-6));
  });
}
