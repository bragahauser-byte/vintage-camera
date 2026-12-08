// One call from image bytes to a finished picture: what a host without
// Flutter (the browser preview, a command-line tool) needs from the engine.
// Pure Dart, no dart:io, so it compiles to JavaScript as well.
import 'dart:convert';
import 'dart:typed_data';

import 'package:image/image.dart' as img;

import 'exposure.dart';
import 'film.dart';
import 'pipeline.dart';
import 'profile.dart';
import 'scene_exif.dart';

class EngineOutput {
  EngineOutput(this.jpeg, this.exposure, this.width, this.height, this.scene, {this.shakePx = 0, this.film, this.catalog});

  /// colour negative path: what the lab and the emulsion did
  final FilmTrace? film;

  /// configuration used (body, lens, frame, emulsion), from the profile
  final Map<String, dynamic>? catalog;
  final Uint8List jpeg;
  final ExposureResult exposure;
  final int width, height;

  /// the scene light the render was made for (from the host or the EXIF)
  final SceneLight scene;

  /// hand-shake streak applied, in pixels
  final double shakePx;

  /// what a host shows next to the picture
  String toJson() => jsonEncode({
    'width': width,
    'height': height,
    'sceneEv100': scene.ev100,
    'measured': scene.measured,
    'flashFired': scene.flashFired,
    'shakePx': (shakePx * 10).round() / 10,
    ...exposure.toJson(),
    if (film != null) 'film': film!.toJson(),
    if (catalog != null) 'catalog': catalog,
  });
}

/// Decodes [input] (JPEG, PNG or WebP), renders it as [profileJson]'s camera
/// for a scene of [ev100] and encodes the result. Without [ev100] the scene
/// light is read from the photo's own EXIF; when that is missing too, the
/// photo is treated as well exposed ([SceneLight.measured] is false).
/// The flash fires when [flash] is set or the EXIF says it fired. [maxPixels] caps the work for slow hosts.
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
  final exif = ev100 == null ? sceneLightFromExif(src.exif) : null;
  final fired = flash || (exif?.flashFired ?? false);
  final scene = exif == null
      ? SceneLight(ev100: ev100!, measured: true, flashFired: fired)
      : SceneLight(ev100: exif.ev100, measured: exif.measured, flashFired: fired);
  final r = renderPhoto(
    img.bakeOrientation(src),
    p,
    RenderOptions(scene: scene, flash: fired, seed: seed, maxPixels: maxPixels),
  );
  return EngineOutput(
    encodeResult(p, r.image),
    r.exposure,
    r.image.width,
    r.image.height,
    scene,
    shakePx: r.shakePx,
    film: r.film,
    catalog: p.raw['catalog'] as Map<String, dynamic>?,
  );
}

/// How [profileJson]'s camera would expose a scene of [ev100] (null: unknown,
/// treated as well exposed, as [renderBytes] does without EXIF), without
/// touching any pixels: what a live preview needs to show each camera's
/// exposure the same way the finished picture will.
String exposureJson(String profileJson, {double? ev100, bool flash = false}) {
  final p = CameraProfile.parse(profileJson);
  final scene = ev100 == null
      ? SceneLight(ev100: 12, measured: false, flashFired: flash)
      : SceneLight(ev100: ev100, measured: true, flashFired: flash);
  final e = exposeFor(p, scene, flash: flash);
  return jsonEncode({
    ...e.toJson(),
    'grainBoost': (e.grainBoost * 100).round() / 100,
    'sceneEv100': scene.ev100,
    'measured': scene.measured,
    // streak for a 1000 px long edge; the host scales it to its own size
    'shakePx1000': e.flash ? 0 : (shakeBlurPx(p, e.shutterS, 1000) * 10).round() / 10,
  });
}
