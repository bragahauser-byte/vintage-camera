// One call from image bytes to a finished picture: what a host without
// Flutter (the browser preview, a command-line tool) needs from the engine.
// Pure Dart, no dart:io, so it compiles to JavaScript as well.
import 'dart:convert';
import 'dart:typed_data';

import 'package:image/image.dart' as img;

import 'exposure.dart';
import 'pipeline.dart';
import 'profile.dart';

class EngineOutput {
  EngineOutput(this.jpeg, this.exposure, this.width, this.height);
  final Uint8List jpeg;
  final ExposureResult exposure;
  final int width, height;

  /// what a host shows next to the picture
  String toJson() => jsonEncode({'width': width, 'height': height, ...exposure.toJson()});
}

/// Decodes [input] (JPEG, PNG or WebP), renders it as [profileJson]'s camera
/// for a scene of [ev100] (null: no measurement, treated as well exposed) and
/// encodes the result. [maxPixels] caps the work for slow hosts.
EngineOutput renderBytes(
  Uint8List input,
  String profileJson, {
  double? ev100,
  bool flash = false,
  int seed = 7,
  int maxPixels = 5000000,
}) {
  final src = img.decodeImage(input);
  if (src == null) throw const FormatException('imagem não reconhecida');
  final p = CameraProfile.parse(profileJson);
  final scene = SceneLight(ev100: ev100 ?? 12, measured: ev100 != null, flashFired: flash);
  final r = renderPhoto(img.bakeOrientation(src), p, RenderOptions(scene: scene, flash: flash, seed: seed, maxPixels: maxPixels));
  return EngineOutput(encodeResult(p, r.image), r.exposure, r.image.width, r.image.height);
}
