// Every profile parses, keeps its sourced facts, and stays distinct.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:vintage_camera/engine/profile.dart';

CameraProfile load(String id) => CameraProfile.parse(File('docs/camera-research/parameters/$id.json').readAsStringSync());

void main() {
  final all = {for (final id in cameraIds) id: load(id)};

  test('the ten profiles exist and parse', () {
    expect(all.length, 10);
    for (final p in all.values) {
      expect(p.name, isNotEmpty);
      expect(p.basisOf('format'), isNotNull, reason: '${p.id} format needs a basis');
    }
  });

  test('formats come from the sources', () {
    expect(all['brownie-hawkeye-flash']!.aspect, 1); // 2¼ × 2¼ in on 620
    expect(all['instamatic-104']!.aspect, 1); // 28 × 28 mm on 126
    expect(all['polaroid-sx70']!.aspect, 1);
    expect(all['polaroid-sx70']!.frame, 'sx70');
    expect(all['lomo-lc-a']!.aspect, 1.5); // 24 × 36
    expect(all['olympus-mju-ii']!.aspect, 1.5);
    expect(all['contax-t2']!.aspect, 1.5);
    expect(all['kodak-funsaver']!.aspect, 1.5);
    expect(all['canon-sd1000']!.aspect, closeTo(4 / 3, 0.001));
    expect(all['fujifilm-f30']!.aspect, closeTo(4 / 3, 0.001));
    expect(all['sony-ccd-tr55']!.isVideo, isTrue);
  });

  test('sourced numbers', () {
    final lca = all['lomo-lc-a']!;
    expect(lca.optics['focalMm'], 32);
    expect(lca.optics['fNumber'], 2.8);
    expect(lca.optics['zones'], [0.8, 1.5, 3, 1000000000]);
    expect(lca.exposure.apertureRange, [2.8, 16]);
    final sx = all['polaroid-sx70']!;
    expect(sx.exposure.filmIso, 160);
    expect(sx.exposure.calibratedIso, 100);
    expect(sx.flash.canFire, isFalse);
    final insta = all['instamatic-104']!;
    expect(insta.flash.type, FlashType.flashcube);
    expect(insta.flash.shotsPerCube, 4);
    expect(insta.exposure.mode, ExposureMode.fixed);
    expect(all['canon-sd1000']!.sensor!.width, 3072);
    expect(all['canon-sd1000']!.sensor!.height, 2304);
    expect(all['fujifilm-f30']!.sensor!.width, 2848);
    expect(all['fujifilm-f30']!.exposure.isoRange!.last, 3200);
    final v = all['sony-ccd-tr55']!.video!;
    expect(v.interlaced, isTrue);
    expect(v.lumaHorizontalLines, inInclusiveRange(240, 280));
    expect(v.chromaHorizontalLines, lessThan(v.lumaHorizontalLines));
  });

  test('flash types are not invented', () {
    expect(all['brownie-hawkeye-flash']!.flash.type, FlashType.bulbExternal);
    expect(all['lomo-lc-a']!.flash.type, FlashType.hotshoeExternal);
    expect(all['kodak-funsaver']!.flash.type, FlashType.builtIn);
    expect(all['sony-ccd-tr55']!.flash.canFire, isFalse);
  });

  test('look-alike pairs are not the same profile', () {
    Map<String, dynamic> render(String id) => all[id]!.raw['render'] as Map<String, dynamic>;
    expect(render('contax-t2'), isNot(equals(render('olympus-mju-ii'))));
    expect(render('canon-sd1000'), isNot(equals(render('fujifilm-f30'))));
    expect(all['canon-sd1000']!.sensor!.chromaRatio, isNot(all['fujifilm-f30']!.sensor!.chromaRatio));
  });

  test('ISO noise rises with ISO on both CCDs', () {
    for (final id in ['canon-sd1000', 'fujifilm-f30']) {
      final s = all[id]!.sensor!;
      expect(s.noiseAt(1600), greaterThan(s.noiseAt(400)));
      expect(s.noiseAt(400), greaterThan(s.noiseAt(100)));
    }
  });
}
