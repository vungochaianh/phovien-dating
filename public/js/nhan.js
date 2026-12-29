// Nhãn dán riêng của Phố Viên: Mỏ (tim xanh, mũ bảo hộ) và Tài (tim cam, kính tròn), hai màu lấy từ logo.
// Hình vẽ tay bằng SVG trong file này, không dùng của bên nào khác.
const INK = '#4a1529', BLUE = '#58b0de', BLUE2 = '#3b8fbe', CORAL = '#ff8f70', CORAL2 = '#e06a4c', RED = '#cf3158', CREAM = '#fff6ee', YEL = '#f6bd3f';
const P = (d, c, w = 6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`, C = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const heart = (x, y, s = 1, c = RED) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 10S-13 2-13-6.500A6.800 6.800 0 0 1 0-9a6.800 6.800 0 0 1 13 2.500C13 2 0 10 0 10z" fill="${c}"/>`;
const g = (cls, body, t = '') => `<g class="${cls}">${t ? `<g transform="${t}">${body}</g>` : body}</g>`;
const EYES = {
  mo: C(-14, 0, 4.500, INK) + C(14, 0, 4.500, INK) + C(-12.500, -1.500, 1.500, '#fff') + C(15.500, -1.500, 1.500, '#fff'),
  cuoi: P('M-20 2q6-8 12 0M8 2q6-8 12 0', INK, 3.500), ngu: P('M-20-1q6 7 12 0M8-1q6 7 12 0', INK, 3.500),
  tit: P('M-20-5l10 5-10 5M20-5l-10 5 10 5', INK, 3.500), gian: P('M-21-8l11 5M21-8l-11 5', INK, 3.500) + C(-14, 3, 4, INK) + C(14, 3, 4, INK),
  tim: heart(-14, 0, .75) + heart(14, 0, .75), lac: C(-14, 1, 4.500, INK) + C(14, 1, 4.500, INK) + P('M-20-9q5-4 10-1M10-10q5-3 10 1', INK, 3),
};
const MOUTH = {
  cuoi: P('M-7 10q7 7 14 0', INK, 3.500), to: F('M-10 9h20q-1 14-10 14T-10 9z', INK) + F('M-5 19q5-4 10 0-5 5-10 0z', CORAL), nho: C(0, 13, 3.500, INK), meo: P('M-6 15q6-7 12 0', INK, 3.500), phung: P('M-5 13h10', INK, 3.500),
  hon: P('M-1 8q6 2 1 5 5 3-1 5', INK, 3), run: P('M-9 13q3-4 6 0t6 0 6 0', INK, 3.200),
};
// Thân tim tâm (0,0), cao khoảng 88
const body = (who, eyes, mouth, { blush = 1, extra = '', back = '' } = {}) => {
  const [c, d] = who === 'mo' ? [BLUE, BLUE2] : [CORAL, CORAL2];
  return back + P('M-14 38v12M14 38v12', INK, 6) + `<path d="M0 42S-42 18-42-10A21 21 0 0 1 0-20a21 21 0 0 1 42 10C42 18 0 42 0 42z" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round"/>` + P('M39 4Q30 24 6 39', d, 5)
    + (blush ? `<g opacity=".55">${C(-25, 9, 5.500, who === 'mo' ? '#ff9fb0' : '#e8425f')}${C(25, 9, 5.500, who === 'mo' ? '#ff9fb0' : '#e8425f')}</g>` : '') + EYES[eyes] + MOUTH[mouth]
    + (who === 'mo' ? F('M-32-22Q-32-52 0-52T32-22z', YEL) + F('M-7-51h14v29H-7z', '#e29f22') + P('M-38-22H38', '#e29f22', 7) + C(0, -36, 7.500, CREAM) + C(0, -36, 4, '#ffe9a6')
      : `<g fill="none" stroke="${INK}" stroke-width="3"><circle cx="-14" cy="0" r="11"/><circle cx="14" cy="0" r="11"/><path d="M-3-1q3-3 6 0"/></g>`) + extra;
};
const at = (x, y, s, b, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${b}</g>`;
const arm = (d, who) => P(d, who === 'mo' ? BLUE2 : CORAL2, 8);
const spark = (x, y, r, c = YEL) => F(`M${x} ${y - r}q1 ${r - 1} ${r} ${r}q-${r - 1} 1-${r} ${r}q-1-${r - 1}-${r}-${r}q${r - 1}-1 ${r}-${r}z`, c);
const cup = F('M-15-20h30l-5 42h-20z', '#ffd98a') + F('M-14-9h28l-4 31h-20z', '#e9a13b') + F('M-18-26h36v7h-36z', CREAM) + P('M4-26l6-17', RED, 4) + C(-4, 6, 5, '#fff3c4') + C(5, 14, 4, '#fff3c4') + P('M-4 1v10M-9 6h10', '#e9a13b', 1.500);

const ART = {
  chao: ['Chào cậu', g('n-nhun', at(80, 72, 1, body('mo', 'mo', 'to'))) + g('n-vay', arm('M120 74q14-8 18-26', 'mo') + C(139, 45, 7, BLUE)) + arm('M40 76q-12 4-14 16', 'mo') + P('M150 32l6-7M154 43l9-2', YEL, 4)],
  thuong: ['Thương thương', g('n-nhun', at(54, 80, .78, body('mo', 'cuoi', 'cuoi'), 9)) + g('n-nhun cham', at(108, 80, .78, body('tai', 'cuoi', 'cuoi'), -9)) + g('n-bay', heart(81, 25, 1.300)) + heart(62, 14, .5, '#ff9fb0') + heart(103, 17, .6, '#ff9fb0')],
  trachanh: ['Trà chanh không?', g('n-nhun', at(68, 72, 1, body('tai', 'mo', 'to'))) + arm('M106 78q8 8 16 6', 'tai') + g('n-lac', at(130, 74, 1, cup)) + arm('M28 78q-8 8-8 16', 'tai')],
  onthi: ['Đang ôn thi', g('n-run', at(80, 62, .95, body('mo', 'lac', 'run', { extra: F('M36-16q8 10 0 14-8-4 0-14z', '#bfe6fa') }))) + F('M24 96h112v18H24z', RED) + F('M30 100h100v10H30z', CREAM) + F('M34 82h92v15H34z', CORAL) + F('M40 85h80v9H40z', CREAM) + arm('M42 78l4 8M118 78l-4 8', 'mo')],
  ngungon: ['Ngủ ngon nha', F('M124 14a22 22 0 1 0 18 34 18 18 0 0 1-18-34z', YEL) + g('n-tho', at(72, 74, 1, body('tai', 'ngu', 'nho'))) + F('M22 84q50-14 100 0v26q-50 8-100 0z', '#8c4d78') + P('M30 92q42-10 84 0', '#b277a0', 4) + heart(52, 101, .5, '#ffc3bb') + heart(92, 101, .5, '#ffc3bb') + g('n-bay', P('M20 40h12l-12 13h12M38 22h9l-9 10h9', INK, 3.500))],
  nho: ['Nhớ cậu rồi', g('n-nhun', at(80, 64, 1, body('mo', 'tim', 'cuoi'))) + F('M44 76h72v38H44z', CREAM) + `<path d="M44 76h72v38H44z" fill="none" stroke="${RED}" stroke-width="4" stroke-linejoin="round"/>` + P('M46 78l34 22 34-22', RED, 4) + heart(80, 100, .8) + arm('M42 74q-4 8 4 14M118 74q4 8-4 14', 'mo')],
  doi: ['Đói quá à', g('n-lac', at(76, 54, .92, body('tai', 'lac', 'nho'))) + `<g transform="translate(0 8)">${F('M30 86h92q-4 30-32 30H62Q34 116 30 86z', '#fff') + P('M37 99h78', BLUE, 4) + F('M32 87q6-9 20-6 10-6 24-1 14-5 24 1 16-3 20 6z', '#ffd98a') + F('M54 79h16v7H54z', '#8b4b33') + F('M84 78h14v8H84z', '#5fae5b') + P('M116 82l28-32M122 84l30-28', INK, 3.500)}</g>`],
  doi_roi: ['Dỗi rồi đấy', g('n-run', at(80, 72, 1, body('tai', 'gian', 'phung'))) + arm('M42 80q14 14 30 6M118 80q-14 14-30 6', 'tai') + g('n-bay', P('M134 20q0 9-9 9M142 20q0 9 9 9M134 45q0-9-9-9M142 45q0-9 9-9', RED, 4))],
  haha: ['Cười xỉu', g('n-lac', at(80, 72, 1, body('mo', 'tit', 'to'), -12)) + F('M30 56q-12 6-10 14 10 4 10-14zM124 46q14 2 14 10-8 7-14-10z', '#9bd8f5') + P('M20 28l8 8M34 16l4 10M146 84l-10-4', YEL, 4) + arm('M50 88q8 14 24 10M116 70q12 0 16 10', 'mo')],
  dangtoi: ['Đang tới nè', g('n-xe', at(82, 50, .72, body('mo', 'mo', 'to')) + F('M36 84h62l10-26h12l-8 40H42q-12 0-6-14z', RED) + F('M46 78h38v8H46z', INK) + P('M112 54l-10-6', INK, 5) + arm('M106 58l-4-8', 'mo') + C(126, 68, 4, '#ffe9a6') + C(48, 102, 13, INK) + C(48, 102, 5.500, CREAM) + C(116, 102, 13, INK) + C(116, 102, 5.500, CREAM)) + g('n-gio', P('M4 62h20M0 78h18M8 94h14', '#e3a59b', 4))],
  ngai: ['Ngại ghê', g('n-tho', at(80, 72, 1, body('tai', 'ngu', 'meo', { extra: `<g opacity=".6">${C(-26, 9, 9, '#e8425f')}${C(26, 9, 9, '#e8425f')}</g>` }))) + arm('M38 90q0-4 12-5M122 90q0-4-12-5', 'tai') + C(52, 85, 7, CORAL2) + C(108, 85, 7, CORAL2) + heart(130, 32, .6, '#ff9fb0') + heart(30, 28, .5, '#ff9fb0')],
  tanghoa: ['Tặng cậu nè', g('n-nhun', at(64, 72, 1, body('mo', 'cuoi', 'cuoi'))) + P('M126 58q-4 26-6 46', '#4f9a55', 5) + F('M122 86q14-10 18 0-8 8-18 0z', '#4f9a55') + g('n-lac', C(127, 46, 15, RED) + F('M112 44q15 14 30 0-1 18-15 18t-15-18z', '#a81f43') + P('M120 44q7-8 13-2 1 7-6 6', '#ff9fb0', 3)) + arm('M102 78q10 8 18 6', 'mo') + arm('M24 78q-8 6-8 14', 'mo') + spark(104, 22, 7) + spark(148, 78, 5)],
};
export const STICKERS = Object.fromEntries(Object.entries(ART).map(([k, v]) => [k, v[0]]));
export const isSticker = k => Object.hasOwn(ART, k);
export const sticker = (k, still) => isSticker(k) ? `<svg class="nhan${still ? ' yen' : ''}" viewBox="0 0 160 126" role="img" aria-label="Nhãn dán: ${ART[k][0]}">${ART[k][1]}</svg>` : '';
