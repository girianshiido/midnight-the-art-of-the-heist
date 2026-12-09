export async function watchUpdate(ready: (install: () => void) => void): Promise<() => Promise<void>> {
  const workers = navigator.serviceWorker;
  const registration = await workers.register('./sw.js', { updateViaCache: 'none' });
  let applying = false;
  let controller = workers.controller;

  workers.addEventListener('controllerchange', () => {
    if (applying) window.location.reload();
    else if (controller && workers.controller !== controller) ready(() => window.location.reload());
    controller = workers.controller;
  });

  function offer(worker: ServiceWorker | null) {
    if (!worker || !workers.controller) return;
    ready(() => {
      if (worker.state === 'activated') {
        window.location.reload();
        return;
      }
      applying = true;
      worker.postMessage({ type: 'APPLY_UPDATE' });
    });
  }

  function observeInstallation() {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') offer(worker);
    });
  }

  registration.addEventListener('updatefound', observeInstallation);
  observeInstallation();
  offer(registration.waiting);

  async function check() {
    if (registration.waiting) {
      offer(registration.waiting);
      return;
    }
    await registration.update();
    const worker = registration.installing;
    if (worker?.state === 'installing') {
      const state = await new Promise<ServiceWorkerState>(resolve => {
        function settle() {
          if (!worker || worker.state === 'installing') return;
          worker.removeEventListener('statechange', settle);
          resolve(worker.state);
        }
        worker.addEventListener('statechange', settle);
        settle();
      });
      if (state === 'redundant' && !registration.waiting) throw new Error('Update could not be cached');
    }
    offer(registration.waiting);
  }
  const checkQuietly = () => { void check().catch(() => undefined); };
  if (workers.controller) checkQuietly();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkQuietly();
  });
  return check;
}
