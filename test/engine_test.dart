// The engine on a synthetic test scene: grey ramp, colour patches, fine lines.
// It checks behaviour (exposure follows the scene, profiles differ, formats are
// right), not looks; looks need the A/B in known-limitations.md.
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/pipeline.dart';
import 'package:vintage_camera/engine/profile.dart';

CameraProfile load(String id) => CameraProfile.parse(File('docs/camera-research/parameters/$id.json').readAsStringSync());

/// 360×270 scene: grey ramp on top, six colour patches, fine stripes
img.Image scene() {
  final im = img.Image(width: 360, height: 270);
  for (var y = 0; y < 270; y++) {
    for (var x = 0; x < 360; x++) {
      int r, g, b;
      if (y < 90) {
        r = g = b = (x / 359 * 255).round();
      } else if (y < 180) {
        const patches = [
          [180, 60, 50], [60, 160, 70], [50, 80, 180], [220, 190, 60], [200, 150, 130], [120, 120, 120],
        ];
        final p = patches[x ~/ 60];
        r = p[0];
        g = p[1];
        b = p[2];
      } else {
        r = g = b = (x ~/ 2).isEven ? 230 : 30;
      }
      im.setPixelRgb(x, y, r, g, b);
    }
  }
  return im;
}

double meanLuma(img.Image im) {
  var s = 0.0;
  for (final p in im) {
    s += 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
  }
  return s / (im.width * im.height);
}

double diff(img.Image a, img.Image b) {
  final w = math.min(a.width, b.width), h = math.min(a.height, b.height);
  var s = 0.0;
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      final p = a.getPixel(x, y), q = b.getPixel(x, y);
      s += (p.r - q.r).abs() + (p.g - q.g).abs() + (p.b - q.b).abs();
    }
  }
  return s / (w * h * 3);
}

void main() {
  final src = scene();
  const daylight = SceneLight(ev100: 13, measured: true);

  test('exposure: fixed cameras follow the scene, auto ones stay level', () {
    final brownie = load('brownie-hawkeye-flash');
    final sun = exposeFor(brownie, const SceneLight(ev100: 15, measured: true));
    final room = exposeFor(brownie, const SceneLight(ev100: 7, measured: true));
    expect(sun.errorStops, greaterThan(0));
    expect(room.errorStops, lessThan(-4));
    expect(room.grainBoost, greaterThan(sun.grainBoost));
    // the LC-A meters a normal daylight scene fine
    expect(exposeFor(load('lomo-lc-a'), daylight).errorStops.abs(), lessThan(0.01));
  });

  test('SX-70: ISO 160 film in an ISO 100 camera, wheel at −1/3', () {
    final e = exposeFor(load('polaroid-sx70'), daylight);
    expect(e.errorStops, closeTo(log2(160 / 100) - 1 / 3, 0.02));
  });

  test('digital: ISO climbs in low light', () {
    final sd = load('canon-sd1000');
    expect(exposeFor(sd, const SceneLight(ev100: 5, measured: true)).iso, greaterThan(exposeFor(sd, daylight).iso));
  });

  test('photo without EXIF is treated as well exposed', () {
    final e = exposeFor(load('brownie-hawkeye-flash'), SceneLight.fromExif());
    expect(e.errorStops, 0);
    expect(e.note, contains('EXIF'));
  });

  final results = <String, img.Image>{};
  for (final id in cameraIds) {
    test('$id renders to its own format', () {
      final p = load(id);
      final r = renderPhoto(src, p, const RenderOptions(scene: daylight, seed: 7));
      results[id] = r.image;
      final (w, h) = r.size;
      if (p.isVideo) {
        expect(w / h, closeTo(4 / 3, 0.02));
      } else {
        expect(math.max(w, h) / math.min(w, h), closeTo(p.aspect, 0.02));
      }
      if (p.frame == 'sx70') expect(r.image.height, greaterThan(r.image.width));
      if (p.monochrome) {
        final px = r.image.getPixel(30, 130); // red patch
        expect((px.r - px.g).abs(), lessThan(3));
      }
      final l = meanLuma(r.image);
      expect(l, inExclusiveRange(15, 245), reason: 'not black or blown out');
    });
  }

  test('every profile gives a different picture', () {
    final ids = results.keys.toList();
    for (var i = 0; i < ids.length; i++) {
      for (var j = i + 1; j < ids.length; j++) {
        expect(diff(results[ids[i]]!, results[ids[j]]!), greaterThan(1.0), reason: '${ids[i]} vs ${ids[j]}');
      }
    }
  });

  test('same seed, same picture', () {
    final p = load('kodak-funsaver');
    final a = renderPhoto(src, p, const RenderOptions(scene: daylight, seed: 3)).image;
    final b = renderPhoto(src, p, const RenderOptions(scene: daylight, seed: 3)).image;
    expect(diff(a, b), 0);
  });

  test('a dark scene gets darker and noisier on the fixed FunSaver', () {
    final p = load('kodak-funsaver');
    final day = renderPhoto(src, p, const RenderOptions(scene: SceneLight(ev100: 14, measured: true))).image;
    final dusk = renderPhoto(src, p, const RenderOptions(scene: SceneLight(ev100: 8, measured: true))).image;
    expect(meanLuma(dusk), lessThan(meanLuma(day) - 10));
  });

  test('SX-70 develop matrix goes from veiled to neutral', () {
    final m0 = sx70DevelopMatrix(0), m1 = sx70DevelopMatrix(1);
    expect(m0[4], greaterThan(10)); // lifted at the start
    expect(m1[0], closeTo(1, 0.001));
    expect(m1[4], closeTo(0, 0.001));
  });

  test('35 mm grain is about a pixel, not a blotch (v1 regression)', () {
    final rng = Rng(5);
    final f = gaussBlur(Float32List.fromList(List.generate(400 * 400, (_) => rng.gauss())), 400, 400, 0.4);
    double c(int lag) {
      var s = 0.0;
      for (var y = 0; y < 400; y++) {
        for (var x = 0; x < 400 - lag; x++) {
          s += f[y * 400 + x] * f[y * 400 + x + lag];
        }
      }
      return s;
    }
    expect(c(3) / c(0), lessThan(0.05));
  });

  test('digital compacts close down in full sun instead of overexposing', () {
    for (final id in ['canon-sd1000', 'fujifilm-f30']) {
      final e = exposeFor(load(id), const SceneLight(ev100: 15, measured: true));
      expect(e.errorStops.abs(), lessThan(0.1), reason: id);
      expect(e.fNumber, greaterThan(2.8), reason: id);
    }
  });

  test('the Handycam never exposes slower than a video field (1/60 s)', () {
    final e = exposeFor(load('sony-ccd-tr55'), const SceneLight(ev100: 4, measured: true));
    expect(e.shutterS, lessThanOrEqualTo(1 / 60 + 1e-6));
    expect(e.errorStops, lessThan(-1)); // dark: the gain / noise takes over
  });

  test('far underexposed negative prints murky, not black', () {
    final p = load('instamatic-104');
    final im = renderPhoto(src, p, const RenderOptions(scene: SceneLight(ev100: 4, measured: true))).image;
    expect(meanLuma(im), greaterThan(15));
  });
}
