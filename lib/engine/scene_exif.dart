// Reads the scene's light from a photo's EXIF: exposure time, f-number, ISO
// and whether the flash fired. This is what lets the engine answer "how would
// this camera have exposed the scene?" for a photo that was imported rather
// than captured in the app. Only the JPEG's APP1 block is parsed, without
// decoding the pixels, so it is cheap to run on the full-size original.

import 'dart:typed_data';

import 'package:image/image.dart' as img;

import 'exposure.dart';

const _exposureTime = 0x829a;
const _fNumber = 0x829d;
const _iso = 0x8827; // ISOSpeedRatings / PhotographicSensitivity
const _flash = 0x9209;

/// The scene light recorded in [exif]. Missing or unusable values give an
/// unmeasured scene (see [SceneLight.measured]); the app then says so.
SceneLight sceneLightFromExif(img.ExifData? exif) {
  if (exif == null || exif.isEmpty) return SceneLight.fromExif();
  double? read(int tag) {
    // some cameras write these tags in IFD0 instead of the EXIF sub-IFD
    final v = exif.exifIfd[tag] ?? exif.imageIfd[tag];
    if (v == null) return null;
    final d = v.toDouble();
    if (d.isFinite && d > 0) return d;
    final i = v.toInt();
    return i > 0 ? i.toDouble() : null;
  }

  final flash = exif.exifIfd[_flash] ?? exif.imageIfd[_flash];
  return SceneLight.fromExif(
    exposureS: read(_exposureTime),
    fNumber: read(_fNumber),
    iso: read(_iso),
    // bit 0 of the Flash tag: the flash fired
    flashFired: flash != null && (flash.toInt() & 1) == 1,
  );
}

/// Scene light of a JPEG file, read from its EXIF only. Other formats, or a
/// JPEG without EXIF, give an unmeasured scene.
SceneLight sceneLightFromBytes(Uint8List bytes) {
  try {
    return sceneLightFromExif(img.decodeJpgExif(bytes));
  } on Object {
    return SceneLight.fromExif();
  }
}
