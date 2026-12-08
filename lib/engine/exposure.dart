// How the historical camera would have exposed the scene the phone saw.
//
// The phone meters the scene correctly (that is what its auto exposure does),
// so its own settings give the scene's brightness: EV100 = log2(N²/t) −
// log2(ISO/100), read from the capture's EXIF. Each camera then answers that
// scene its own way:
//  · fixed cameras (Brownie, Instamatic, FunSaver) have one shutter and one
//    aperture: they are right for one EV and wrong for every other, by
//    (scene EV − camera EV) stops;
//  · automatic film cameras follow the scene inside their shutter × aperture
//    range and run out of it at the ends;
//  · the SX-70 meters for ISO 100 while its film is ISO 160 (Polaroid's own
//    note), so it lands log2(160/100) ≈ +0.68 stop over, minus the 1/3 stop
//    the lighten/darken wheel is set to by default;
//  · digital compacts raise ISO before they run out of light, and that ISO
//    sets how much sensor noise the picture gets.
// Negative film forgives overexposure much more than underexposure (the
// latitude in each profile); the visible change is what the print would show.

import 'dart:math' as math;

import 'profile.dart';

class SceneLight {
  const SceneLight({required this.ev100, required this.measured, this.flashFired = false});

  /// EV at ISO 100 of the scene the phone captured.
  final double ev100;

  /// false when there was no usable EXIF (imported photo without metadata):
  /// the app then assumes the photo was correctly exposed and says so.
  final bool measured;
  final bool flashFired;

  /// From the capture's EXIF: exposure time (s), f-number and ISO.
  static SceneLight fromExif({double? exposureS, double? fNumber, double? iso, bool flashFired = false}) {
    if (exposureS == null || fNumber == null || iso == null || exposureS <= 0 || fNumber <= 0 || iso <= 0) {
      return SceneLight(ev100: 12, measured: false, flashFired: flashFired);
    }
    return SceneLight(ev100: evFrom(fNumber, exposureS, iso), measured: true, flashFired: flashFired);
  }
}

double evFrom(double fNumber, double timeS, double iso) => log2(fNumber * fNumber / timeS) - log2(iso / 100);

class ExposureResult {
  const ExposureResult({
    required this.errorStops,
    required this.visibleStops,
    required this.grainBoost,
    required this.iso,
    required this.shutterS,
    required this.fNumber,
    required this.flash,
    required this.note,
  });

  /// how far the camera's exposure is from right (+ over, − under)
  final double errorStops;

  /// how much brighter/darker the result looks (after film latitude)
  final double visibleStops;

  /// extra grain/noise from underexposure (0 = none)
  final double grainBoost;

  /// simulated settings, stored with the photo
  final double iso;
  final double shutterS;
  final double fNumber;
  final bool flash;
  final String note;

  Map<String, dynamic> toJson() => {
        'errorStops': _r(errorStops),
        'visibleStops': _r(visibleStops),
        'iso': iso.round(),
        'shutterS': _r(shutterS, 6),
        'fNumber': _r(fNumber),
        'flash': flash,
        'note': note,
      };
}

double _r(double v, [int digits = 2]) {
  final p = math.pow(10, digits);
  return (v * p).round() / p;
}

ExposureResult exposeFor(CameraProfile p, SceneLight scene, {bool flash = false}) {
  final e = p.exposure;
  final n = (p.optics['fNumber'] as num?)?.toDouble() ?? 8;

  // the phone's flash really fired: the capture already holds the flash light,
  // within its own reach; the camera's exposure with flash is taken as right
  if (flash && p.flash.canFire) {
    final t = e.shutterFlashS ?? e.shutterS ?? (1 / 60);
    final iso = e.filmIso ?? (e.isoRange?.first ?? 100);
    return ExposureResult(
      errorStops: 0,
      visibleStops: 0,
      grainBoost: 0,
      iso: iso,
      shutterS: t,
      fNumber: n,
      flash: true,
      note: 'flash do aparelho disparado; exposição de flash considerada correta dentro do alcance',
    );
  }

  if (p.isDigital) return _digital(p, scene, n);

  final filmIso = e.filmIso ?? 100;
  double error;
  double shutter;
  double aperture;
  String note;

  if (e.mode == ExposureMode.fixed) {
    shutter = e.shutterS!;
    aperture = n;
    final camEv = evFrom(aperture, shutter, filmIso);
    error = scene.ev100 - camEv;
    note = 'exposição fixa: câmera certa para EV ${camEv.toStringAsFixed(1)}';
  } else {
    final sr = e.shutterRange ?? [1 / 500, 1];
    final ar = e.apertureRange ?? [n, n];
    final meterIso = e.calibratedIso ?? filmIso;
    // the brightest and darkest scenes the camera can still meter correctly
    final evMax = evFrom(ar.last, sr.first, meterIso);
    final evMin = evFrom(ar.first, sr.last, meterIso);
    final target = scene.ev100.clamp(evMin, evMax);
    error = scene.ev100 - target;
    if (e.programStart != null && e.programEnd != null) {
      (shutter, aperture) = _program(e, target + log2(meterIso / 100), sr, ar);
    } else {
      // settings it would pick: open aperture first in low light, faster shutter in bright light
      aperture = ar.first;
      shutter = math.pow(2, -(target + log2(meterIso / 100) - log2(aperture * aperture))).toDouble();
      if (shutter < sr.first) {
        shutter = sr.first;
        aperture = math.sqrt(shutter * math.pow(2, target + log2(meterIso / 100))).clamp(ar.first, ar.last).toDouble();
      }
    shutter = shutter.clamp(sr.first, sr.last).toDouble();
    }
    // metering for one ISO with film of another (SX-70: 100 vs 160)
    if (e.calibratedIso != null) error += log2(filmIso / e.calibratedIso!);
    error += e.wheelDefaultStops;
    final atLimit = (scene.ev100 - target).abs() >= 0.05;
    note = atLimit ? 'exposição automática no limite da faixa' : 'exposição automática dentro da faixa';
    if (e.calibratedIso != null || e.wheelDefaultStops != 0) note += ' (fotômetro e roda: ${error >= 0 ? '+' : ''}${error.toStringAsFixed(1)} EV)';
  }
  if (!scene.measured) {
    error = 0;
    note = 'foto sem EXIF de exposição: considerada bem exposta';
  }

  final lat = _latitude(p, error);
  return ExposureResult(
    errorStops: error,
    visibleStops: lat.$1,
    grainBoost: lat.$2,
    iso: filmIso,
    shutterS: shutter,
    fNumber: aperture,
    flash: false,
    note: note,
  );
}

/// A program line from (N₀, t₀) to (N₁, t₁): the exposure value [ev] (at the
/// film's ISO) is split between aperture and time in the same proportion as
/// the line; below its start the time gets longer at full aperture, above its
/// end the camera has no more to give (the caller clamps the EV first).
(double, double) _program(ExposureParams e, double ev, List<double> sr, List<double> ar) {
  final n0 = e.programStart![0], t0 = e.programStart![1];
  final n1 = e.programEnd![0], t1 = e.programEnd![1];
  final ev0 = log2(n0 * n0 / t0), ev1 = log2(n1 * n1 / t1);
  if (ev <= ev0) {
    final t = (n0 * n0 / math.pow(2, ev)).clamp(sr.first, sr.last).toDouble();
    return (t, n0);
  }
  final k = ((ev - ev0) / (ev1 - ev0)).clamp(0.0, 1.0);
  final n = math.pow(2, log2(n0) + k * (log2(n1) - log2(n0))).toDouble().clamp(ar.first, ar.last).toDouble();
  final t = (n * n / math.pow(2, ev)).clamp(sr.first, sr.last).toDouble();
  return (t, n);
}

/// (visible stops, grain boost) for an exposure error on this film
(double, double) _latitude(CameraProfile p, double error) {
  final over = p.exposure.latitudeOver;
  final under = p.exposure.latitudeUnder;
  // instant film (no latitude in the profile) shows the error as it is
  if (over == null || under == null) return (error, math.max(0, -error) * 0.5);
  if (error >= 0) {
    // negative film: inside its latitude the print hides most of it; past it,
    // highlights go
    final inside = math.min(error, over);
    final past = math.max(0, error - over);
    return (inside * 0.25 + past * 0.85, 0);
  }
  final inside = math.min(-error, under);
  final past = math.max(0, -error - under);
  return (-(inside * 0.45 + past * 0.9), inside * 0.6 + past * 1.2);
}

ExposureResult _digital(CameraProfile p, SceneLight scene, double fNumber) {
  var n = fNumber;
  final e = p.exposure;
  final isoRange = e.isoRange ?? [100, 1600];
  final sr = e.shutterRange ?? [1 / 2000, 1];
  // programme: hand-holdable 1/30 s at full aperture before ISO goes up
  const handheld = 1 / 30;
  var iso = isoRange.first;
  // in bright light the program closes the iris (or drops in the ND filter)
  // once the fastest shutter is reached
  final ar = e.apertureRange ?? [n, n];
  double tAt(double f) => math.pow(2, -(scene.ev100 + log2(iso / 100) - log2(f * f))).toDouble();
  n = ar.first;
  if (tAt(n) < sr.first) {
    n = math.sqrt(sr.first * math.pow(2, scene.ev100 + log2(iso / 100))).clamp(ar.first, ar.last).toDouble();
  }
  var shutter = tAt(n);
  if (shutter > handheld) {
    shutter = handheld;
    iso = (100 * math.pow(2, log2(n * n / shutter) - scene.ev100)).toDouble().clamp(isoRange.first, isoRange.last);
  }
  shutter = shutter.clamp(sr.first, handheld);
  final got = evFrom(n, shutter, iso);
  var error = scene.measured ? scene.ev100 - got : 0.0;
  // auto ISO ran out: underexposed, and the camera pushes the file brighter in
  // processing only a little
  error = error.clamp(-4, 4).toDouble();
  return ExposureResult(
    errorStops: error,
    visibleStops: error,
    grainBoost: 0,
    iso: scene.measured ? iso : isoRange.first,
    shutterS: shutter,
    fNumber: n,
    flash: false,
    note: scene.measured ? 'programa automático: ISO ${iso.round()}' : 'foto sem EXIF: ISO base',
  );
}
