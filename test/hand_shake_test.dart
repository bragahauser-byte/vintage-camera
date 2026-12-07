import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/pipeline.dart';
import 'package:vintage_camera/engine/profile.dart';

CameraProfile load(String id) =>
    CameraProfile.parse(File('docs/camera-research/parameters/$id.json').readAsStringSync());

void main() {
  test('35 mm equivalent focal length from lens and frame', () {
    expect(load('contax-t2').equivFocalMm, closeTo(38, 0.01)); // 35 mm frame
    expect(load('polaroid-sx70').equivFocalMm, closeTo(116 * 43.27 / 111.72, 0.1)); // ≈ 45 mm
    expect(load('instamatic-104').equivFocalMm, closeTo(43 * 43.27 / 39.6, 0.1)); // ≈ 47 mm
    expect(load('canon-sd1000').equivFocalMm, 35); // stated by the profile
    expect(load('sony-ccd-tr55').equivFocalMm, isNull);
  });

  test('streak follows the 1/focal rule and is capped', () {
    final p = load('contax-t2');
    // 1/500 s with a 38 mm lens: well under a pixel, nothing to do
    expect(shakeBlurPx(p, 1 / 500, 2400), lessThan(1));
    // at 1/38 s the streak is the circle of confusion: 0.03 / 36 of the side
    expect(shakeBlurPx(p, 1 / 38, 2400), closeTo(2, 0.01));
    // 1/8 s is clearly shaken
    expect(shakeBlurPx(p, 1 / 8, 2400), closeTo(9.5, 0.01));
    expect(shakeBlurPx(p, 1, 2400), closeTo(76, 0.01));
    // 2 s handheld would be 152 px: capped at 5% of the side
    expect(shakeBlurPx(p, 2, 2400), 120);
    expect(shakeBlurPx(load('sony-ccd-tr55'), 1 / 60, 640), 0);
  });

  test('a point becomes a straight streak of the right length', () {
    final s = Buf(81, 81);
    for (final c in s.ch) {
      c[40 * 81 + 40] = 1;
    }
    handShake(s, 20, 3);
    var sum = 0.0, far = 0.0;
    for (var y = 0; y < 81; y++) {
      for (var x = 0; x < 81; x++) {
        final v = s.r[y * 81 + x];
        sum += v;
        if (v > 1e-4) {
          final d = ((x - 40) * (x - 40) + (y - 40) * (y - 40)).toDouble();
          if (d > far) far = d;
        }
      }
    }
    expect(sum, closeTo(1, 0.05)); // light is moved, not added or lost
    expect(far, inInclusiveRange(9 * 9, 12 * 12)); // half of a 20 px streak
    // nothing below a pixel
    final t = Buf(9, 9)..r[40] = 1;
    handShake(t, 0.8, 3);
    expect(t.r[40], 1);
  });

  test('renders shake in dim light without flash, never with flash', () {
    final scene = img.Image(width: 600, height: 400);
    for (var y = 0; y < 400; y++) {
      for (var x = 0; x < 600; x++) {
        final v = ((x ~/ 20) + (y ~/ 20)).isEven ? 220 : 40;
        scene.setPixelRgb(x, y, v, v, v);
      }
    }
    final p = load('contax-t2');
    final dim = SceneLight(ev100: 4, measured: true);
    final noFlash = renderPhoto(scene, p, RenderOptions(scene: dim));
    expect(noFlash.exposure.shutterS, greaterThan(1 / 20));
    expect(noFlash.shakePx, greaterThan(1));
    final flash = renderPhoto(scene, p, RenderOptions(scene: dim, flash: true));
    expect(flash.shakePx, 0);
    final sun = renderPhoto(scene, p, RenderOptions(scene: const SceneLight(ev100: 15, measured: true)));
    expect(sun.shakePx, lessThan(1));
  });
}
