import 'dart:convert';
import 'dart:typed_data';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/web_api.dart';

void main() {
  final scene = img.Image(width: 320, height: 240);
  for (var y = 0; y < 240; y++) {
    for (var x = 0; x < 320; x++) {
      scene.setPixelRgb(x, y, x * 255 ~/ 319, y * 255 ~/ 239, 128);
    }
  }
  final jpeg = img.encodeJpg(scene);

  test('bytes in, a decodable JPEG of the camera\'s format out', () {
    final json = File('docs/camera-research/parameters/instamatic-104.json').readAsStringSync();
    final out = renderBytes(jpeg, json, ev100: 13);
    final back = img.decodeJpg(out.jpeg)!;
    expect(back.width, back.height); // 126 is square
    final info = jsonDecode(out.toJson()) as Map<String, dynamic>;
    expect(info['width'], back.width);
    expect(info['note'], contains('fixa'));
  });

  test('no EV means not measured: treated as well exposed', () {
    final json = File('docs/camera-research/parameters/kodak-funsaver.json').readAsStringSync();
    final out = renderBytes(jpeg, json);
    expect(out.exposure.errorStops, 0);
  });

  test("without an EV the scene light comes from the photo's EXIF", () {
    final lit = img.Image.from(scene);
    lit.exif.exifIfd[0x829a] = img.IfdValueRational(1, 500); // 1/500 s
    lit.exif.exifIfd[0x829d] = img.IfdValueRational(16, 1); // f/16
    lit.exif.exifIfd[0x8827] = img.IfdValueShort(100); // ISO 100: EV ≈ 17
    final json = File('docs/camera-research/parameters/kodak-funsaver.json').readAsStringSync();
    final out = renderBytes(img.encodeJpg(lit), json);
    expect(out.scene.measured, isTrue);
    expect(out.scene.ev100, closeTo(17, 0.05));
    // a fixed-exposure camera is far over in light this bright
    expect(out.exposure.errorStops, greaterThan(1));
    final info = jsonDecode(out.toJson()) as Map<String, dynamic>;
    expect(info['measured'], isTrue);
    expect(info['shakePx'], isA<num>());
  });

  test('every profile renders through the byte API', () {
    for (final f in Directory('docs/camera-research/parameters').listSync().whereType<File>().where((f) => !f.path.endsWith('catalog.json'))) {
      final out = renderBytes(jpeg, f.readAsStringSync(), ev100: 12, maxPixels: 200000);
      expect(out.jpeg.length, greaterThan(1000), reason: f.path);
    }
  });

  test('garbage is refused clearly', () {
    final json = File('docs/camera-research/parameters/contax-t2.json').readAsStringSync();
    expect(() => renderBytes(Uint8List.fromList([1, 2, 3]), json), throwsFormatException);
  });

  test('exposure for the live preview matches the finished picture', () {
    final json = File('docs/camera-research/parameters/kodak-funsaver.json').readAsStringSync();
    final dark = jsonDecode(exposureJson(json, ev100: 6)) as Map<String, dynamic>;
    final out = renderBytes(jpeg, json, ev100: 6);
    final info = jsonDecode(out.toJson()) as Map<String, dynamic>;
    expect(dark['visibleStops'], info['visibleStops']);
    expect(dark['iso'], 800);
    expect((dark['visibleStops'] as num) < 0, isTrue);
    expect((dark['shakePx1000'] as num) >= 0, isTrue);
    final unknown = jsonDecode(exposureJson(json)) as Map<String, dynamic>;
    expect(unknown['errorStops'], 0);
    expect(unknown['measured'], false);
  });
}
