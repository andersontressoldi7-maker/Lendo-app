// Capas ilustradas dos clássicos, desenhadas aqui mesmo: funcionam sem internet e não têm direitos de terceiros.
// Cada cena ocupa um quadro de 100 x 108; o título fica embaixo, em HTML.

// [fundo de cima, fundo de baixo, tinta clara, destaque, sombra]
const PALETTES = {
  vinho: ['#8C3B3B', '#4A1C24', '#F3E3C8', '#E8A04C', '#2A0F15'],
  mar: ['#2F6F8F', '#14324A', '#E9F1EE', '#F2C36B', '#0B1E2E'],
  mata: ['#3E7D55', '#143824', '#EDF0DC', '#E9B44C', '#0A2216'],
  noite: ['#3B3F76', '#171A38', '#E8E6F5', '#F4D58D', '#0D0F24'],
  terra: ['#C0713C', '#6E3420', '#FBEBD2', '#FFD27A', '#3B1B10'],
  rosa: ['#A9486A', '#54213F', '#F9E4EA', '#F5B971', '#2E1023'],
  ouro: ['#D9A441', '#8A5A1C', '#FFF4DA', '#FFFFFF', '#4A2E0C'],
  cinza: ['#5E7380', '#2B3840', '#EEF2F3', '#E7A15A', '#172026'],
};

const star = (x, y, r, f) => <circle cx={x} cy={y} r={r} fill={f} />;

const SCENES = {
  mar: (i, a, s) => <><circle cx="72" cy="30" r="13" fill={a} /><path d="M0 70q12-9 25 0t25 0t25 0t25 0v38H0Z" fill={s} opacity=".55" /><path d="M0 84q12-9 25 0t25 0t25 0t25 0v24H0Z" fill={s} /><path d="M38 66l16-34v34Z" fill={i} /><path d="M56 40l14 26H56Z" fill={i} opacity=".75" /><path d="M32 68h42l-7 8H40Z" fill={s} /></>,
  olhos: (i, a, s) => <><path d="M14 44q19-20 38 0q-19 17-38 0Z" fill={i} /><path d="M48 44q19-20 38 0q-19 17-38 0Z" fill={i} /><circle cx="33" cy="44" r="8" fill={s} /><circle cx="67" cy="44" r="8" fill={s} />{star(36, 41, 2.4, i)}{star(70, 41, 2.4, i)}<path d="M0 82q12-9 25 0t25 0t25 0t25 0v26H0Z" fill={s} /><path d="M0 74q12-9 25 0t25 0t25 0t25 0" stroke={a} stroke-width="2" fill="none" /></>,
  vela: (i, a, s) => <><circle cx="50" cy="32" r="22" fill={a} opacity=".25" /><path d="M50 16q11 14 0 24q-11-10 0-24Z" fill={a} /><rect x="42" y="42" width="16" height="42" rx="3" fill={i} /><path d="M26 86h48l-6 9H32Z" fill={s} />{star(18, 22, 1.6, i)}{star(82, 50, 1.6, i)}{star(76, 18, 1.2, i)}</>,
  estrelas: (i, a, s) => <><circle cx="70" cy="28" r="14" fill={a} /><circle cx="64" cy="24" r="12" fill={s} opacity=".9" />{[[18, 18], [34, 34], [22, 50], [48, 14], [86, 52], [52, 46]].map(([x, y]) => star(x, y, 1.8, i))}<path d="M0 90q25-22 50-4t50-10v32H0Z" fill={s} /></>,
  flor: (i, a, s) => <><path d="M50 56v44" stroke={s} stroke-width="4" /><path d="M50 82q-20-2-24-18q18 0 24 18ZM50 90q18-2 22-16q-17 0-22 16Z" fill={s} />{[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cx="50" cy="26" rx="9" ry="17" fill={i} transform={`rotate(${r} 50 42)`} />)}<circle cx="50" cy="42" r="9" fill={a} /></>,
  casa: (i, a, s) => <><circle cx="80" cy="24" r="11" fill={a} /><path d="M20 52l30-24l30 24v40H20Z" fill={i} /><path d="M14 54l36-30l36 30" stroke={s} stroke-width="6" fill="none" /><rect x="43" y="68" width="14" height="24" fill={s} /><rect x="27" y="58" width="11" height="11" fill={a} /><rect x="62" y="58" width="11" height="11" fill={a} /><path d="M0 92h100v16H0Z" fill={s} /></>,
  dois: (i, a, s) => <><circle cx="50" cy="40" r="28" fill={a} opacity=".3" /><path d="M36 30a11 11 0 1 1-.1 0ZM20 96q0-44 16-44q14 0 14 30v14Z" fill={i} /><path d="M64 30a11 11 0 1 1-.1 0ZM80 96q0-44-16-44q-14 0-14 30v14Z" fill={s} /></>,
  carta: (i, a, s) => <><rect x="16" y="38" width="68" height="46" rx="3" fill={i} /><path d="M16 40l34 26l34-26" stroke={s} stroke-width="2.5" fill="none" /><circle cx="50" cy="66" r="8" fill={a} /><path d="M62 44q6-26 26-32q0 22-20 32Z" fill={s} /><path d="M62 44l-8 14" stroke={s} stroke-width="2" />{star(20, 22, 2, a)}</>,
  livros: (i, a, s) => <><rect x="18" y="72" width="64" height="14" rx="2" fill={i} /><rect x="24" y="57" width="56" height="14" rx="2" fill={a} /><rect x="20" y="42" width="58" height="14" rx="2" fill={s} /><path d="M50 36q-12-12-28-8v-12q16-4 28 8q12-12 28-8v12q-16-4-28 8Z" fill={i} /><path d="M12 88h76v5H12Z" fill={s} /></>,
  cidade: (i, a, s) => <><circle cx="50" cy="40" r="22" fill={a} /><path d="M8 96V58h16v38ZM28 96V36h18v60ZM50 96V52h14v44ZM68 96V44h22v52Z" fill={s} />{[[33, 44], [33, 56], [74, 52], [82, 64], [55, 62], [14, 66]].map(([x, y]) => <rect key={x + '-' + y} x={x} y={y} width="5" height="5" fill={i} />)}<path d="M0 94h100v14H0Z" fill={s} /></>,
  serra: (i, a, s) => <><circle cx="68" cy="30" r="14" fill={a} /><path d="M0 90l30-50l22 34l16-22l32 42v14H0Z" fill={s} opacity=".7" /><path d="M30 40l9 15l-9-5l-8 4Z" fill={i} /><path d="M0 96q30-24 56-6t44-6v24H0Z" fill={s} /></>,
  campo: (i, a, s) => <><circle cx="50" cy="42" r="20" fill={a} /><path d="M0 68q25-16 50 0t50 0v40H0Z" fill={s} opacity=".6" /><path d="M0 84q30-18 60 0t40-4v28H0Z" fill={s} />{[16, 28, 40, 72, 86].map((x) => <path key={x} d={`M${x} 96V70M${x} 76l-5-6M${x} 76l5-6M${x} 84l-5-6M${x} 84l5-6`} stroke={i} stroke-width="1.6" fill="none" />)}</>,
  palmeira: (i, a, s) => <><circle cx="28" cy="34" r="14" fill={a} /><path d="M62 96q6-34 0-60" stroke={s} stroke-width="5" fill="none" /><path d="M62 36q-24-14-36 4q18-6 36-4ZM62 36q-8-26-30-22q18 4 30 22ZM62 36q12-24 32-16q-18 0-32 16ZM62 36q24-6 30 16q-12-14-30-16Z" fill={s} /><path d="M0 92q30-10 60 0t40-2v18H0Z" fill={s} /><path d="M10 84h24" stroke={i} stroke-width="2" /></>,
  igreja: (i, a, s) => <><circle cx="50" cy="42" r="30" fill={a} opacity=".25" /><path d="M38 96V46l12-18l12 18v50Z" fill={i} /><path d="M50 28V12M43 18h14" stroke={i} stroke-width="3" /><path d="M16 96V66l22-12v42ZM84 96V66L62 54v42Z" fill={s} /><path d="M45 96V76q5-9 10 0v20Z" fill={s} /><circle cx="50" cy="56" r="6" fill={a} /></>,
  castelo: (i, a, s) => <><circle cx="78" cy="24" r="10" fill={a} /><path d="M18 92V36h6v6h6v-6h6v6h4v16h20V42h4v-6h6v6h6v-6h6v56Z" fill={i} /><path d="M44 92V74q6-11 12 0v18Z" fill={s} /><rect x="25" y="52" width="6" height="10" fill={s} /><rect x="69" y="52" width="6" height="10" fill={s} /><path d="M0 90q50-10 100 0v18H0Z" fill={s} /></>,
  teatro: (i, a, s) => <><path d="M14 26q22-10 44 0v24q-4 24-22 28q-18-4-22-28Z" fill={i} /><path d="M24 42q5-5 10 0M40 42q5-5 10 0M26 56q10 12 20 0" stroke={s} stroke-width="3" fill="none" /><path d="M48 46q20-9 40 0v22q-4 22-20 26q-16-4-20-26Z" fill={a} /><path d="M56 62q4 5 9 0M72 62q4 5 9 0M59 82q9-10 18 0" stroke={s} stroke-width="3" fill="none" /></>,
  coracao: (i, a, s) => <><path d="M50 84C10 58 14 24 34 24q12 0 16 13q4-13 16-13c20 0 24 34-16 60Z" fill={i} /><path d="M50 37l-8 16l13 8l-8 23" stroke={s} stroke-width="3" fill="none" />{star(18, 18, 2, a)}{star(84, 66, 2, a)}{star(80, 14, 1.5, a)}</>,
  ave: (i, a, s) => <><circle cx="50" cy="48" r="26" fill={a} /><path d="M10 44q20-20 40 4q20-24 40-4q-20-6-40 20q-20-26-40-20Z" fill={s} /><path d="M22 20q6-6 12 1q6-7 12-1M66 82q5-5 10 1q5-6 10-1" stroke={i} stroke-width="2" fill="none" /><path d="M0 94q30-10 60 0t40-2v16H0Z" fill={s} /></>,
};

const BOOK_ART = {
  'dom-casmurro': ['olhos', 'mar'], 'bras-cubas': ['vela', 'cinza'], 'quincas-borba': ['estrelas', 'noite'], helena: ['flor', 'rosa'],
  'mao-e-luva': ['coracao', 'vinho'], 'iaia-garcia': ['carta', 'terra'], 'esau-jaco': ['dois', 'mata'], 'memorial-aires': ['carta', 'cinza'],
  'papeis-avulsos': ['livros', 'vinho'], 'historias-sem-data': ['estrelas', 'mar'], reliquias: ['casa', 'terra'],
  policarpo: ['campo', 'mata'], ateneu: ['livros', 'noite'], inocencia: ['flor', 'mata'], 'historias-brazileiras': ['palmeira', 'terra'],
  'capital-federal': ['cidade', 'ouro'], 'cidade-serras': ['serra', 'mata'], reliquia: ['igreja', 'ouro'], 'primo-basilio': ['carta', 'rosa'],
  'padre-amaro': ['igreja', 'vinho'], 'os-maias': ['casa', 'vinho'], 'casa-ramires': ['castelo', 'mar'], mandarim: ['vela', 'vinho'],
  'contos-eca': ['livros', 'mata'], 'misterio-sintra': ['castelo', 'noite'], fradique: ['carta', 'mar'],
  'amor-perdicao': ['coracao', 'noite'], 'amor-salvacao': ['coracao', 'mata'], 'queda-anjo': ['ave', 'cinza'], 'novelas-minho': ['serra', 'cinza'],
  'carlota-angela': ['flor', 'noite'], morgadinha: ['campo', 'ouro'], fidalgos: ['casa', 'mata'], 'familia-inglesa': ['cidade', 'cinza'],
  viagens: ['serra', 'terra'], 'frei-luis': ['teatro', 'vinho'], eurico: ['igreja', 'noite'], 'lendas-1': ['castelo', 'terra'], 'lendas-2': ['castelo', 'vinho'],
  'confissao-lucio': ['olhos', 'noite'], lusiadas: ['mar', 'mar'], 'sonetos-antero': ['estrelas', 'cinza'], 'livro-magoas': ['flor', 'vinho'],
  'soror-saudade': ['ave', 'rosa'], cesario: ['cidade', 'terra'],
  iracema: ['palmeira', 'mar'], 'guarani-1': ['serra', 'mata'], 'guarani-2': ['palmeira', 'vinho'], ubirajara: ['serra', 'ouro'],
  'pata-gazela': ['coracao', 'rosa'], 'cinco-minutos': ['cidade', 'noite'], cortico: ['casa', 'ouro'], 'escrava-isaura': ['ave', 'terra'],
  'poesias-machado': ['estrelas', 'vinho'], 'brazileira-prazins': ['campo', 'rosa'], 'bem-e-mal': ['dois', 'noite'], 'homem-rico': ['castelo', 'ouro'],
  'olho-vidro': ['olhos', 'terra'], regicida: ['castelo', 'cinza'], 'estrelas-funestas': ['estrelas', 'noite'], 'estrelas-propicias': ['estrelas', 'mata'],
  'agulha-palheiro': ['campo', 'terra'], 'anos-prosa': ['livros', 'ouro'], lagrimas: ['vela', 'noite'], 'filha-arcediago': ['carta', 'vinho'],
  'neta-arcediago': ['flor', 'terra'], mulheres: ['dois', 'rosa'], 'cartas-inglaterra': ['carta', 'mata'], 'prosas-barbaras': ['vela', 'mar'],
  'contos-fialho': ['livros', 'cinza'], 'menina-moca': ['ave', 'mar'], 'harpa-crente': ['igreja', 'mar'],
};

export function Scene({ id }) {
  const [scene, color] = BOOK_ART[id] || ['livros', 'mata'];
  const [top, bottom, ink, accent, shade] = PALETTES[color];
  const grad = `art-${color}`;
  return (
    <svg viewBox="0 0 100 108" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={top} /><stop offset="1" stop-color={bottom} /></linearGradient>
      <rect width="100" height="108" fill={`url(#${grad})`} />
      {SCENES[scene](ink, accent, shade)}
    </svg>
  );
}
