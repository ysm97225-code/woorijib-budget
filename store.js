/**
 * 혼자 도는 저장소 — 구글 시트 없이 **이 기기의 브라우저 안에만** 기록을 남깁니다.
 *
 * 화면(JavaScript.html)은 서버를 google.script.run 으로 부릅니다. 여기서 그 모양을
 * 그대로 흉내 내므로 화면 코드는 한 줄도 고치지 않았습니다.
 *
 * 기록은 localStorage 에 들어갑니다. 브라우저 방문 기록을 지우면 함께 사라질 수 있어서
 * 설정에 **내보내기(백업)** 를 넣어 두었습니다.
 */
(function () {
  function _today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');
  }
  var TODAY = _today();
  var _now = new Date();
  function _ymBack(back) {
    var b = new Date(_now.getFullYear(), _now.getMonth() - back, 1);
    return { y: b.getFullYear(), m: b.getMonth() + 1,
             ym: b.getFullYear() + '-' + String(b.getMonth() + 1).padStart(2, '0'),
             last: new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate() };
  }

  var config = {
    expenseCategories: ['식비', '카페/간식', '생활용품', '교통/차량', '주거/관리비', '통신비', '의료/건강', '의류/미용', '문화/여가', '경조사'],
    incomeCategories: ['월급', '상여금', '금융소득', '중고판매'],
    methods: ['신용카드', '체크카드', '현금', '계좌이체', '간편결제'],
    assetTypes: ['주식/ETF', '펀드', '연금', '부동산', '입출금', '예금', '적금', '현금', '기타'],
    debtTypes: ['신용대출', '주택담보대출', '전세자금대출', '카드할부'],
    investTypes: ['주식/ETF', '펀드', '연금', '부동산', '가상자산'],
    fixedCategories: ['주거/관리비', '통신비', '보험', '교육'],
    members: [{ email: 'me@example.com', name: '나' }, { email: 'partner@example.com', name: '배우자' }],
    monthStartDay: 24,
    alertEnabled: true,
    alertThreshold: 80
  };

  // 서버 Data.gs 의 periodKeyOf_ 와 같은 규칙
  function clampStartDay(v) { return Math.min(31, Math.max(1, Math.round(Number(v) || 1))); }
  function effStartDay(y, m, s) {
    var d = new Date(y, m, 1);
    return Math.min(s, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
  }
  function periodKeyOf(iso, startDay) {
    var s = clampStartDay(startDay);
    var d = new Date(iso + 'T00:00:00');
    var y = d.getFullYear(), m = d.getMonth();
    var sm = (d.getDate() >= effStartDay(y, m, s)) ? m : m - 1;
    var next = new Date(y, sm + 1, effStartDay(y, sm + 1, s));
    var end = new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
    return end.getFullYear() + '-' + String(end.getMonth() + 1).padStart(2, '0');
  }
  function reBucket() {
    tx.forEach(function (t) { t.ym = periodKeyOf(t.date, config.monthStartDay); });
  }

  // ── 가짜 거래 만들기 ───────────────────────────────────
  var tx = [];
  var seed = 7;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }

  var memos = {
    '식비': ['점심 김치찌개', '장보기', '치킨', '회사 근처 백반', '주말 외식'],
    '카페/간식': ['스타벅스', '동네 카페', '편의점'],
    '생활용품': ['세제·휴지', '주방용품', '건전지'],
    '교통/차량': ['주유', '지하철 충전', '택시'],
    '주거/관리비': ['관리비', '전기요금', '수도요금'],
    '통신비': ['휴대폰 요금'],
    '의료/건강': ['치과', '약국', '헬스장'],
    '의류/미용': ['미용실', '겨울옷'],
    '문화/여가': ['영화', '전시회', '넷플릭스'],
    '경조사': ['결혼식 축의금', '부모님 용돈']
  };

  for (var back = 6; back >= 0; back--) {
    var _p = _ymBack(back);
    var mo = _p.m, ym = _p.ym;
    var lastDay = back === 0 ? _now.getDate() : _p.last;
    tx.push({ id: 'i' + back + 'a', date: ym + '-25', ym: ym, type: '수입', category: '월급', amount: 3850000,
      method: '계좌이체', memo: '내 월급', author: 'me@example.com', authorName: '나' });
    tx.push({ id: 'i' + back + 'b', date: ym + '-10', ym: ym, type: '수입', category: '월급', amount: 4120000,
      method: '계좌이체', memo: '배우자 월급', author: 'partner@example.com', authorName: '배우자' });
    if (back === 3) tx.push({ id: 'ibonus', date: ym + '-20', ym: ym, type: '수입', category: '상여금',
      amount: 3000000, method: '계좌이체', memo: '상반기 성과급', author: 'partner@example.com', authorName: '배우자' });

    var n = back === 0 ? 14 : 34;
    for (var k = 0; k < n; k++) {
      var cat = pick(config.expenseCategories);
      var base = { '식비': 22000, '카페/간식': 6500, '생활용품': 34000, '교통/차량': 58000,
        '주거/관리비': 210000, '통신비': 68000, '의료/건강': 45000, '의류/미용': 78000,
        '문화/여가': 32000, '경조사': 150000 }[cat];
      var who = rnd() > 0.5 ? 0 : 1;
      tx.push({
        id: 'e' + back + '_' + k,
        date: ym + '-' + String(1 + Math.floor(rnd() * lastDay)).padStart(2, '0'),
        ym: ym, type: '지출', category: cat,
        amount: Math.round((base * (0.5 + rnd() * 1.3)) / 100) * 100,
        method: pick(config.methods),
        memo: pick(memos[cat]),
        author: config.members[who].email, authorName: config.members[who].name,
        // 절반쯤은 CSV 로 들어온 것처럼 둡니다 — 다시 가져오기에서 '사라진 거래'
        // 찾기가 이 표시를 보고 동작하는지 확인하려고요
        source: (k % 2 === 0) ? '가져오기' : '',
        // 일부만 직접 고른 것처럼 둡니다. 나머지는 분류를 보고 짐작됩니다.
        pickedType: (k % 5 === 0) ? '깜짝지출' : ''
      });
    }
  }
  tx.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

  // GOOGLEFINANCE 흉내 — 실제로는 시트 수식이 채웁니다.
  // 해외 거래소는 현지 통화로 값이 옵니다 (알파벳 = 335 달러).
  var quotes = {
    'KRX:005930':  { price: 78400, cur: 'KRW', chg:  1.24 },
    'KRX:360750':  { price: 21350, cur: 'KRW', chg: -0.83 },
    'NASDAQ:GOOGL':{ price: 335.2, cur: 'USD', chg:  2.15 },
    'NASDAQ:QQQ':  { price: 512.4, cur: 'USD', chg:  0.00 },
    'TSE:7203':    { price: 2840,  cur: 'JPY', chg: -1.40 }
  };
  var fxToKrw = { KRW: 1, USD: 1395, JPY: 9.2, EUR: 1510 };

  var assets = [
    { id: 'a1', kind: '자산', type: '입출금', name: '국민은행 주거래통장', amount: 8420000, owner: '나', memo: '', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'a2', kind: '자산', type: '예금', name: '카카오뱅크 정기예금', amount: 30000000, owner: '공동', memo: '만기 2027-03', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'a3', kind: '자산', type: '적금', name: '청년희망적금', amount: 12600000, owner: '배우자', memo: '', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'a4', kind: '자산', type: '주식/ETF', name: '삼성전자', amount: 0, owner: '나', memo: '', updatedAt: TODAY, code: 'KRX:005930', qty: 120 },
    { id: 'a5', kind: '자산', type: '주식/ETF', name: 'TIGER 미국S&P500', amount: 0, owner: '공동', memo: '', updatedAt: TODAY, code: 'KRX:360750', qty: 430 },
    { id: 'a6', kind: '자산', type: '연금', name: '연금저축펀드 (QQQ)', amount: 0, owner: '나', memo: '', updatedAt: TODAY, code: 'NASDAQ:QQQ', qty: 32 },
    { id: 'a10', kind: '자산', type: '주식/ETF', name: '알파벳', amount: 0, owner: '나', memo: '', updatedAt: TODAY, code: 'NASDAQ:GOOGL', qty: 40 },
    { id: 'a7', kind: '자산', type: '연금', name: 'IRP 계좌', amount: 18400000, owner: '배우자', memo: '연동 불가 — 직접 입력', updatedAt: '2026-08-01', code: '', qty: 0 },
    { id: 'a8', kind: '자산', type: '부동산', name: '전세보증금', amount: 320000000, owner: '공동', memo: '2027-08 만기', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'a9', kind: '자산', type: '현금', name: '비상금', amount: 3000000, owner: '공동', memo: '', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'd1', kind: '부채', type: '전세자금대출', name: '버팀목 전세대출', amount: 180000000, owner: '배우자', memo: '금리 2.4%', updatedAt: TODAY, code: '', qty: 0 },
    { id: 'd2', kind: '부채', type: '신용대출', name: '마이너스통장', amount: 6500000, owner: '나', memo: '', updatedAt: TODAY, code: '', qty: 0 }
  ];

  /** 서버 mapAssets_ 와 같은 규칙 — 그룹 판정과 수량×단가 계산 */
  function decorate(list) {
    return list.map(function (a) {
      var q = a.code ? quotes[a.code] : null;
      var price = q ? q.price : 0;
      var cur = q ? q.cur : 'KRW';
      var fx = q ? (fxToKrw[cur] || 0) : 0;
      var state = !a.code ? 'none' : (price > 0 && fx > 0) ? 'ok' : 'error';
      return Object.assign({}, a, {
        group: config.investTypes.indexOf(a.type) !== -1 ? '투자' : '저축',
        price: price,
        currency: cur,
        fx: fx,
        linked: !!a.code,
        priceReady: state === 'ok',
        priceState: state,
        changePct: q && q.chg !== undefined ? q.chg : null,
        // 서버의 =ROUND(수량*단가*환율) 과 같은 계산
        amount: a.code ? Math.round(a.qty * price * fx) : a.amount
      });
    });
  }

  var budgets = {
    '식비': 800000, '카페/간식': 150000, '생활용품': 200000, '교통/차량': 350000,
    '주거/관리비': 400000, '통신비': 140000, '문화/여가': 250000, '의류/미용': 200000
  };

  // 회고 메모 — 기간 키 → 메모 한 장
  var notes = {};
  notes[_ymBack(1).ym] = ({
    x: {
      text: '경조사가 몰린 달. 축의금만 45만원 나갔다.\n다음 달엔 미리 경조사 예산을 따로 잡아 두자.',
      author: 'me@example.com', authorName: '나', savedAt: _ymBack(1).ym + '-23 21:40'
    }
  }).x;

  var goals = [
    { id: 'g1', name: '내집마련 종잣돈', target: 200000000, current: 78400000, dueDate: '2029-12-31', memo: '' },
    { id: 'g2', name: '유럽 신혼여행', target: 12000000, current: 12000000, dueDate: '2027-05-01', memo: '' },
    { id: 'g3', name: '자동차 교체', target: 35000000, current: 9200000, dueDate: '2028-06-30', memo: '' }
  ];

  // 순자산 기록 — 최근 8개월치를 오늘 기준으로 만듭니다
  var snapshots = (function () {
    var out = [], a = 352000000, d = 192000000;
    for (var back = 7; back >= 1; back--) {
      var p = _ymBack(back);
      a += 5500000; d -= 1200000;
      out.push({ date: p.ym + '-01', assets: a, debts: d, net: a - d });
    }
    return out;
  })();

  /* 항목별 내역 — 기록을 남길 때 함께 저장된 것.
     예전 기록(8월 이전)에는 일부러 넣지 않았습니다. 이 기능이 생기기 전에 남긴
     기록에는 총액만 있는 실제 상황을 그대로 재현하려고요. */
  var snapshotItems = {};
  (function seedItems() {
    var plan = {};
    plan[_ymBack(2).ym + '-01'] = 0.94;
    plan[_ymBack(1).ym + '-01'] = 0.98;
    Object.keys(plan).forEach(function (date) {
      var k = plan[date];
      snapshotItems[date] = decorate(assets).map(function (a) {
        return {
          kind: a.kind, type: a.type, name: a.name, owner: a.owner,
          amount: Math.round(a.amount * k / 100) * 100
        };
      });
    });
  })();

  // ── 이 기기에 저장하기 ────────────────────────────────
  //
  // 위에서 만든 예시 데이터는 **처음 열었을 때만** 보입니다.
  // 저장된 기록이 있으면 아래에서 통째로 덮어쓰므로, 예시는 자연히 사라집니다.
  var STORE_KEY = 'woorijib-assets-v1';

  function dumpState() {
    return { v: 1, savedAt: new Date().toISOString(),
      config: config, tx: tx, assets: assets, budgets: budgets,
      goals: goals, snapshots: snapshots, snapshotItems: snapshotItems, notes: notes };
  }
  function applyState(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.config) config = Object.assign(config, d.config);
    if (d.tx) tx = d.tx;
    if (d.assets) assets = d.assets;
    if (d.budgets) budgets = d.budgets;
    if (d.goals) goals = d.goals;
    if (d.snapshots) snapshots = d.snapshots;
    if (d.snapshotItems) snapshotItems = d.snapshotItems;
    if (d.notes) notes = d.notes;
    return true;
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(dumpState())); }
    catch (e) { /* 저장 공간이 꽉 차도 화면은 계속 쓸 수 있게 둡니다 */ }
  }

  var isSample = true;                       // 지금 보이는 게 예시인가
  try {
    var _raw = localStorage.getItem(STORE_KEY);
    if (_raw && applyState(JSON.parse(_raw))) isSample = false;
  } catch (e) { /* 저장된 값이 깨졌으면 예시로 시작합니다 */ }

  // ── 서버 함수 흉내 ─────────────────────────────────────
  function totals() {
    var a = 0, d = 0;
    decorate(assets).forEach(function (x) { if (x.kind === '부채') d += x.amount; else a += x.amount; });
    return { assets: a, debts: d, net: a - d };
  }
  /** 서버 prevMonthAmounts_ 와 같은 규칙 — 지금 기간보다 앞선 마지막 기록 */
  function prevMonthAmounts() {
    var nowKey = periodKeyOf(TODAY, config.monthStartDay);
    var best = '';
    Object.keys(snapshotItems).forEach(function (d) {
      if (periodKeyOf(d, config.monthStartDay) >= nowKey) return;
      if (d > best) best = d;
    });
    if (!best) return { date: '', byName: {} };
    var byName = {};
    (snapshotItems[best] || []).forEach(function (it) { byName[it.name] = it.amount; });
    return { date: best, byName: byName };
  }

  function netWorthSeries() {
    var t = totals();
    var byMonth = {};
    snapshots.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })
      .forEach(function (r) {
        var ym = periodKeyOf(r.date, config.monthStartDay);
        byMonth[ym] = Object.assign({}, r, { ym: ym, hasDetail: !!snapshotItems[r.date] });
      });
    var nowYm = periodKeyOf(TODAY, config.monthStartDay);
    byMonth[nowYm] = { ym: nowYm, date: TODAY, assets: t.assets, debts: t.debts, net: t.net, live: true };
    return Object.keys(byMonth).sort().map(function (k) { return byMonth[k]; });
  }
  function monthlySeries(endYm, n) {
    var p = endYm.split('-'), out = [];
    for (var i = n - 1; i >= 0; i--) {
      var d = new Date(Number(p[0]), Number(p[1]) - 1 - i, 1);
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      var b = { ym: k, income: 0, expense: 0 };
      tx.forEach(function (t) { if (t.ym === k) { if (t.type === '수입') b.income += t.amount; else b.expense += t.amount; } });
      out.push(b);
    }
    return out;
  }
  function months(cur) {
    var s = {}; s[cur] = 1; s[periodKeyOf(TODAY, config.monthStartDay)] = 1;
    tx.forEach(function (t) { s[t.ym] = 1; });
    return Object.keys(s).sort().reverse();
  }
  var EXP_TYPES = ['고정비', '변동비', '깜짝지출'];
  /** 서버 expenseTypeOf_ 와 같은 규칙 — 고른 값이 없으면 분류로 짐작 */
  function mapTx(t) {
    var picked = EXP_TYPES.indexOf(String(t.pickedType || '')) !== -1;
    return Object.assign({}, t, {
      typePicked: picked,
      expenseType: t.type === '수입' ? ''
        : (picked ? t.pickedType
          : (config.fixedCategories.indexOf(t.category) !== -1 ? '고정비' : '변동비'))
    });
  }

  function txPayload(ym) {
    reBucket();
    return {
      month: ym,
      transactions: tx.filter(function (t) { return t.ym === ym; }).map(mapTx),
      monthlySeries: monthlySeries(ym, 12),
      availableMonths: months(ym),
      budgets: ym === periodKeyOf(TODAY, config.monthStartDay) ? budgets : {},
      note: notes[ym] || { text: '', author: '', authorName: '', savedAt: '' }
    };
  }

  var API = {
    getBootstrap: function (ym) {
      reBucket();
      var m = ym || periodKeyOf(TODAY, config.monthStartDay);
      return Object.assign({
        me: { email: 'me@example.com', name: '나' },
        today: TODAY,
        sheetUrl: '#',
        config: config,
        assets: decorate(assets),
        netWorthSeries: netWorthSeries(),
        prevMonth: prevMonthAmounts(),
        goals: goals
      }, txPayload(m));
    },
    loadMonth: function (ym) { return txPayload(ym); },
    saveTransaction: function (t) {
      var key = periodKeyOf(t.date, config.monthStartDay);
      var pickedType = EXP_TYPES.indexOf(String(t.expenseType || '')) !== -1 ? t.expenseType : '';
      if (t.id) {
        tx = tx.map(function (x) {
          return x.id === t.id
            ? Object.assign({}, x, t, { ym: key, authorName: '나', pickedType: pickedType })
            : x;
        });
      } else {
        tx.unshift(Object.assign({}, t, {
          id: 'n' + Date.now(), ym: key, author: 'me@example.com', authorName: '나',
          pickedType: pickedType
        }));
      }
      tx.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      return txPayload(key);
    },
    deleteTransaction: function (id, ym) {
      tx = tx.filter(function (x) { return x.id !== id; });
      return txPayload(ym);
    },
    saveAsset: function (a) {
      if (a.id) assets = assets.map(function (x) { return x.id === a.id ? Object.assign({}, x, a) : x; });
      else assets.push(Object.assign({}, a, { id: 'n' + Date.now(), updatedAt: TODAY }));
      return { assets: decorate(assets), netWorthSeries: netWorthSeries(), prevMonth: prevMonthAmounts() };
    },
    deleteAsset: function (id) {
      assets = assets.filter(function (x) { return x.id !== id; });
      return { assets: decorate(assets), netWorthSeries: netWorthSeries(), prevMonth: prevMonthAmounts() };
    },
    saveSnapshot: function () {
      var t = totals();
      snapshots = snapshots.filter(function (s) { return s.date !== TODAY; });
      snapshots.push({ date: TODAY, assets: t.assets, debts: t.debts, net: t.net });
      snapshotItems[TODAY] = decorate(assets).map(function (a) {
        return { kind: a.kind, type: a.type, name: a.name, owner: a.owner, amount: a.amount };
      });
      return { assets: decorate(assets), netWorthSeries: netWorthSeries(), prevMonth: prevMonthAmounts() };
    },
    saveNote: function (ym, text) {
      var body = String(text == null ? '' : text).trim();
      if (body) {
        notes[ym] = {
          text: body, author: 'me@example.com', authorName: '나',
          savedAt: TODAY + ' ' + new Date().toTimeString().slice(0, 5)
        };
      } else {
        delete notes[ym];
      }
      return { month: ym, note: notes[ym] || { text: '', author: '', authorName: '', savedAt: '' } };
    },
    saveBudgets: function (ym, entries) {
      budgets = {};
      Object.keys(entries).forEach(function (k) { if (entries[k] > 0) budgets[k] = entries[k]; });
      return { month: ym, budgets: budgets };
    },
    copyBudgetsFromPreviousMonth: function (ym) { return { month: ym, budgets: budgets }; },
    saveGoal: function (g) {
      if (g.id) goals = goals.map(function (x) { return x.id === g.id ? Object.assign({}, x, g) : x; });
      else goals.push(Object.assign({}, g, { id: 'n' + Date.now() }));
      return { goals: goals };
    },
    addToGoal: function (id, amt) {
      goals = goals.map(function (g) { return g.id === id ? Object.assign({}, g, { current: Math.max(0, g.current + amt) }) : g; });
      return { goals: goals };
    },
    deleteGoal: function (id) { goals = goals.filter(function (g) { return g.id !== id; }); return { goals: goals }; },
    assetHistory: function (name) {
      var pts = [];
      Object.keys(snapshotItems).sort().forEach(function (d) {
        (snapshotItems[d] || []).forEach(function (it) {
          if (it.name === name) pts.push({ date: d, amount: it.amount });
        });
      });
      var live = decorate(assets).filter(function (a) { return a.name === name; })[0];
      if (live) {
        if (pts.length && pts[pts.length - 1].date === TODAY) {
          pts[pts.length - 1] = { date: TODAY, amount: live.amount, live: true };
        } else {
          pts.push({ date: TODAY, amount: live.amount, live: true });
        }
      }
      return { name: name, points: pts };
    },

    saveConfig: function (patch) { Object.assign(config, patch); return { config: config }; },

    // 가져오기 — 서버 Import.gs 와 같은 규칙을 간단히 흉내 냅니다
    analyzeImport: function (text) {
      var lines = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
        .split('\n').filter(function (l) { return l.trim(); });
      var sep = lines[0].indexOf('\t') !== -1 ? '\t' : ',';
      var head = lines[0].split(sep).map(function (h) { return h.replace(/\s+/g, ''); });
      var at = function (names) {
        for (var i = 0; i < names.length; i++) {
          var k = head.indexOf(names[i]); if (k !== -1) return k;
        }
        return -1;
      };
      var iDate = at(['날짜']), iAsset = at(['자산']), iCat = at(['분류']), iSub = at(['소분류']),
          iTitle = at(['내용']), iKrw = at(['금액(원)']), iAmt = at(['금액']),
          iType = at(['수입/지출']), iMemo = at(['메모']), iCur = at(['화폐']);
      if (iDate === -1) throw new Error('열 이름 줄을 찾지 못했습니다.');

      var strip = function (v) {
        return String(v || '').replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
          .replace(/[\u2190-\u21FF\u2300-\u23FF\u2460-\u24FF\u25A0-\u27BF\u2B00-\u2BFF\uFE0F\u20E3]/g, '').trim();
      };
      var rows = [], skipped = { transfer: 0, duplicate: 0, invalid: 0 }, foreign = 0;
      var newCats = {}, newMethods = {};
      var existing = {};
      var sigOf = function (t) {
        return [t.date, t.type, Math.round(t.amount), t.category, t.memo].join('|');
      };
      tx.forEach(function (t) { existing[sigOf(t)] = true; });
      var csvSigs = {}, minDate = '', maxDate = '', csvAll = [];
      for (var i = 1; i < lines.length; i++) {
        var c = lines[i].split(sep);
        var m = String(c[iDate] || '').match(/(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/);
        var amt = Math.round(Math.abs(Number(String((iKrw !== -1 ? c[iKrw] : c[iAmt]) || '').replace(/[^0-9.-]/g, '')) || 0));
        if (!m || !amt) { skipped.invalid++; continue; }
        var date = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
        if (!minDate || date < minDate) minDate = date;
        if (!maxDate || date > maxDate) maxDate = date;
        var typeRaw = String(c[iType] || '');
        if (typeRaw.indexOf('이체') !== -1) { skipped.transfer++; continue; }
        var type = typeRaw.indexOf('수입') !== -1 ? '수입' : '지출';
        var cat = strip(c[iCat]) || '기타';
        var method = String(c[iAsset] || '').trim();
        if (iCur !== -1 && String(c[iCur] || '').toUpperCase() !== 'KRW' && c[iCur]) foreign++;
        var memo = [c[iTitle], strip(c[iSub]), c[iMemo]].map(function (x) { return String(x || '').trim(); })
          .filter(Boolean).join(' · ');
        var sig = [date, type, amt, cat, memo].join('|');
        csvSigs[sig] = true;
        csvAll.push({ date: date, type: type, category: cat, amount: amt, memo: memo });
        if (existing[sig]) { skipped.duplicate++; continue; }
        existing[sig] = true;
        var list = type === '수입' ? config.incomeCategories : config.expenseCategories;
        if (list.indexOf(cat) === -1) newCats[cat] = true;
        if (method && config.methods.indexOf(method) === -1) newMethods[method] = true;
        rows.push({ date: date, type: type, category: cat, amount: amt, method: method, memo: memo });
      }
      rows.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      var income = 0, expense = 0;
      rows.forEach(function (r) { if (r.type === '수입') income += r.amount; else expense += r.amount; });

      // 금액만 바뀐 거래 — 날짜·유형·분류·메모가 같고 금액만 다른 짝
      var keyOf = function (t) { return [t.date, t.type, t.category, t.memo].join('|'); };
      var exByKey = {}, csvByKey = {}, updates = [];
      tx.forEach(function (t) {
        if (!t.date || (minDate && (t.date < minDate || t.date > maxDate))) return;
        (exByKey[keyOf(t)] = exByKey[keyOf(t)] || []).push(t);
      });
      csvAll.forEach(function (r) {
        (csvByKey[keyOf(r)] = csvByKey[keyOf(r)] || []).push(r);
      });
      Object.keys(csvByKey).forEach(function (k) {
        var mine = exByKey[k], theirs = csvByKey[k];
        if (!mine || mine.length !== 1 || theirs.length !== 1) return;
        if (Math.round(mine[0].amount) === Math.round(theirs[0].amount)) return;
        updates.push({
          id: mine[0].id, date: mine[0].date, type: mine[0].type,
          category: mine[0].category, memo: mine[0].memo,
          from: mine[0].amount, to: theirs[0].amount
        });
      });
      var updNew = {}, updOld = {};
      updates.forEach(function (u) {
        updNew[[u.date, u.type, Math.round(u.to), u.category, u.memo].join('|')] = true;
        updOld[[u.date, u.type, Math.round(u.from), u.category, u.memo].join('|')] = true;
      });
      rows = rows.filter(function (r) {
        return !updNew[[r.date, r.type, Math.round(r.amount), r.category, r.memo].join('|')];
      });
      income = 0; expense = 0;
      rows.forEach(function (r) { if (r.type === '수입') income += r.amount; else expense += r.amount; });

      // 이 파일 기간 안에 있는데 파일엔 없는 거래 (출처에 따라 두 묶음)
      var removals = [], removalsUnknown = [];
      if (minDate && maxDate) {
        tx.forEach(function (t) {
          if (!t.date || t.date < minDate || t.date > maxDate) return;
          if (csvSigs[sigOf(t)]) return;
          if (updOld[sigOf(t)]) return;
          var item = {
            id: t.id, date: t.date, type: t.type,
            category: t.category, amount: t.amount, memo: t.memo
          };
          if (t.source === '가져오기') removals.push(item); else removalsUnknown.push(item);
        });
        var byDate = function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; };
        removals.sort(byDate); removalsUnknown.sort(byDate);
      }

      return {
        rows: rows, total: lines.length - 1, skipped: skipped, foreign: foreign,
        income: income, expense: expense,
        newCategories: Object.keys(newCats), newMethods: Object.keys(newMethods),
        period: rows.length ? { from: rows[rows.length - 1].date, to: rows[0].date } : null,
        fileRange: minDate ? { from: minDate, to: maxDate } : null,
        updates: updates,
        removals: removals,
        removalsUnknown: removalsUnknown,
        removalTotal: removals.reduce(function (s, r) { return s + (r.type === '수입' ? 0 : r.amount); }, 0),
        preview: rows.slice(0, 12)
      };
    },

    commitImport: function (rows, opts) {
      opts = opts || {};
      rows = rows || [];
      var removed = 0, updated = 0;
      // 금액 수정 — 지우지 않고 그 자리에서 금액만 고칩니다
      (opts.updates || []).forEach(function (u) {
        var t = tx.filter(function (x) { return x.id === u.id; })[0];
        if (!t) return;
        t.amount = Math.abs(Number(u.to) || 0);
        updated++;
      });
      var removeIds = opts.removeIds || [];
      if (removeIds.length) {
        var want = {};
        removeIds.forEach(function (id) { want[String(id)] = true; });
        var before = tx.length;
        tx = tx.filter(function (t) { return !want[String(t.id)]; });
        removed = before - tx.length;
      }
      rows.forEach(function (r) {
        tx.unshift(Object.assign({}, r, {
          id: 'imp' + Math.random().toString(36).slice(2, 8),
          ym: periodKeyOf(r.date, config.monthStartDay),
          author: 'me@example.com', authorName: '나',
          source: '가져오기'
        }));
        var list = r.type === '수입' ? config.incomeCategories : config.expenseCategories;
        if (list.indexOf(r.category) === -1) list.push(r.category);
        if (r.method && config.methods.indexOf(r.method) === -1) config.methods.push(r.method);
      });
      tx.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      var p = txPayload(periodKeyOf(TODAY, config.monthStartDay));
      p.config = config; p.imported = rows.length; p.duplicates = 0;
      p.removed = removed; p.updated = updated;
      return p;
    },
    refreshPrices: function () {
      // 실제 시세가 조금씩 움직이는 상황을 흉내 냅니다
      Object.keys(quotes).forEach(function (k) {
        var q = quotes[k];
        q.price = Math.round(q.price * (0.985 + Math.random() * 0.03) * 100) / 100;
      });
      return { assets: decorate(assets), netWorthSeries: netWorthSeries(), prevMonth: prevMonthAmounts() };
    },
    saveMonthStartDay: function (day) {
      config.monthStartDay = clampStartDay(day);
      var p = txPayload(periodKeyOf(TODAY, config.monthStartDay));
      p.config = config;
      return p;
    }
  };

  // ── 화면이 더 부를 수 있는 것들 ───────────────────────
  API.clearAll = function () {
    tx = []; assets = []; budgets = {}; goals = [];
    snapshots = []; snapshotItems = {}; notes = {};
    isSample = false;
    persist();
    return API.getBootstrap('');
  };
  API.exportData = function () { return dumpState(); };
  API.importData = function (json) {
    var d = typeof json === 'string' ? JSON.parse(json) : json;
    // 백업 파일이 { data: {...} } 로 한 겹 싸여 있는 경우도 받아 줍니다
    var payload = (d && d.data && d.tx === undefined) ? d.data : d;
    if (!applyState(payload)) {
      throw new Error('백업 파일이 아니에요. 내보내기로 받은 .json 파일을 골라 주세요.');
    }
    isSample = false;
    persist();
    return API.getBootstrap('');
  };

  // 지금 보이는 게 예시인지 화면에 알려 줍니다 (안내 띠를 띄울지 정하는 데 씁니다)
  var _boot = API.getBootstrap;
  API.getBootstrap = function (ym) {
    var p = _boot(ym);
    p.sample = isSample;
    p.localMode = true;
    return p;
  };

  // 무엇을 하든 끝나면 저장합니다
  Object.keys(API).forEach(function (name) {
    var fn = API[name];
    API[name] = function () {
      var r = fn.apply(null, arguments);
      if (name !== 'exportData') persist();
      return r;
    };
  });

  function makeRunner() {
    var ok = function () {}, err = function () {};
    var runner = {
      withSuccessHandler: function (f) { ok = f; return runner; },
      withFailureHandler: function (f) { err = f; return runner; }
    };
    Object.keys(API).forEach(function (name) {
      runner[name] = function () {
        var args = arguments;
        setTimeout(function () {
          try { ok(JSON.parse(JSON.stringify(API[name].apply(null, args)))); }
          catch (e) { err(e); }
        }, 0);   // 이 기기 안에서 도는 것이라 기다릴 까닭이 없습니다
      };
    });
    return runner;
  }

  window.google = { script: { run: makeRunner() } };
  Object.keys(API).forEach(function (name) {
    window.google.script.run[name] = makeRunner()[name];
  });
  // 체이닝이 매번 새 러너를 만들도록
  window.google.script.run = new Proxy({}, {
    get: function (_, prop) { return makeRunner()[prop]; }
  });
})();
