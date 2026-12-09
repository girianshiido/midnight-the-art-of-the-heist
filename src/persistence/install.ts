interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function watchInstall(button: HTMLButtonElement, showInstructions: () => void): void {
  const standalone = matchMedia('(display-mode: standalone)');
  const apple = navigator as Navigator & { standalone?: boolean };
  const ios = /iPad|iPhone|iPod/.test(apple.userAgent)
    || (apple.platform === 'MacIntel' && apple.maxTouchPoints > 1);
  let prompt: InstallPromptEvent | undefined;
  let installed = false;

  function refresh() {
    button.hidden = installed || standalone.matches || apple.standalone === true || (!prompt && !ios);
    if (!prompt && ios) button.setAttribute('aria-haspopup', 'dialog');
    else button.removeAttribute('aria-haspopup');
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event as InstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    prompt = undefined;
    refresh();
  });
  standalone.addEventListener('change', refresh);
  button.addEventListener('click', () => {
    if (button.hidden) return;
    if (!prompt) {
      showInstructions();
      return;
    }
    const request = prompt.prompt();
    prompt = undefined;
    refresh();
    void request.catch(() => undefined);
  });
  refresh();
}
