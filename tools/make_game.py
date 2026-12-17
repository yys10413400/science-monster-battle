"""문제 원본으로 게임용 js/questions.js 만들기: python tools/make_game.py
그림은 img/scene/문제번호-a.webp(이상해진 세상), -b.webp(바로잡힌 세상). 그림이 없는 문제는 글만 크게 나와요.
새 그림 넣기: python tools/make_game.py 폴더   (폴더/문제번호/out.png 한 장의 위가 이상해진 세상, 아래가 바로잡힌 세상)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from bank import ALL, check
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
assert not check(), check()

if len(sys.argv) > 1:
    from PIL import Image
    import numpy as np
    for d in ALL:
        f = os.path.join(sys.argv[1], d['id'], 'out.png')
        if not os.path.exists(f): continue
        m = Image.open(f).convert('RGB'); a = np.asarray(m.convert('L')).astype(float); h, w = a.shape
        row = a.mean(1); flat = a.std(1); y0 = int(h * .46); mid = y0 + int(np.argmin((row + flat)[y0:int(h * .54)]))  # 가운데 어두운 가로줄
        for k, (t, b) in {'a': (0, mid - 4), 'b': (mid + 5, h)}.items():
            c = m.crop((0, t, w, b)); cw, ch = c.size; r = 4 / 3
            if cw / ch > r: n = round(ch * r); c = c.crop(((cw - n) // 2, 0, (cw - n) // 2 + n, ch))
            else: n = round(cw / r); c = c.crop((0, (ch - n) // 2, cw, (ch - n) // 2 + n))
            c.resize((1000, 750), Image.LANCZOS).save(os.path.join(R, 'img/scene', f"{d['id']}-{k}.webp"), quality=84)

out = {1: [], 2: [], 3: []}; no = []
for d in ALL:
    pic = all(os.path.exists(os.path.join(R, 'img/scene', f"{d['id']}-{k}.webp")) for k in 'ab')
    if not pic: no.append(d['id'])
    out[d['level']].append(dict(id=d['id'], area=d['area'], s=d['text'], at=d['raw'].index('{'), w=d['wrong'], r=d['right'], o=d['other'], full=d['fixedText'], odd=d['odd'], hint=d['hint'], why=d['why'], pic=pic))
with open(os.path.join(R, 'js/questions.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('// 문제 60개. tools/bank.py를 고친 뒤 tools/make_game.py로 다시 만들어요\n// s 강철 폭군이 망가뜨린 문장, at 틀린 말이 시작하는 자리, w 틀린 말, r 바른 말, o 다른 보기, full 바른 문장, odd 이상해진 세상, hint 도움말, why 까닭, pic 그림이 있는지\nconst BANK = {\n')
    for k, v in out.items(): f.write(f'  {k}: [\n' + ''.join('    ' + json.dumps(x, ensure_ascii=False) + ',\n' for x in v) + '  ],\n')
    f.write('};\n')
print('문제', len(ALL), '그림 없는 문제', len(no), no)
