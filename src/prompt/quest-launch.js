// Meta's WebXR PWA launch activation is only available inside an installed PWA.
// Ordinary browsers and ordinary page loads retain their explicit Enter VR control.
export function isQuestPwaLaunch(location, host, navigator) {
  // Restrict launch activation to callable platform APIs. A shim or partially
  // initialized browser can expose null/boolean values or throw from getters.
  // Those cases stay in the standard view rather than starting a broken session.
  try {
    return new URLSearchParams(location?.search || '').get('xr') === '1' &&
      typeof host?.getDigitalGoodsService === 'function' &&
      typeof navigator?.xr?.isSessionSupported === 'function' &&
      typeof navigator?.xr?.requestSession === 'function';
  } catch {
    return false;
  }
}

export async function withDeadline(value, milliseconds, message, onLateValue) {
  let timer, expired = false;
  const pending = Promise.resolve(value);
  // A late XR session must be ended after the caller has already restored the UI.
  pending.then(result => {
    if (expired && onLateValue) Promise.resolve().then(() => onLateValue(result)).catch(() => {});
  }, () => {});
  try {
    return await Promise.race([pending, new Promise((_, reject) => {
      timer = setTimeout(() => { expired = true; reject(new Error(message)); }, milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}

export function createQuestLauncher({ location, host, navigator, start, report, timeout = 4000 }) {
  let attempted = false;
  return function launch() {
    if (attempted || !isQuestPwaLaunch(location, host, navigator)) return null;
    attempted = true; // Auth rerenders or hash changes must never open duplicate sessions.
    report('Opening the headset view…');
    return (async () => {
      try {
        const supported = await withDeadline(
          navigator.xr.isSessionSupported('immersive-vr'), timeout,
          'The headset check did not finish.');
        if (!supported) throw new Error('An immersive VR session is unavailable.');
        await start();
        report('');
        return true;
      } catch {
        report('Headset view could not start. Choose Enter VR to try again, or use the standard view.');
        return false;
      }
    })();
  };
}
