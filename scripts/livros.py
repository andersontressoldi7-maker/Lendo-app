# Gera public/livros/*.json e src/features/reader/books.js a partir de textos em domínio público (GITenberg).
# Uso: python3 -I scripts/livros.py <pasta com os repositórios clonados>
import json, re, sys, glob

M, E, C, D = 'Machado de Assis', 'Eça de Queirós', 'Camilo Castelo Branco', 'Júlio Dinis'
ROM, CON, POE, TEA = 'Romance', 'Contos e narrativas', 'Poesia', 'Teatro'
# (id, número no Gutenberg, título, autor, ano, tipo, chamada)
BOOKS = [
 ('dom-casmurro',55752,'Dom Casmurro',M,1899,ROM,'Ciúme, memória e a pergunta que ninguém responde.'),
 ('bras-cubas',54829,'Memórias Póstumas de Brás Cubas',M,1881,ROM,'Um defunto conta a própria vida, com muita ironia.'),
 ('quincas-borba',55682,'Quincas Borba',M,1891,ROM,'Uma herança, um cachorro e um professor que perde o chão.'),
 ('helena',67162,'Helena',M,1876,ROM,'Uma filha desconhecida chega com um testamento.'),
 ('mao-e-luva',53101,'A Mão e a Luva',M,1874,ROM,'Três pretendentes e uma moça que sabe o que quer.'),
 ('iaia-garcia',67780,'Iaiá Garcia',M,1878,ROM,'Amor e orgulho nos tempos da Guerra do Paraguai.'),
 ('esau-jaco',56737,'Esaú e Jacó',M,1904,ROM,'Gêmeos que brigam desde o ventre.'),
 ('memorial-aires',55797,'Memorial de Aires',M,1908,ROM,'O diário sereno de um diplomata aposentado.'),
 ('papeis-avulsos',57001,'Papéis Avulsos',M,1882,CON,'Contos, entre eles “O Alienista”.'),
 ('historias-sem-data',33056,'Histórias sem Data',M,1884,CON,'Contos curtos e afiados.'),
 ('reliquias',67935,'Relíquias de Casa Velha',M,1906,CON,'Contos da maturidade de Machado.'),
 ('policarpo',67535,'Triste Fim de Policarpo Quaresma','Lima Barreto',1915,ROM,'Um patriota sonhador contra a realidade.'),
 ('ateneu',68541,'O Ateneu','Raul Pompéia',1888,ROM,'A dura vida num colégio interno.'),
 ('inocencia',68635,'Inocência','Visconde de Taunay',1872,ROM,'Um amor proibido no sertão.'),
 ('historias-brazileiras',62525,'Histórias Brasileiras','Visconde de Taunay',1874,CON,'Narrativas do interior do Brasil.'),
 ('capital-federal',70121,'A Capital Federal','Coelho Netto',1893,ROM,'Um sertanejo descobre o Rio de Janeiro.'),
 ('cidade-serras',18220,'A Cidade e as Serras',E,1901,ROM,'Do tédio de Paris à vida simples no campo.'),
 ('reliquia',17515,'A Relíquia',E,1887,ROM,'Um herdeiro finge devoção e viaja à Terra Santa.'),
 ('primo-basilio',42942,'O Primo Basílio',E,1878,ROM,'Um segredo, uma carta e uma criada vingativa.'),
 ('padre-amaro',31971,'O Crime do Padre Amaro',E,1875,ROM,'Hipocrisia e paixão numa cidade pequena.'),
 ('os-maias',40409,'Os Maias',E,1888,ROM,'A queda de uma família lisboeta.'),
 ('casa-ramires',23145,'A Ilustre Casa de Ramires',E,1900,ROM,'Um fidalgo tenta escrever a glória dos avós.'),
 ('mandarim',16384,'O Mandarim',E,1880,ROM,'Você tocaria a campainha para ficar rico?'),
 ('contos-eca',31347,'Contos',E,1902,CON,'Os melhores contos de Eça.'),
 ('misterio-sintra',20574,'O Mistério da Estrada de Sintra',E+' e Ramalho Ortigão',1870,ROM,'Um sequestro, um corpo e cartas ao jornal.'),
 ('fradique',27637,'A Correspondência de Fradique Mendes',E,1900,CON,'Cartas de um personagem brilhante.'),
 ('amor-perdicao',16425,'Amor de Perdição',C,1862,ROM,'O Romeu e Julieta português.'),
 ('amor-salvacao',26988,'Amor de Salvação',C,1864,ROM,'Depois da perdição, a chance de recomeço.'),
 ('queda-anjo',17927,'A Queda dum Anjo',C,1866,ROM,'Um deputado puritano se rende à capital.'),
 ('novelas-minho',21406,'Novelas do Minho',C,1875,CON,'Histórias do norte de Portugal.'),
 ('carlota-angela',26025,'Carlota Ângela',C,1858,ROM,'Um amor contrariado em tempos de guerra.'),
 ('morgadinha',29120,'A Morgadinha dos Canaviais',D,1868,ROM,'Um rapaz da cidade descobre a aldeia.'),
 ('fidalgos',16428,'Os Fidalgos da Casa Mourisca',D,1871,ROM,'Duas famílias, orgulho e reconciliação.'),
 ('familia-inglesa',16443,'Uma Família Inglesa',D,1868,ROM,'Cenas da vida no Porto.'),
 ('viagens',24401,'Viagens na Minha Terra','Almeida Garrett',1846,ROM,'Uma viagem, muitas digressões e uma história de amor.'),
 ('frei-luis',17591,'Frei Luís de Sousa','Almeida Garrett',1844,TEA,'O passado que volta para destruir uma família.'),
 ('eurico',45966,'Eurico, o Presbítero','Alexandre Herculano',1844,ROM,'Um guerreiro que virou padre por amor.'),
 ('lendas-1',9654,'Lendas e Narrativas, volume 1','Alexandre Herculano',1851,CON,'Histórias da Idade Média.'),
 ('lendas-2',17005,'Lendas e Narrativas, volume 2','Alexandre Herculano',1851,CON,'Mais lendas da Idade Média.'),
 ('confissao-lucio',68807,'A Confissão de Lúcio','Mário de Sá-Carneiro',1914,ROM,'Um crime que talvez nunca tenha acontecido.'),
 ('lusiadas',3333,'Os Lusíadas','Luís de Camões',1572,POE,'A grande epopeia da língua portuguesa.'),
 ('sonetos-antero',20142,'Sonetos Completos','Antero de Quental',1886,POE,'Poesia e inquietação.'),
 ('livro-magoas',17610,'Livro de Mágoas','Florbela Espanca',1919,POE,'Sonetos intensos e confessionais.'),
 ('soror-saudade',68691,'Livro de Sóror Saudade','Florbela Espanca',1923,POE,'Amor e saudade em verso.'),
 ('cesario',8698,'O Livro de Cesário Verde','Cesário Verde',1887,POE,'A cidade e o campo em poemas.'),
 ('iracema',67740,'Iracema','José de Alencar',1865,ROM,'A lenda do Ceará: uma índia e um guerreiro branco.'),
 ('guarani-1',67724,'O Guarani, volume 1','José de Alencar',1857,ROM,'Peri, Ceci e a mata do século XVII.'),
 ('guarani-2',67725,'O Guarani, volume 2','José de Alencar',1857,ROM,'O desfecho da história de Peri e Ceci.'),
 ('ubirajara',38496,'Ubirajara','José de Alencar',1874,ROM,'Um guerreiro antes da chegada dos europeus.'),
 ('pata-gazela',67831,'A Pata da Gazela','José de Alencar',1870,ROM,'Um sapatinho perdido e dois pretendentes.'),
 ('cinco-minutos',44540,'Cinco Minutos','José de Alencar',1856,ROM,'Um atraso que muda uma vida.'),
 ('cortico',69187,'O Cortiço','Aluísio Azevedo',1890,ROM,'Muitas vidas apertadas num mesmo quintal.'),
 ('escrava-isaura',74475,'A Escrava Isaura','Bernardo Guimarães',1875,ROM,'A luta de uma jovem pela liberdade.'),
 ('poesias-machado',61653,'Poesias Completas',M,1901,POE,'O Machado poeta.'),
 ('brazileira-prazins',68905,'A Brasileira de Prazins',C,1882,ROM,'Um casamento arranjado no Minho.'),
 ('bem-e-mal',62624,'O Bem e o Mal',C,1863,ROM,'Duas naturezas postas à prova.'),
 ('homem-rico',63461,'O Romance de um Homem Rico',C,1861,ROM,'O dinheiro não compra o que ele mais quer.'),
 ('olho-vidro',26110,'O Olho de Vidro',C,1866,ROM,'Aventura histórica cheia de reviravoltas.'),
 ('regicida',26017,'O Regicida',C,1874,ROM,'Conspiração contra um rei.'),
 ('estrelas-funestas',31694,'Estrelas Funestas',C,1862,ROM,'Destinos marcados desde cedo.'),
 ('estrelas-propicias',33788,'Estrelas Propícias',C,1863,ROM,'Quando a sorte resolve ajudar.'),
 ('agulha-palheiro',27541,'Agulha em Palheiro',C,1863,ROM,'A procura de um amor raro.'),
 ('anos-prosa',26103,'Anos de Prosa',C,1863,ROM,'Entre a poesia e a vida prática.'),
 ('lagrimas',22977,'Lágrimas Abençoadas',C,1857,ROM,'Fé e sofrimento numa história de família.'),
 ('filha-arcediago',27364,'A Filha do Arcediago',C,1854,ROM,'Segredos de família no Porto.'),
 ('neta-arcediago',29740,'A Neta do Arcediago',C,1856,ROM,'A geração seguinte e seus amores.'),
 ('mulheres',29435,'O que Fazem Mulheres',C,1858,ROM,'Um romance com muita ironia.'),
 ('cartas-inglaterra',25641,'Cartas de Inglaterra',E,1905,CON,'Crônicas de Eça sobre os ingleses.'),
 ('prosas-barbaras',68986,'Prosas Bárbaras',E,1903,CON,'Os primeiros textos de Eça.'),
 ('contos-fialho',70819,'Contos','Fialho de Almeida',1881,CON,'Contos intensos do fim do século.'),
 ('menina-moca',27725,'Menina e Moça','Bernardim Ribeiro',1554,ROM,'Um clássico da saudade.'),
 ('harpa-crente',22742,'A Harpa do Crente','Alexandre Herculano',1838,POE,'Poemas de fé e pátria.'),
]

def roman(s):
    v = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
    return sum(-v[c] if i + 1 < len(s) and v[c] < v[s[i + 1]] else v[c] for i, c in enumerate(s))

def words(paras): return sum(len(p.split()) for p in paras)

def clean(block):
    block = re.sub(r'\[(?:\d{1,3}|[A-Z]|signature|Illustration[^\]]*|Figura[^\]]*)\]', '', block)
    block = re.sub(r'\^\{?([ao])\}?', lambda m: 'ª' if m[1] == 'a' else 'º', block)
    lines = [l.strip() for l in block.split('\n') if l.strip()]
    if not lines or all(re.fullmatch(r'[\W_]+', l) for l in lines): return ''
    # Verso mantém as quebras de linha; prosa vira um parágrafo só.
    verse = len(lines) > 1 and max(map(len, lines)) < 58 and sum(map(len, lines)) / len(lines) < 50
    return ('\n' if verse else ' ').join(lines)

def read(folder):
    path = sorted(glob.glob(f'{folder}/*.txt'))[0]
    raw = open(path, 'rb').read()
    try: text = raw.decode('utf-8-sig')
    except UnicodeDecodeError: text = raw.decode('latin-1')
    text = text.replace('\r\n', '\n')
    start = re.search(r'\*\*\* ?START[^\n]*\n(?:[^\n]*\*\*\*\n)?', text)
    end = re.search(r'\*\*\* ?END|End of (the )?Project Gutenberg', text)
    body = text[start.end() if start else 0:end.start() if end else len(text)]
    # Índices, erratas e notas do transcritor no fim do volume ficam de fora.
    tail = re.compile(r'^\s*_?(ÍNDICE|INDICE|INDEX|ERRATA|Lista de erros[^\n]*|NOTAS? D[EO] TRANSCRI[^\n]*|Notas? de transcri[^\n]*)_?\.?\s*$', re.M)
    for m in tail.finditer(body):
        if m.start() > len(body) * .85: body = body[:m.start()]; break
    credits = re.compile(r'Produced by|Project Gutenberg|Distributed Proofread|pgdp\.net|Nota d[eo] (editor|transcri)|Notas? de transcri|Rita Farinha', re.I)
    return [b.strip('\n') for b in re.split(r'\n\s*\n', body) if b.strip() and not credits.search(b)]

HEAD = re.compile(r'\s*(?:CAP\S*\s+)?(PRIMEIRO|[IVXLC]+)\s*\.?\s*(?:[—–-]+\s*(.{0,80}))?', re.I)

def by_number(blocks):
    """Capítulos numerados em algarismos romanos, podendo recomeçar a cada parte."""
    chapters, cur, expect = [], None, 1
    for block in blocks:
        first, *rest = block.strip().split('\n')
        m = HEAD.fullmatch(re.sub(r'\[\d+\]', '', first))
        if m and m[1] == m[1].upper():
            n = 1 if m[1].upper() == 'PRIMEIRO' else roman(m[1])
            if n == expect or (n == 1 and cur and words(cur['paras']) > 150):
                cur = {'title': (m[2] or '').strip(' _.'), 'paras': []}; chapters.append(cur); expect = n + 1
                block = '\n'.join(rest)
                if not block.strip(): continue
        if cur is None: continue
        if re.fullmatch(r'\s*_?(FIM|Fim)\.?_?\s*', block): continue
        text = clean(block)
        if not text: continue
        if not cur['title'] and not cur['paras'] and len(text) < 90 and not text.startswith(('—', '-')): cur['title'] = text.strip(' _')
        else: cur['paras'].append(text)
    return [c for c in chapters if c['paras']]

def by_caps(blocks):
    """Coletâneas: um título em maiúsculas abre cada conto ou poema."""
    chapters, cur = [], None
    for block in blocks:
        text = clean(block)
        if not text: continue
        letters = [c for c in text if c.isalpha()]
        title = len(text) < 70 and len(letters) > 2 and all(c.isupper() for c in letters)
        if title:
            if cur and not cur['paras']: cur['title'] = text.strip(' _.')  # fica o título mais próximo do texto
            else: cur = {'title': text.strip(' _.'), 'paras': []}; chapters.append(cur)
        elif cur: cur['paras'].append(text)
    skip = re.compile(r'(INDICE|ÍNDICE|OBRAS|ERRATA|CATALOGO|DO MESMO|LIVRARIA|TYP|NOTA)')
    return [c for c in chapters if not skip.match(c['title']) and words(c['paras']) > 40]

def split_long(chapters, limit=3500, size=2500):
    out = []
    for c in chapters:
        if words(c['paras']) <= limit: out.append(c); continue
        parts, part, n = [], [], 0
        for p in c['paras']:
            part.append(p); n += len(p.split())
            if n >= size: parts.append(part); part, n = [], 0
        if part:
            if parts and n < 600: parts[-1] += part
            else: parts.append(part)
        out += [{'title': f"{c['title']} ({i + 1})" if c['title'] else '', 'paras': p} for i, p in enumerate(parts)]
    return out

def junk(c):
    text = c['title'] + ' ' + ' '.join(c['paras'])
    if re.search(r'GARNIER|LIVREIRO|LIVRARIA|TYPOGRAPHIA|VOLUMES PUBLICADOS|OBRAS D[OAE]|enc\. \d|[0-9]\$', text, re.I) and words(c['paras']) < 600: return True
    lines = [l for p in c['paras'] for l in p.split('\n')]
    return words(c['paras']) < 150 and sum(len(l) < 60 for l in lines) == len(lines) and c['title'].isupper()

meta = []
for slug, number, title, author, year, kind, about in BOOKS:
    blocks = read(glob.glob(f'{sys.argv[1]}/*_{number}')[0])
    total = words(clean(b) for b in blocks)
    options = [(name, ch) for name, ch in (('número', by_number(blocks)), ('título', by_caps(blocks)))
               if len(ch) >= 3 and sum(words(c['paras']) for c in ch) > total * .8]
    if kind in (CON, POE): options.sort(key=lambda o: o[0] != 'título')
    if options: how, chapters = options[0]
    else:
        # Sem divisão confiável: o livro inteiro em partes de tamanho parecido.
        how, chapters = 'partes', [{'title': '', 'paras': [t for t in map(clean, blocks) if t]}]
    # Folha de rosto, anúncios da editora e índice antes do texto.
    while kind != POE and len(chapters) > 3 and junk(chapters[0]): chapters.pop(0)
    for c in chapters:
        if re.search(r'TYPOGRAPH|LIVRARIA|GARNIER', c['title']): c['title'] = ''
    # Folha de rosto ou sumário que escapou dos filtros acima.
    if slug in ('contos-fialho', 'harpa-crente'): chapters.pop(0)
    if slug == 'cortico':
        chapters[0]['paras'] = [p for p in chapters[0]['paras'] if not re.match(r'CAPITULO |O CORTI|I$', p)]
    chapters = split_long(chapters)
    json.dump({'id': slug, 'title': title, 'author': author, 'year': year, 'chapters': chapters},
              open(f'public/livros/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    kept = sum(words(c['paras']) for c in chapters)
    meta.append({'id': slug, 'title': title, 'author': author, 'kind': kind, 'chapters': len(chapters),
                 'pages': max(1, round(kept / 250)), 'hours': max(1, round(kept / 200 / 60)), 'about': about})
    if '-v' in sys.argv: print('   ', [c['title'][:18] for c in chapters[:6]])
    print(f'{slug:22} {how:7} {len(chapters):4} cap {kept:7} pal {kept * 100 // total:3}% | {chapters[0]["title"][:30]!r} | {chapters[0]["paras"][0][:60]!r}')

open('src/features/reader/books.js', 'w').write('// Gerado por scripts/livros.py.\nexport const BOOKS = ' + json.dumps(meta, ensure_ascii=False) + ';\n')
