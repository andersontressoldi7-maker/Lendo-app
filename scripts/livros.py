# Gera public/livros/*.json a partir dos textos em domínio público (repositórios GITenberg).
# Uso: python3 -I scripts/livros.py <pasta com os repositórios clonados>
import json, re, sys, glob

BOOKS = [
    ('dom-casmurro', 'Dom-Casmurro_55752', 'Dom Casmurro', 1899),
    ('bras-cubas', 'Memorias-Posthumas-de-Braz-Cubas_54829', 'Memórias Póstumas de Brás Cubas', 1881),
    ('quincas-borba', 'Quincas-Borba_55682', 'Quincas Borba', 1891),
]

def roman(s):
    v = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
    return sum(-v[c] if i + 1 < len(s) and v[c] < v[s[i + 1]] else v[c] for i, c in enumerate(s))

for slug, repo, title, year in BOOKS:
    raw = open(glob.glob(f'{sys.argv[1]}/{repo}/*-[08].txt')[0], 'rb').read()
    try: text = raw.decode('utf-8-sig')
    except UnicodeDecodeError: text = raw.decode('latin-1')
    body = text[text.find('\n', text.find('*** START')) + 1:text.find('*** END')].replace('\r\n', '\n')
    chapters, cur, expect = [], None, 1
    for block in re.split(r'\n\s*\n', body):
        block = block.strip('\n')
        if not block.strip(): continue
        first = block.strip().split('\n')[0]
        m = re.fullmatch(r'\s*(?:CAP\S*\s+)?(PRIMEIRO|[IVXLC]+)\.?\s*(?:\[\d+\])?\s*', first)
        # Só aceita o próximo número da sequência: ignora índice e números soltos.
        if m and (1 if m[1] == 'PRIMEIRO' else roman(m[1])) == expect:
            cur = {'title': '', 'paras': []}; chapters.append(cur); expect += 1
            block = '\n'.join(block.strip().split('\n')[1:])
            if not block.strip(): continue
        if cur is None: continue
        if re.fullmatch(r'\s*(FIM|FIM\.|\*\*\*.*)\s*', block): break
        line = ' '.join(l.strip() for l in block.split('\n')).replace('[signature] ', '').replace('[signature]', '')
        if not cur['title'] and not cur['paras'] and len(line) < 90 and '\n' not in block: cur['title'] = line.strip(' _')
        else: cur['paras'].append(line)
    json.dump({'id': slug, 'title': title, 'author': 'Machado de Assis', 'year': year, 'chapters': chapters},
              open(f'public/livros/{slug}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    words = sum(len(p.split()) for c in chapters for p in c['paras'])
    print(slug, len(chapters), words, 'palavras')
    for c in (chapters[0], chapters[10], chapters[-1]):
        print('  ', repr(c['title']), '|', c['paras'][0][:70] if c['paras'] else None, '|', c['paras'][-1][-90:] if c['paras'] else None)
