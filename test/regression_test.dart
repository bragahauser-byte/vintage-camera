// Regression: the ten original profiles must render exactly as before the
// catalogue and the colour negative path were added. The hashes were made
// with the engine of commit 970c940 (main before this change) on the same
// synthetic scene; any change to their pixels fails here.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/pipeline.dart';
import 'package:vintage_camera/engine/profile.dart';

String fnv(List<int> b) {
  var h = 0x811c9dc5;
  for (final v in b) {
    h ^= v;
    h = (h * 0x01000193) & 0xffffffff;
  }
  return h.toRadixString(16);
}

const golden = {
  'brownie-hawkeye-flash@4.0': 'b9284c05',
  'brownie-hawkeye-flash@12.0': '1b944bf9',
  'brownie-hawkeye-flash@16.0': '2dc6878e',
  'instamatic-104@4.0': 'f4897d9e',
  'instamatic-104@12.0': '990afa3f',
  'instamatic-104@16.0': '2975acce',
  'polaroid-sx70@4.0': '79268c54',
  'polaroid-sx70@12.0': 'd233888d',
  'polaroid-sx70@16.0': 'd233888d',
  'lomo-lc-a@4.0': '59a43fb9',
  'lomo-lc-a@12.0': '286976e4',
  'lomo-lc-a@16.0': 'ac9c9b0d',
  'sony-ccd-tr55@4.0': '3715ee84',
  'sony-ccd-tr55@12.0': 'f478c9a3',
  'sony-ccd-tr55@16.0': 'f478c9a3',
  'kodak-funsaver@4.0': '81f1f995',
  'kodak-funsaver@12.0': '5ed1183e',
  'kodak-funsaver@16.0': '941a331b',
  'contax-t2@4.0': 'fd7272f1',
  'contax-t2@12.0': 'fd7272f1',
  'contax-t2@16.0': 'a44959b2',
  'olympus-mju-ii@4.0': '94415599',
  'olympus-mju-ii@12.0': '94415599',
  'olympus-mju-ii@16.0': 'c21c6369',
  'canon-sd1000@4.0': '71998278',
  'canon-sd1000@12.0': 'a3481bcb',
  'canon-sd1000@16.0': 'a3481bcb',
  'fujifilm-f30@4.0': 'c9c83d06',
  'fujifilm-f30@12.0': 'a20df98f',
  'fujifilm-f30@16.0': 'a20df98f',
};

void main() {
  final im = img.Image(width: 240, height: 180);
  for (var y = 0; y < 180; y++) {
    for (var x = 0; x < 240; x++) {
      im.setPixelRgb(x, y, x, y, (x * y) % 256);
    }
  }
  for (final id in cameraIds) {
    test('$id renders as before', () {
      final p = CameraProfile.parse(File('docs/camera-research/parameters/$id.json').readAsStringSync());
      for (final ev in [4.0, 12.0, 16.0]) {
        final r = renderPhoto(im, p, RenderOptions(scene: SceneLight(ev100: ev, measured: true), seed: 5, maxPixels: 120000));
        expect(fnv(r.image.getBytes()), golden['$id@$ev'], reason: 'EV $ev');
      }
    });
  }
}
