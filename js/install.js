// CircuitBreaker: the INSTALL button (add the game to the home screen).
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// Android and desktop Chrome/Edge hand us `beforeinstallprompt`, so the button opens the real
// install dialog. Everywhere else (iPhone, iPad, Firefox...) there is no such dialog, so the
// button explains the steps. It is hidden once the game runs as an installed app.
const Install = {
  prompt: null,
  done: false,

  installed() {
    return this.done || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  },
  // Pure, so the tests can try every device. iPadOS says "Macintosh" but has a touch screen.
  steps(ua = '', touch = 0) {
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1)) {
      return 'On iPhone or iPad: tap the Share button, then Add to Home Screen.';
    }
    if (/Android/i.test(ua)) return 'On Android: open the browser menu (⋮), then tap Install app or Add to Home screen.';
    return 'Open the browser menu and choose Install or Add to Home Screen. If there is no such choice, open the game in Chrome or Edge.';
  },
  refresh() {
    const hide = this.installed();
    $('btnInstall').hidden = hide;
    $('installRow').hidden = hide;
  },
  async run() {
    const p = this.prompt;
    if (p) {
      this.prompt = null; // the browser allows each event to be used once
      try {
        await p.prompt();
        const choice = await p.userChoice;
        if (choice && choice.outcome === 'accepted') { this.done = true; this.refresh(); }
        return;
      } catch { /* fall through to the written steps */ }
    }
    $('installSteps').textContent = this.steps(navigator.userAgent, navigator.maxTouchPoints);
    openModal('installModal');
  },
  bind() {
    $('btnInstall').addEventListener('click', () => this.run());
    $('btnSetInstall').addEventListener('click', () => { closeModal('setModal'); this.run(); });
    $('btnInstallClose').addEventListener('click', () => closeModal('installModal'));
    $('btnInstallOk').addEventListener('click', () => closeModal('installModal'));
    this.refresh();
  }
};
// Listened for at load time: the browser can fire these before the page is fully set up.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); Install.prompt = e; });
addEventListener('appinstalled', () => { Install.done = true; Install.prompt = null; Install.refresh(); });
