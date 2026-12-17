"""문제 표 엑셀 만들기: python tools/make_xlsx.py (openpyxl 필요)"""
import os, re, unicodedata
from openpyxl import Workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from bank import ALL, N, check

bad = check()
assert not bad, bad
FN, RED = '맑은 고딕', 'D3220C'
HEAD, LINE = PatternFill('solid', fgColor='1746D1'), Border(bottom=Side('thin', color='D9D9D9'))
width = lambda s: sum(2 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in s)
need = lambda s, w: sum(max(1, -(-int(width(l) * 1.12) // max(1, int(w) - 1))) for l in str(s).split('\n'))
plain, red = InlineFont(rFont=FN, sz=10), InlineFont(rFont=FN, sz=10, b=True, color=RED)

wb = Workbook(); wb.remove(wb.active)


def sheet(name, title, sub, cols, rows, links=False):
    ws = wb.create_sheet(name); ws.sheet_view.showGridLines = False
    ws['A1'], ws['A2'] = title, sub
    ws['A1'].font, ws['A2'].font = Font(name=FN, size=15, bold=True), Font(name=FN, size=10, color='666666')
    for j, (h, wd) in enumerate(cols, 1):
        c = ws.cell(4, j, h); c.font, c.fill = Font(name=FN, size=10, bold=True, color='FFFFFF'), HEAD
        c.alignment = Alignment(vertical='center', wrap_text=True); ws.column_dimensions[c.column_letter].width = wd
    ws.row_dimensions[4].height = 24
    for i, r in enumerate(rows, 5):
        for j, v in enumerate(r, 1):
            c = ws.cell(i, j, v); c.font = Font(name=FN, size=10, bold=cols[j - 1][0] == '번호')
            if cols[j - 1][0].startswith('바른'): c.font = Font(name=FN, size=10, bold=True, color='0B7F4F')
            c.alignment, c.border = Alignment(vertical='top', wrap_text=True), LINE
            if links and str(v).startswith('http'): c.hyperlink = v; c.font = Font(name=FN, size=10, color='1746D1', underline='single')
        ws.row_dimensions[i].height = max(need(v, cols[j][1]) for j, v in enumerate(r)) * 16 + 8
    ws.freeze_panes = 'A5' if links or len(cols) == 3 else 'C5'
    ws.page_setup.orientation, ws.page_setup.paperSize, ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 'landscape', 9, 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = '4:4'


def mark(d):  # 틀린 말을 빨간색으로
    a, b = re.split(r'\{.+?\}', d['raw'])
    return CellRichText(*[TextBlock(f, t) for f, t in ((plain, a), (red, d['wrong']), (plain, b)) if t])


C = {'번호': 7, '영역': 12, '망가진 문장': 34, '바른 말': 22, '다른 보기': 22, '이상해진 장면': 28, '바로잡힌 장면': 28, '도움말': 28, '정답 설명': 32, '잘못 아는 까닭과 근거': 34, '성취기준': 13}
SUB = {1: '답하는 방법: 밑줄 친 말을 보고 보기 3개에서 바른 말 고르기. 빨간 글자가 틀린 말이에요.',
       2: '답하는 방법: 틀린 말을 찾아 누르고 보기 3개에서 바른 말 고르기. 빨간 글자가 틀린 말이에요.',
       3: '답하는 방법: 틀린 말을 찾아 누르고 보기 4개에서 바른 말 고르기. 빨간 글자가 틀린 말이에요.'}
U = 'https://lessonflow.page/성취기준/'
sheet('기획', '과학 파괴 몬스터 · 기획', '문제는 1단계, 2단계, 3단계 시트에 20개씩 있어요. 빼고 싶은 문제는 번호로 알려 주세요.', [('정한 것', 30), ('내용', 100)], [
    ['이야기', '강철 폭군이 자연의 법칙을 빼앗아 가슴에 가뒀어요. 그래서 세상이 이상해졌어요. 폭포가 하늘로 솟고 그림자가 해 쪽으로 생겨요. 과학 문장을 바르게 고치면 세상이 제대로 돌아와요.'],
    ['한 판', '문제 8개, 필살기 2번(4번째와 8번째 문제 다음), 마지막 뿅망치. 국어와 코딩판과 같아서 새로 배울 것이 없어요.'],
    ['큰 화면', '왼쪽에 문장, 오른쪽에 그림이 늘 나란히 나와요. 정답이 나오면 이상한 그림이 바른 그림으로 바뀌어요. 강철 폭군은 공격할 때만 크게 나와요.'],
    ['강철 폭군의 특징', '가슴의 둥근 창에 자연의 법칙을 가뒀어요. 맞을수록 철판이 벗겨지고 볼트, 톱니, 스프링이 떨어져요. 마지막 뿅망치에 부품 더미가 돼요.'],
    ['그림', '문제마다 이상해진 그림과 바로잡힌 그림을 한 장씩, 모두 120장. 그림마다 과학적으로 맞는지 하나씩 확인해야 해요. 견본 여섯 장은 장면-그림-견본 폴더에 있어요.'],
    ['1~2학년', '과학 과목이 없어서 슬기로운 생활(계절, 하루, 동식물, 생활 도구)에 맞췄어요. 딱 맞는 기준이 없는 문제는 나중에 배울 과학 기준 번호에 준비라고 적었어요.'],
    ['3~4학년, 5~6학년', '2022 개정 과학 성취기준에 하나씩 맞췄어요. 학년군으로만 정해져 있어서, 교과서에 따라 아직 안 배운 문제가 있을 수 있어요.'],
    ['근거가 있는 문제', f"60개 가운데 {sum(d['basis'] != N for d in ALL)}개는 아이들이 잘못 아는 생각을 모은 자료나 연구에서 왔어요. 나머지는 교육과정 내용에 맞춰 새로 만들었어요."],
    ['아쉬운 점', '잘못 아는 생각을 모은 목록은 미국 자료가 많아요. 국내 연구는 초록만 읽었고, 생명 영역 조사지와 중학생 동물 분류 연구, 성취기준 문장은 원문 파일이 아니라 검색 요약이나 옮겨 적은 누리집에서 확인했어요.'],
])
COLS = list(C)
for n, g in ((1, '1~2학년'), (2, '3~4학년'), (3, '5~6학년')):
    sheet(f'{n}단계 ({g})', f'{n}단계 · {g} 문제 20개', SUB[n], [(k, C[k]) for k in COLS],
          [[d['id'], d['area'], mark(d), d['right'], '\n'.join(d['other']), d['odd'], d['fixed'], d['hint'], d['why'], d['basis'], d['std']] for d in ALL if d['level'] == n])
sheet('찾아본 자료', '찾아본 자료', '주소를 누르면 열려요.', [('자료', 52), ('쓴 내용', 52), ('주소', 74)], [
    ['2022 개정 초등 과학 3~4학년군 성취기준', '4과로 시작하는 기준 번호와 내용 (교육부 고시를 옮겨 적은 누리집)', U + '과학/3-4'],
    ['2022 개정 초등 과학 5~6학년군 성취기준', '6과로 시작하는 기준 번호와 내용', U + '과학/5-6'],
    ['2022 개정 슬기로운 생활 성취기준', '2슬로 시작하는 기준 번호와 내용', U + '슬기로운%20생활/1-2'],
    ['하버드 MOSART 오개념 목록', '식물의 먹이, 눈과 빛, 소리, 열에 대해 아이들이 자주 하는 생각 (영어)', 'https://waps.cfa.harvard.edu/mosart/misconceptions.php'],
    ['오퍼레이션 피직스 어린이 오개념 목록', '자석, 전기, 빛, 달과 해, 공기 무게에 대한 생각 (영어)', 'http://amasci.com/miscon/opphys.html'],
    ['오하이오주립대 물의 상태 오개념 정리', '컵에 맺힌 물방울, 증발 (영어)', 'https://beyondpenguins.ehe.osu.edu/?p=1073'],
    ['오하이오주립대 낮과 밤, 계절 오개념 정리', '낮과 밤이 생기는 까닭 (영어)', 'https://beyondpenguins.ehe.osu.edu/?p=524'],
    ['오하이오주립대 날씨 오개념 정리', '구름은 무엇으로 되어 있나 (영어)', 'http://beyondpenguins.ehe.osu.edu/weather-and-climate-from-home-to-the-poles/common-misconceptions-about-polar-weather-and-climate/'],
    ['ASCD 과학 오개념 글', '뜨고 가라앉기, 장갑은 스스로 따뜻하다는 생각 (영어)', 'https://ascd.org/el/articles/what-do-kids-know-and-misunderstand-about-science'],
    ['채동현, 초등 6학년 계절 선개념 조사 (2011)', '지구와 태양의 거리로 계절을 설명하는 학생이 많음 (초록으로 확인)', 'https://koreascience.kr/article/JAKO201113663905410.page'],
    ['이용복, 이성미, 초등 증발과 응결 연구 (1998)', '증발한 물이 어디로 가는지 모름 (초록으로 확인)', 'https://koreascience.kr/article/JAKO199811921870874.page?lang=ko'],
], links=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '과학-몬스터-문제은행.xlsx')
wb.save(out); print('저장')
