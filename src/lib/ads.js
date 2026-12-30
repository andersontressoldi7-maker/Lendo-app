// Anúncios (AdMob). Regras: faixa só no Início e na Estante; tela cheia no máximo a cada 10 min,
// só depois de uma ação concluída; vídeo premiado é opcional e tira os anúncios por 1h, uma vez por dia.
import { Capacitor } from '@capacitor/core';
import { AdMob, BannerAdPosition, BannerAdSize, BannerAdPluginEvents, InterstitialAdPluginEvents, RewardAdPluginEvents, MaxAdContentRating } from '@capacitor-community/admob';

// Só a versão da Play Store (VITE_ADS=real) usa os blocos verdadeiros. O APK de teste usa os do Google.
const IDS = import.meta.env.VITE_ADS === 'real'
  ? { banner: 'ca-app-pub-5753156078335111/1038499780', full: 'ca-app-pub-5753156078335111/1405331298', reward: 'ca-app-pub-5753156078335111/2148255686' }
  : { banner: 'ca-app-pub-3940256099942544/9214589741', full: 'ca-app-pub-3940256099942544/1033173712', reward: 'ca-app-pub-3940256099942544/5224354917' };

export const hasAds = Capacitor.isNativePlatform();
const KEY = 'lendo-noads-until', USED = 'lendo-noads-dia', GAP = 10 * 60e3;
export const rewardUsed = () => { try { return localStorage.getItem(USED) === new Date().toDateString(); } catch { return false; } };
export const noAdsUntil = () => { try { const t = Number(localStorage.getItem(KEY)); return t > Date.now() ? t : 0; } catch { return 0; } };

const npa = true; // sempre não personalizado: sem perfil de quem usa
let started = false, ready = false, banner = 'none', height = 0, queue = Promise.resolve();
let fullReady = false, lastFull = Date.now() - GAP + 2 * 60e3; // nada nos 2 primeiros minutos
export let privacyOptions = false;

const space = (on) => document.documentElement.style.setProperty('--ad', on && height ? height + 12 + 'px' : '0px');
const wanted = () => ready && !noAdsUntil() && ['', '/', '/shelf'].includes(location.hash.slice(1).split('?')[0])
  && !!document.querySelector('nav.bottom') && !document.querySelector('.veil');

// Uma chamada nativa por vez, para mostrar e esconder não se atropelarem.
function sync() {
  queue = queue.then(async () => {
    const on = wanted();
    if (on && banner === 'none') {
      const nav = document.querySelector('nav.bottom');
      const inset = Math.max(0, parseFloat(getComputedStyle(nav).paddingBottom) - 10); // o nativo já soma a área do sistema
      await AdMob.showBanner({ adId: IDS.banner, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: Math.round(nav.offsetHeight - inset + 6), npa });
      banner = 'shown';
    } else if (on && banner === 'hidden') { await AdMob.resumeBanner(); banner = 'shown'; }
    else if (!on && banner === 'shown') { await AdMob.hideBanner(); banner = 'hidden'; }
    space(banner === 'shown');
  }).catch(() => {});
}

const loadFull = () => AdMob.prepareInterstitial({ adId: IDS.full, npa }).then(() => { fullReady = true; }, () => { fullReady = false; });

export async function startAds() {
  if (!hasAds || started) return;
  started = true;
  try {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    privacyOptions = info.privacyOptionsRequirementStatus === 'REQUIRED';
    if (info.canRequestAds === false) return;
  } catch { /* sem resposta de consentimento: segue, só com anúncio não personalizado */ }
  try {
    await AdMob.initialize({ maxAdContentRating: MaxAdContentRating.Teen });
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (s) => { if (s.height > 0) height = s.height; space(banner === 'shown'); });
    await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, loadFull);
    await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      try { localStorage.setItem(KEY, String(Date.now() + 3600e3)); localStorage.setItem(USED, new Date().toDateString()); } catch { /* sem armazenamento */ }
      dispatchEvent(new Event('semanuncios'));
      setTimeout(sync, 3600e3 + 1000); // volta a faixa quando a hora acabar
      sync();
    });
  } catch { started = false; return; }
  ready = true;
  loadFull();
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', sync);
  sync();
}

/** Chamar depois de uma ação concluída (ex.: leitura registrada). */
export async function maybeFullAd() {
  if (!ready || noAdsUntil() || Date.now() - lastFull < GAP) return;
  if (!fullReady) return void loadFull(); // não carregou a tempo: deixa passar, sem aparecer atrasado
  fullReady = false;
  lastFull = Date.now();
  await AdMob.showInterstitial().catch(loadFull);
}

export async function watchReward() {
  if (rewardUsed()) throw new Error('Você já usou o vídeo de hoje. Amanhã libera de novo.');
  if (!ready) throw new Error('Os anúncios ainda não carregaram. Confira a internet e tente de novo.');
  try {
    await AdMob.prepareRewardVideoAd({ adId: IDS.reward, npa });
  } catch { throw new Error('Nenhum vídeo disponível agora. Tente mais tarde.'); }
  AdMob.showRewardVideoAd().catch(() => {});
}

export const showPrivacyOptions = () => AdMob.showPrivacyOptionsForm();
