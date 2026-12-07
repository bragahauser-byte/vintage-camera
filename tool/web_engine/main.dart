// Browser build of the engine: `dart compile js -O2 -o engine.js tool/web_engine/main.dart`.
// Loaded in a Web Worker; exposes
//   vcRender(bytes, profileJson, ev, flash, maxPixels) → {jpeg: Uint8Array, info: string}
//     ev NaN: no EV given, read it from the photo's EXIF (or treat as well exposed);
//     a real number, negative included, is a dark scene's EV.
//   vcScene(bytes) → JSON string {ev100, measured, flashFired}
//     the scene light in a JPEG's EXIF, read without decoding the pixels.
//   vcExpose(profileJson, ev, flash) → JSON string of the camera's exposure
//     for that scene (ev NaN: unknown), for the live preview.
import 'dart:convert';
import 'dart:js_interop';
import 'dart:typed_data';

import 'package:vintage_camera/engine/scene_exif.dart';
import 'package:vintage_camera/engine/web_api.dart';

@JS('vcRender')
external set _vcRender(JSFunction f);

@JS('vcScene')
external set _vcScene(JSFunction f);

@JS('vcExpose')
external set _vcExpose(JSFunction f);

extension type _Result._(JSObject _) implements JSObject {
  external factory _Result({JSUint8Array jpeg, JSString info});
}

_Result _render(JSUint8Array bytes, JSString profileJson, JSNumber ev, JSBoolean flash, JSNumber maxPixels) {
  final e = ev.toDartDouble;
  final out = renderBytes(
    Uint8List.fromList(bytes.toDart),
    profileJson.toDart,
    ev100: e.isNaN ? null : e,
    flash: flash.toDart,
    maxPixels: maxPixels.toDartInt,
  );
  return _Result(jpeg: out.jpeg.toJS, info: out.toJson().toJS);
}

JSString _scene(JSUint8Array bytes) {
  final s = sceneLightFromBytes(bytes.toDart);
  return jsonEncode({'ev100': s.ev100, 'measured': s.measured, 'flashFired': s.flashFired}).toJS;
}

JSString _expose(JSString profileJson, JSNumber ev, JSBoolean flash) {
  final e = ev.toDartDouble;
  return exposureJson(profileJson.toDart, ev100: e.isNaN ? null : e, flash: flash.toDart).toJS;
}

void main() {
  _vcRender = _render.toJS;
  _vcScene = _scene.toJS;
  _vcExpose = _expose.toJS;
}
