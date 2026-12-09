export async function watchUpdate(ready: (install: () => void) => void): Promise<void> {
  const workers = navigator.serviceWorker;
  const registration = await workers.register('./sw.js');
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

  const check = () => { void registration.update().catch(() => undefined); };
  if (workers.controller) check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
