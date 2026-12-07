// Renders the same test scenes through all ten cameras, for looking at.
//
//   dart run tool/render_samples.dart <scenesDir> <outDir>
//
// <scenesDir> holds the test photos (kept out of the repository: they are not
// the app's). Each scene is given the light it was taken in (EV100), since the
// test photos carry no phone EXIF; the synthetic chart is drawn here.
// Writes <outDir>/<scene>/<camera>.jpg plus <outDir>/render-log.json with the
// simulated exposure of every render.
import 'dart:convert';
import 'dart:io';

import 'package:image/image.dart' as img;
import 'package:vintage_camera/engine/exposure.dart';
import 'package:vintage_camera/engine/pipeline.dart';
import 'package:vintage_camera/engine/profile.dart';

class Scene {
  const Scene(this.id, this.file, this.ev, this.label, {this.flash = false});
  final String id;
  final String? file; // null → synthetic chart
  final double ev;
  final String label;
  final bool flash;
}

const scenes = [
  Scene('01-dia-cidade', 's1.jpg', 15, 'Sol forte, céu e casas (EV 15)'),
  Scene('02-sombra-jardim', 's2.jpg', 13, 'Sombra aberta, verde e vermelho (EV 13)'),
  Scene('03-ceu-agua', 's4.jpg', 15, 'Céu, nuvens e água com reflexos (EV 15)'),
  Scene('04-interior', 's3.jpg', 7, 'Interior iluminado por lâmpadas (EV 7)'),
  Scene('05-pouca-luz', 's3.jpg', 4, 'Mesmo interior com pouca luz (EV 4)'),
  Scene('06-flash', 's3.jpg', 4, 'Mesmo interior, pouca luz, com flash', flash: true),
  Scene('07-carta', null, 12, 'Carta sintética: cinzas, cores, pele, linhas finas (EV 12)'),
];

/// 1800×1350 chart: grey steps, colour patches, skin tones, fine lines, a soft ramp
img.Image chart() {
  const w = 1800, h = 1350;
  final im = img.Image(width: w, height: h);
  img.fill(im, color: img.ColorRgb8(128, 128, 128));
  // grey steps (top)
  for (var i = 0; i < 12; i++) {
    final v = (i / 11 * 255).round();
    img.fillRect(im, x1: i * 150, y1: 0, x2: i * 150 + 149, y2: 300, color: img.ColorRgb8(v, v, v));
  }
  // colour + skin patches (middle)
  const patches = [
    [115, 82, 68], [194, 150, 130], [98, 122, 157], [87, 108, 67], [133, 128, 177], [103, 189, 170],
    [214, 126, 44], [80, 91, 166], [193, 90, 99], [94, 60, 108], [157, 188, 64], [224, 163, 46],
    [56, 61, 150], [70, 148, 73], [175, 54, 60], [231, 199, 31], [187, 86, 149], [8, 133, 161],
    [240, 205, 180], [222, 170, 140], [176, 120, 90], [120, 78, 56], [80, 52, 40], [255, 255, 255],
  ];
  for (var i = 0; i < patches.length; i++) {
    final x = (i % 6) * 300, y = 320 + (i ~/ 6) * 160;
    final p = patches[i];
    img.fillRect(im, x1: x + 10, y1: y + 10, x2: x + 289, y2: y + 149, color: img.ColorRgb8(p[0], p[1], p[2]));
  }
  // fine lines (resolution) and a smooth ramp (banding)
  for (var y = 980; y < 1160; y++) {
    for (var x = 0; x < w; x++) {
      final period = 2 + (x ~/ 300);
      final on = (x ~/ period).isEven;
      im.setPixelRgb(x, y, on ? 235 : 20, on ? 235 : 20, on ? 235 : 20);
    }
  }
  for (var y = 1170; y < h; y++) {
    for (var x = 0; x < w; x++) {
      final t = x / (w - 1);
      im.setPixelRgb(x, y, (t * 255).round(), (t * 200 + 30).round(), (255 - t * 180).round());
    }
  }
  return im;
}

Future<void> main(List<String> args) async {
  final scenesDir = args[0], outDir = args[1];
  final profiles = Directory('docs/camera-research/parameters')
      .listSync()
      .whereType<File>()
      .where((f) => f.path.endsWith('.json'))
      .map((f) => CameraProfile.parse(f.readAsStringSync()))
      .toList();
  const order = [
    'brownie-hawkeye-flash', 'instamatic-104', 'polaroid-sx70', 'lomo-lc-a', 'sony-ccd-tr55',
    'kodak-funsaver', 'contax-t2', 'olympus-mju-ii', 'canon-sd1000', 'fujifilm-f30',
  ];
  profiles.sort((a, b) => order.indexOf(a.id).compareTo(order.indexOf(b.id)));

  final log = <String, dynamic>{'scenes': [], 'cameras': [for (final p in profiles) {'id': p.id, 'name': p.name}]};
  final cache = <String, img.Image>{};
  for (final s in scenes) {
    final src = s.file == null ? chart() : (cache[s.file!] ??= img.decodeJpg(File('$scenesDir/${s.file}').readAsBytesSync())!);
    final dir = Directory('$outDir/${s.id}')..createSync(recursive: true);
    File('${dir.path}/00-original.jpg').writeAsBytesSync(img.encodeJpg(img.copyResize(src, width: src.width >= src.height ? 1600 : null, height: src.height > src.width ? 1600 : null), quality: 92));
    final renders = <Map<String, dynamic>>[];
    for (final p in profiles) {
      final sw = Stopwatch()..start();
      final r = renderPhoto(
        src,
        p,
        RenderOptions(scene: SceneLight(ev100: s.ev, measured: true, flashFired: s.flash), flash: s.flash, seed: 7),
      );
      File('${dir.path}/${p.id}.jpg').writeAsBytesSync(encodeResult(p, r.image));
      renders.add({'camera': p.id, 'ms': sw.elapsedMilliseconds, 'size': [r.size.$1, r.size.$2], 'shakePx': (r.shakePx * 10).round() / 10, ...r.exposure.toJson()});
      stdout.writeln('${s.id.padRight(18)} ${p.id.padRight(22)} ${sw.elapsedMilliseconds} ms  ${r.exposure.note}');
    }
    (log['scenes'] as List).add({'id': s.id, 'label': s.label, 'ev100': s.ev, 'flash': s.flash, 'renders': renders});
  }
  File('$outDir/render-log.json').writeAsStringSync(const JsonEncoder.withIndent(' ').convert(log));
}
