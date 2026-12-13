import 'dart:async';
import 'package:geolocator/geolocator.dart';
import 'contracts.dart';
import 'services.dart';

/// Foreground only, opt-in and bounded. No background location permission,
/// external map upload, automatic restart or silent tracking after a failure.
class TripLocation {
  final FaradApi api;
  StreamSubscription<Position>? _watch;
  DateTime? _lastSent;
  bool _sending = false;
  int _generation = 0;
  TripLocation(this.api);
  bool get active => _watch != null;
  Future<void> start(String tripId, void Function(String) notice) async {
    await stop(); final generation = _generation;
    if (!await Geolocator.isLocationServiceEnabled()) throw const FaradFailure('Location is off on this device. You can still update trip status.');
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
    if (![LocationPermission.whileInUse, LocationPermission.always].contains(permission)) throw const FaradFailure('Location permission was not given. You can still use Farad without it.');
    if (generation != _generation) return;
    _watch = Geolocator.getPositionStream(locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium, distanceFilter: 40)).listen((point) async {
      if (generation != _generation || _sending || (_lastSent != null && DateTime.now().difference(_lastSent!).inSeconds < 15)) return;
      if (!point.latitude.isFinite || !point.longitude.isFinite || point.accuracy < 0 || point.accuracy > 10000) return;
      _sending = true; _lastSent = DateTime.now();
      try { await api.request('${bookingPath(tripId)}/tracking', {'lat': point.latitude, 'lon': point.longitude, 'accuracy': point.accuracy}); if (generation == _generation) notice('Your location is shared only with this trip’s participants while Farad is open.'); }
      catch (_) { if (generation == _generation) { await stop(); notice('Location sharing stopped because the update could not be saved.'); } }
      finally { if (generation == _generation) _sending = false; }
    }, onError: (_) { stop(); notice('Location sharing stopped. You can still update trip status.'); });
  }
  Future<void> stop() async { _generation++; await _watch?.cancel(); _watch = null; _lastSent = null; _sending = false; }
}
