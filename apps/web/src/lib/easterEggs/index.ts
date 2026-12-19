import { logPitWallHint } from './consoleHint';
import { initKonami } from './konami';
import { initLegendAvatars } from './legendAvatar';
import { initLogoPitStop } from './pitStop';
import { maybeShowRain } from './rain';
import { maybeDeploySafetyCar } from './safetyCar';
import { initTapReveals } from './tapReveals';
import { initVscSecret } from './vsc';

export function initGlobalEasterEggs(): void {
  if (window.easterEggsBound) return;
  window.easterEggsBound = true;
  initKonami();
  initLogoPitStop();
  initLegendAvatars();
  initTapReveals();
  initVscSecret();
  logPitWallHint();
  const rollRareEvents = () => {
    maybeShowRain();
    maybeDeploySafetyCar();
  };
  document.addEventListener('astro:page-load', rollRareEvents);
}

declare global {
  interface Window {
    easterEggsBound?: boolean;
  }
}
