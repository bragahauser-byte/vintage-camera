import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/scene_exif.dart';

Uint8List jpegWith({int? tNum, int? tDen, double? f, int? iso, int? flash}) {
  final im = img.Image(width: 16, height: 16);
  final e = im.exif.exifIfd;
  if (tNum != null) e[0x829a] = img.IfdValueRational(tNum, tDen!);
  if (f != null) e[0x829d] = img.IfdValueRational((f * 10).round(), 10);
  if (iso != null) e[0x8827] = img.IfdValueShort(iso);
  if (flash != null) e[0x9209] = img.IfdValueShort(flash);
  return img.encodeJpg(im);
}

void main() {
  test('sunny 16: 1/125 s, f/16, ISO 100 is about EV 15', () {
    final s = sceneLightFromBytes(jpegWith(tNum: 1, tDen: 125, f: 16, iso: 100));
    expect(s.measured, isTrue);
    expect(s.ev100, closeTo(15, 0.05));
    expect(s.flashFired, isFalse);
  });

  test('phone indoors: 1/30 s, f/1.8, ISO 800 is about EV 3.6', () {
    final s = sceneLightFromBytes(jpegWith(tNum: 1, tDen: 30, f: 1.8, iso: 800));
    expect(s.ev100, closeTo(evFrom(1.8, 1 / 30, 800), 1e-9));
    expect(s.ev100, closeTo(3.6, 0.1));
  });

  test('Flash tag bit 0 marks the flash as fired', () {
    expect(sceneLightFromBytes(jpegWith(tNum: 1, tDen: 60, f: 2.8, iso: 400, flash: 0x19)).flashFired, isTrue);
    expect(sceneLightFromBytes(jpegWith(tNum: 1, tDen: 60, f: 2.8, iso: 400, flash: 0x10)).flashFired, isFalse);
  });

  test('missing values, no EXIF, or not a JPEG give an unmeasured scene', () {
    expect(sceneLightFromBytes(jpegWith(tNum: 1, tDen: 60, iso: 100)).measured, isFalse);
    expect(sceneLightFromBytes(img.encodeJpg(img.Image(width: 8, height: 8))).measured, isFalse);
    expect(sceneLightFromBytes(img.encodePng(img.Image(width: 8, height: 8))).measured, isFalse);
    expect(sceneLightFromBytes(Uint8List.fromList([1, 2, 3])).measured, isFalse);
  });
}
