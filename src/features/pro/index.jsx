// Lendo Pro e o vídeo que tira os anúncios por um dia. A cobrança entra depois do teste na Play Store.
import { useEffect, useState } from 'preact/hooks';
import { Header, Icon, run } from '../../ui/index.jsx';
import { hasAds, noAdsUntil, watchReward, privacyOptions, showPrivacyOptions } from '../../lib/ads.js';

function Pro() {
  const [until, setUntil] = useState(noAdsUntil);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const f = () => setUntil(noAdsUntil()); addEventListener('semanuncios', f); return () => removeEventListener('semanuncios', f); }, []);
  const watch = async () => { setBusy(true); await run(watchReward); setBusy(false); };
  return (
    <>
      <Header title="Lendo Pro" back />
      <div class="page">
        <section class="card fd-form">
          <h2>Leia sem anúncios</h2>
          <p style={{ fontSize: '30px', fontWeight: 700 }}>R$ 4,90 <span class="muted" style={{ fontSize: '15px', fontWeight: 400 }}>por mês</span></p>
          <p>Nenhum anúncio no app. A assinatura será paga pelo Google Play e você cancela quando quiser.</p>
          <button type="button" class="btn big" disabled>Em breve</button>
        </section>
        <section class="card fd-form">
          <h2>24 horas sem anúncios, de graça</h2>
          {until ? <p>Ativo até {new Date(until).toLocaleString('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.</p>
            : <p>Assista a um vídeo até o fim e fique um dia inteiro sem anúncios.</p>}
          {!until && (hasAds
            ? <button type="button" class="btn ghost" disabled={busy} onClick={watch}><Icon name="clock" size={20} />{busy ? 'Carregando…' : 'Assistir ao vídeo'}</button>
            : <p class="muted">Disponível no app para Android.</p>)}
        </section>
        {privacyOptions && <button type="button" class="btn link" onClick={() => run(showPrivacyOptions)}>Opções de privacidade dos anúncios</button>}
      </div>
    </>
  );
}

export const routes = [['/pro', Pro]];
