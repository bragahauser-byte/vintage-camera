// Browser build of the engine: `dart compile js -O2 -o engine.js tool/web_engine/main.dart`.
// Loaded in a Web Worker; exposes vcRender(bytes, profileJson, ev, flash, maxPixels)
// returning {jpeg: Uint8Array, info: string}. ev < 0 means "not measured".
import 'dart:js_interop';
import 'dart:typed_data';

import 'package:vintage_camera/engine/web_api.dart';

@JS('vcRender')
external set _vcRender(JSFunction f);

extension type _Result._(JSObject _) implements JSObject {
  external factory _Result({JSUint8Array jpeg, JSString info});
}

_Result _render(JSUint8Array bytes, JSString profileJson, JSNumber ev, JSBoolean flash, JSNumber maxPixels) {
  final e = ev.toDartDouble;
  final out = renderBytes(
    Uint8List.fromList(bytes.toDart),
    profileJson.toDart,
    ev100: e < 0 ? null : e,
    flash: flash.toDart,
    maxPixels: maxPixels.toDartInt,
  );
  return _Result(jpeg: out.jpeg.toJS, info: out.toJson().toJS);
}

void main() {
  _vcRender = _render.toJS;
}
