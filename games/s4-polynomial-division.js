(function (global) {
  'use strict';

  const STORAGE_KEY_LB = 'jffm_s4_poly_leaderboard_v2';

  // ============================================================
  // Exact Fraction Math
  // ============================================================
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function frac(n, d = 1) {
    if (d === 0) throw new Error('Division by zero');
    if (n === 0) return { n: 0, d: 1 };
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  }

  function fSub(a, b) {
    return frac(a.n * b.d - b.n * a.d, a.d * b.d);
  }

  function fMul(a, b) {
    return frac(a.n * b.n, a.d * b.d);
  }

  function fDiv(a, b) {
    return frac(a.n * b.d, a.d * b.n);
  }

  function fEq(a, b) {
    return a.n === b.n && a.d === b.d;
  }

  function fIsZero(a) {
    return a.n === 0;
  }

  function fNeg(a) {
    return frac(-a.n, a.d);
  }

  // ============================================================
  // Polynomial Helpers (index = power)
  // ============================================================
  function fromInts(coeffsDesc) {
    const deg = coeffsDesc.length - 1;
    const poly = [];
    for (let i = 0; i <= deg; i++) {
      poly[deg - i] = frac(coeffsDesc[i], 1);
    }
    return trimPoly(poly);
  }

  function trimPoly(poly) {
    const out = poly.map((c) => c || frac(0));
    while (out.length > 1 && fIsZero(out[out.length - 1])) {
      out.pop();
    }
    return out.length ? out : [frac(0)];
  }

  function polyDegree(poly) {
    const p = trimPoly(poly);
    if (p.length === 1 && fIsZero(p[0])) return -1;
    return p.length - 1;
  }

  function polySub(a, b) {
    const len = Math.max(a.length, b.length);
    const out = [];
    for (let i = 0; i < len; i++) {
      out[i] = fSub(a[i] || frac(0), b[i] || frac(0));
    }
    return trimPoly(out);
  }

  function polyMulTerm(poly, coeff, power) {
    const out = new Array(poly.length + power).fill(null).map(() => frac(0));
    for (let i = 0; i < poly.length; i++) {
      if (!fIsZero(poly[i])) {
        out[i + power] = fMul(poly[i], coeff);
      }
    }
    return trimPoly(out);
  }

  // ============================================================
  // Rich HTML & Plain Text Formatting Helpers
  // ============================================================
  const SUP_TXT = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' };

  function varPowHTML(p) {
    if (p <= 0) return '';
    if (p === 1) return '<em class="pd-var">x</em>';
    return `<em class="pd-var">x</em><sup class="pd-sup">${p}</sup>`;
  }

  function varPowText(p) {
    if (p <= 0) return '';
    if (p === 1) return 'x';
    return 'x' + String(p).split('').map((c) => SUP_TXT[c] || c).join('');
  }

  function fracAbsHTML(f) {
    const n = Math.abs(f.n);
    if (f.d === 1) return String(n);
    return `<span class="pd-frac"><i>${n}</i><i>${f.d}</i></span>`;
  }

  function fracSignedText(f) {
    if (f.n === 0) return '0';
    const sign = f.n < 0 ? '−' : '';
    const abs = Math.abs(f.n);
    return f.d === 1 ? `${sign}${abs}` : `${sign}${abs}/${f.d}`;
  }

  function formatTermHTML(coeff, power, opts = {}) {
    const { showPlus = false } = opts;
    if (fIsZero(coeff)) return '0';
    const isNeg = coeff.n < 0;
    const sign = isNeg ? '−' : showPlus ? '+' : '';
    const absOne = Math.abs(coeff.n) === 1 && coeff.d === 1;
    const vp = varPowHTML(power);

    if (power === 0) {
      return `${sign}${fracAbsHTML(coeff)}`;
    }
    if (absOne) {
      return `${sign}${vp}`;
    }
    return `${sign}${fracAbsHTML(coeff)}${vp}`;
  }

  function formatTermText(coeff, power, opts = {}) {
    const { showPlus = false } = opts;
    if (fIsZero(coeff)) return '0';
    const isNeg = coeff.n < 0;
    const sign = isNeg ? '−' : showPlus ? '+' : '';
    const absOne = Math.abs(coeff.n) === 1 && coeff.d === 1;
    const vp = varPowText(power);
    if (power === 0) {
      const a = Math.abs(coeff.n);
      return `${sign}${coeff.d === 1 ? a : `${a}/${coeff.d}`}`;
    }
    if (absOne) return `${sign}${vp}`;
    const a = Math.abs(coeff.n);
    const num = coeff.d === 1 ? String(a) : `${a}/${coeff.d} `;
    return `${sign}${num}${vp}`;
  }

  function formatPolyHTML(poly) {
    const deg = polyDegree(poly);
    if (deg < 0) return '0';
    const parts = [];
    for (let p = deg; p >= 0; p--) {
      const c = poly[p] || frac(0);
      if (fIsZero(c)) continue;
      if (parts.length === 0) {
        parts.push(formatTermHTML(c, p, { showPlus: false }));
      } else {
        const isNeg = c.n < 0;
        const absTerm = formatTermHTML(isNeg ? fNeg(c) : c, p, { showPlus: false });
        parts.push(`${isNeg ? '−' : '+'} ${absTerm}`);
      }
    }
    return parts.join(' ');
  }

  function formatPolyText(poly) {
    const deg = polyDegree(poly);
    if (deg < 0) return '0';
    const parts = [];
    for (let p = deg; p >= 0; p--) {
      const c = poly[p] || frac(0);
      if (fIsZero(c)) continue;
      if (parts.length === 0) {
        parts.push(formatTermText(c, p, { showPlus: false }));
      } else {
        const isNeg = c.n < 0;
        const absTerm = formatTermText(isNeg ? fNeg(c) : c, p, { showPlus: false });
        parts.push(`${isNeg ? '−' : '+'} ${absTerm}`);
      }
    }
    return parts.join(' ');
  }

  function quotientMapToPoly(qMap, maxDeg) {
    const arr = [];
    for (let p = 0; p <= maxDeg; p++) {
      arr[p] = qMap[p] || frac(0);
    }
    return trimPoly(arr);
  }

  // ============================================================
  // Exact 6 Preset Shields (Synced with Live Padlet Arcade)
  // ============================================================
  const PRESET_SHIELDS = [
    // 1/6: (x² + 5x + 6) ÷ (x + 2) -> Q: x + 3, R: 0
    { dividend: fromInts([1, 5, 6]), divisor: fromInts([1, 2]) },
    // 2/6: (x³ − x² − 7x + 7) ÷ (x − 3) -> Q: x² + 2x − 1, R: 4
    { dividend: fromInts([1, -1, -7, 7]), divisor: fromInts([1, -3]) },
    // 3/6: (x³ − 5x − 1) ÷ (x + 1) -> Q: x² − x − 4, R: 3
    { dividend: fromInts([1, 0, -5, -1]), divisor: fromInts([1, 1]) },
    // 4/6: (6x³ − x² − 5x + 3) ÷ (2x − 1) -> Q: 3x² + x − 2, R: 1
    { dividend: fromInts([6, -1, -5, 3]), divisor: fromInts([2, -1]) },
    // 5/6: (2x⁴ − x³ − 6x² + 10x − 3) ÷ (x² + x − 2) -> Q: 2x² − 3x + 1, R: 3x − 1
    { dividend: fromInts([2, -1, -6, 10, -3]), divisor: fromInts([1, 1, -2]) },
    // 6/6: (−3x⁴ + 6x³ + 13x² + 3x − 2) ÷ (3x² − 1) -> Q: −x² + 2x + 4, R: 5x + 2
    { dividend: fromInts([-3, 6, 13, 3, -2]), divisor: fromInts([3, 0, -1]) }
  ];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randNonZero(min, max) {
    let v = 0;
    while (v === 0) v = randInt(min, max);
    return v;
  }

  function generateRandomShield(shieldIndex) {
    // Generate clean solvable degree 3-4 dividends & degree 1-2 divisors (matching Padlet Random)
    if (shieldIndex <= 2) {
      // Cubic ÷ linear
      const da = shieldIndex === 2 ? randNonZero(-3, 3) : 1;
      const db = randNonZero(-4, 4);
      const q2 = randNonZero(-3, 3);
      const q1 = randInt(-4, 4);
      const q0 = randInt(-5, 5);
      const rem = randInt(-6, 6);
      // dividend = (da x + db)(q2 x^2 + q1 x + q0) + rem
      const c3 = da * q2;
      const c2 = da * q1 + db * q2;
      const c1 = da * q0 + db * q1;
      const c0 = db * q0 + rem;
      return {
        dividend: fromInts([c3, c2, c1, c0]),
        divisor: fromInts([da, db])
      };
    }
    // Shields 4-6: Degree 3 or 4 ÷ quadratic (sometimes missing x term)
    const isDeg4 = shieldIndex >= 4;
    const da = randNonZero(-3, 3);
    const db = Math.random() < 0.35 ? 0 : randInt(-3, 3);
    const dc = randNonZero(-4, 4);

    if (!isDeg4) {
      const q1 = randNonZero(-3, 3);
      const q0 = randInt(-4, 4);
      const r1 = randInt(-5, 5);
      const r0 = randInt(-5, 5);
      const c3 = da * q1;
      const c2 = da * q0 + db * q1;
      const c1 = db * q0 + dc * q1 + r1;
      const c0 = dc * q0 + r0;
      return {
        dividend: fromInts([c3, c2, c1, c0]),
        divisor: fromInts([da, db, dc])
      };
    }

    const q2 = randNonZero(-2, 2);
    const q1 = randInt(-3, 3);
    const q0 = randInt(-4, 4);
    const r1 = randInt(-5, 5);
    const r0 = randInt(-5, 5);
    const c4 = da * q2;
    const c3 = da * q1 + db * q2;
    const c2 = da * q0 + db * q1 + dc * q2;
    const c1 = db * q0 + dc * q1 + r1;
    const c0 = dc * q0 + r0;
    return {
      dividend: fromInts([c4, c3, c2, c1, c0]),
      divisor: fromInts([da, db, dc])
    };
  }

  // ============================================================
  // Leaderboard (localStorage)
  // ============================================================
  function loadLeaderboard() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY_LB);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLeaderboardEntry(entry) {
    try {
      const list = loadLeaderboard();
      list.push(entry);
      list.sort((a, b) => b.score - a.score || b.shields - a.shields);
      const trimmed = list.slice(0, 8);
      global.localStorage.setItem(STORAGE_KEY_LB, JSON.stringify(trimmed));
      return trimmed;
    } catch (_) {
      return [];
    }
  }

  function clearLeaderboard() {
    try {
      global.localStorage.removeItem(STORAGE_KEY_LB);
    } catch (_) {
      // ignore
    }
  }

  // ============================================================
  // I18N Dictionary (Synced with Live Padlet Arcade)
  // ============================================================
  const I18N = {
    zh: {
      title: '多項式拆解工程師',
      kicker: 'POLYNOMIAL DEMOLITION ENGINEER',
      startDesc: '選出商的每一項，直接相減，擊破多項式護盾',
      modeLabel: '題目',
      fixed: '固定題目',
      random: '隨機出題',
      langLabel: '語言',
      startBtn: '開始拆解',
      score: '分數',
      shield: '護盾',
      practiceBadge: '練習模式',
      backRanked: '回計分關卡',
      menu: '設定',
      kbdQuotient: '↑↓ 分子　PgUp/PgDn 分母　←→ 次方　Enter 鎖定',
      kbdSubtract: 'Enter 執行減法',
      kbdContinue: 'Enter 繼續',
      promptQuotient: '組出商的下一項，係數可以是分數',
      promptSubtract: '被除式直接減去乘積，不用變號',
      num: '分子',
      den: '分母',
      pow: '次方',
      lockBtn: '鎖定商項',
      subBtn: '執行減法',
      subAnimating: '逐項相減中…',
      coreUnlocked: '核心解鎖',
      resQuotient: '商式',
      resRemainder: '餘式',
      nextShield: '下一層護盾',
      viewResults: '查看成果',
      endVictoryTitle: '核心全部解鎖',
      endOutTitle: '能量耗盡',
      finalScore: '最終分數',
      shieldsBroken: '已拆解護盾',
      firstTryRate: '商項一次命中',
      firstMission: '第一次完成拆解任務！',
      newRecord: '刷新個人最高紀錄！',
      bestScoreLine: (best) => `個人最高紀錄：${best} 分`,
      playAgain: '再玩一次',
      changeSettings: '更改設定',
      leaderboard: '排行榜',
      clearRecords: '清除記錄',
      noRecords: '尚無紀錄',
      dividendLabel: '被除式',
      divisorLabel: '除式金鑰',
      divisorPracticeLabel: '除式金鑰（練習）',
      editDividend: '改被除式',
      editDivisor: '改除式',
      quotientRow: '商',
      remainderRow: '餘式',
      secUnit: '秒',
      initFeedback: '先消去最高次項：觀察高亮項與除式首項，組出商的下一項。',
      practiceApplied: (dvd) => `練習模式：題目已自訂，這題不計分也不扣核心。被除式：${dvd}。先消去最高次項。`,
      lockGood: (term, prod) => `鎖定商項 ${term}！乘積為 ${prod}，按「執行減法」直接相減。`,
      subGood: (rem) => `逐項相減完成！餘下 ${rem}，繼續消去最高次項。`,
      shieldClearFeedback: (q, r) => `核心解鎖！商式 = ${q}，餘式 = ${r}。`,
      autoDialHint: (term) => `能量耗盡！轉盤已對準 ${term}，即將顯示本次結算…`,
      wrongPower: (uTerm, dLead, prodLead, lead, lDeg, dDeg) =>
        `${uTerm} × ${dLead} = ${prodLead}，抵消不了 ${lead}。次方：${varPowText(lDeg) || '1'} ÷ ${varPowText(dDeg) || '1'}，指數相減 ${lDeg} − ${dDeg}。`,
      wrongCoeff: (uTerm, dLead, prodLead, lead, lCoeff, dCoeff) =>
        `${uTerm} × ${dLead} = ${prodLead}，抵消不了 ${lead}。係數：首項係數相除 ${lCoeff} ÷ ${dCoeff}。`,
      modalDividendTitle: '改變被除式',
      modalDivisorTitle: '改變除式',
      modalMaxPow: '最高次方',
      modalConst: '常數',
      modalReset: '還原原式',
      modalCancel: '取消',
      modalApply: '套用',
      modalReady: '可以套用。改了題目後，這題變成練習，不計分也不扣核心。',
      modalErrZeroDvd: '被除式不能是 0。',
      modalErrDeg: '除式次數不能高於被除式。',
      modalErrZeroDiv: '除式不能是 0。',
      modalErrConstDiv: '除式不能是常數，至少要有一個 x 項。'
    },
    en: {
      title: 'Polynomial Demolition Engineer',
      kicker: 'POLYNOMIAL DEMOLITION ENGINEER',
      startDesc: 'Pick each quotient term, then subtract to break the shield.',
      modeLabel: 'Problems',
      fixed: 'Preset',
      random: 'Random',
      langLabel: 'Language',
      startBtn: 'Start',
      score: 'Score',
      shield: 'Shield',
      practiceBadge: 'Practice',
      backRanked: 'Back to Ranked',
      menu: 'Settings',
      kbdQuotient: '↑↓ Numerator  PgUp/PgDn Denominator  ←→ Power  Enter Lock',
      kbdSubtract: 'Enter Subtract',
      kbdContinue: 'Enter Continue',
      promptQuotient: 'Build the next quotient term. The coefficient can be a fraction.',
      promptSubtract: 'Subtract the whole product directly, no sign change.',
      num: 'Numerator',
      den: 'Denominator',
      pow: 'Power',
      lockBtn: 'Lock term',
      subBtn: 'Subtract',
      subAnimating: 'Subtracting term by term…',
      coreUnlocked: 'Core unlocked',
      resQuotient: 'Quotient',
      resRemainder: 'Remainder',
      nextShield: 'Next shield',
      viewResults: 'View results',
      endVictoryTitle: 'All cores unlocked',
      endOutTitle: 'Out of energy',
      finalScore: 'Final score',
      shieldsBroken: 'Shields broken',
      firstTryRate: 'Terms right first try',
      firstMission: 'First mission complete!',
      newRecord: 'New personal best!',
      bestScoreLine: (best) => `Personal best: ${best}`,
      playAgain: 'Play again',
      changeSettings: 'Settings',
      leaderboard: 'Leaderboard',
      clearRecords: 'Clear records',
      noRecords: 'No records yet',
      dividendLabel: 'Dividend',
      divisorLabel: 'Divisor key',
      divisorPracticeLabel: 'Divisor key (Practice)',
      editDividend: 'Edit dividend',
      editDivisor: 'Edit divisor',
      quotientRow: 'Quo.',
      remainderRow: 'Rem.',
      secUnit: 's',
      initFeedback: 'Cancel the highlighted leading term by building the next quotient term.',
      practiceApplied: (dvd) => `Practice mode: custom problem applied (no score or core loss). Dividend: ${dvd}.`,
      lockGood: (term, prod) => `Locked ${term}! Product is ${prod}. Press Subtract.`,
      subGood: (rem) => `Subtracted! Remaining: ${rem}. Cancel the next leading term.`,
      shieldClearFeedback: (q, r) => `Core unlocked! Quotient = ${q}, Remainder = ${r}.`,
      autoDialHint: (term) => `Out of energy! The dials are set to ${term}. Loading summary…`,
      wrongPower: (uTerm, dLead, prodLead, lead, lDeg, dDeg) =>
        `${uTerm} × ${dLead} = ${prodLead}, which cannot cancel ${lead}. Power: subtract exponents ${lDeg} − ${dDeg}.`,
      wrongCoeff: (uTerm, dLead, prodLead, lead, lCoeff, dCoeff) =>
        `${uTerm} × ${dLead} = ${prodLead}, which cannot cancel ${lead}. Coefficient: divide ${lCoeff} ÷ ${dCoeff}.`,
      modalDividendTitle: 'Edit the dividend',
      modalDivisorTitle: 'Edit the divisor',
      modalMaxPow: 'Highest power',
      modalConst: 'const',
      modalReset: 'Reset',
      modalCancel: 'Cancel',
      modalApply: 'Apply',
      modalReady: 'Ready to apply. After editing, this shield becomes practice: no score and no core loss.',
      modalErrZeroDvd: 'Dividend cannot be 0.',
      modalErrDeg: 'Divisor degree cannot exceed dividend degree.',
      modalErrZeroDiv: 'Divisor cannot be 0.',
      modalErrConstDiv: 'Divisor cannot be a constant; include at least one x term.'
    }
  };

  // ============================================================
  // Game Instance Factory
  // ============================================================
  function mount(container) {
    const TOTAL_SHIELDS = 6;
    const MAX_CORES = 2;

    const state = {
      activeView: true,
      lang: 'zh',
      mode: 'fixed', // 'fixed' | 'random'
      showStart: true,
      showEnd: false,
      endReason: 'victory', // 'victory' | 'out'
      isPractice: false,
      score: 0,
      cores: MAX_CORES,
      shieldIndex: 0,
      shieldsBroken: 0,
      termsTotal: 0,
      termsFirstTry: 0,
      hadWrongOnCurrentTerm: false,
      termStartTime: Date.now(),
      originalPair: PRESET_SHIELDS[0],
      dividend: PRESET_SHIELDS[0].dividend,
      divisor: PRESET_SHIELDS[0].divisor,
      currentRem: PRESET_SHIELDS[0].dividend,
      quotientMap: {},
      steps: [],
      pendingSub: null,
      subAnimCol: null, // power currently highlighted during subtraction animation
      phase: 'quotient', // 'quotient' | 'subtract' | 'sub-anim' | 'cleared' | 'dying'
      dialNum: 1,
      dialDen: 1,
      dialPow: 0,
      feedback: { type: 'info', text: I18N.zh.initFeedback },
      toast: null,
      modal: null, // { target, degree, coeffs }
      bestNote: '',
      leaderboard: loadLeaderboard()
    };

    let animTimers = [];

    function clearTimers() {
      animTimers.forEach((id) => clearTimeout(id));
      animTimers = [];
    }

    function t() {
      return I18N[state.lang];
    }

    function loadShield(idx, customPair = null, keepOriginal = false) {
      clearTimers();
      let pair;
      if (customPair) {
        pair = customPair;
      } else if (state.mode === 'fixed') {
        pair = PRESET_SHIELDS[idx % PRESET_SHIELDS.length];
      } else {
        pair = generateRandomShield(idx);
      }

      if (!keepOriginal) {
        state.originalPair = {
          dividend: trimPoly(pair.dividend),
          divisor: trimPoly(pair.divisor)
        };
      }

      state.dividend = trimPoly(pair.dividend);
      state.divisor = trimPoly(pair.divisor);
      state.currentRem = trimPoly(pair.dividend);
      state.quotientMap = {};
      state.steps = [];
      state.pendingSub = null;
      state.subAnimCol = null;
      state.phase = 'quotient';
      state.dialNum = 1;
      state.dialDen = 1;
      state.dialPow = 0;
      state.hadWrongOnCurrentTerm = false;
      state.termStartTime = Date.now();
      state.feedback = {
        type: 'info',
        text: customPair ? t().practiceApplied(formatPolyText(state.dividend)) : t().initFeedback
      };
      state.toast = null;

      if (polyDegree(state.currentRem) < polyDegree(state.divisor)) {
        state.phase = 'cleared';
      }
    }

    function startNewRun() {
      clearTimers();
      state.showStart = false;
      state.showEnd = false;
      state.isPractice = false;
      state.score = 0;
      state.cores = MAX_CORES;
      state.shieldIndex = 0;
      state.shieldsBroken = 0;
      state.termsTotal = 0;
      state.termsFirstTry = 0;
      loadShield(0);
      render();
    }

    function finishRun(reason) {
      clearTimers();
      state.endReason = reason;
      state.showEnd = true;

      const prevList = loadLeaderboard();
      const prevBest = prevList.length ? prevList[0].score : null;
      const acc = state.termsTotal > 0
        ? Math.round((state.termsFirstTry / state.termsTotal) * 100)
        : 0;

      const updated = saveLeaderboardEntry({
        score: state.score,
        shields: state.shieldsBroken,
        acc,
        mode: state.mode,
        date: new Date().toLocaleDateString()
      });
      state.leaderboard = updated;

      const tr = t();
      if (prevBest === null) {
        state.bestNote = tr.firstMission;
      } else if (state.score > prevBest) {
        state.bestNote = tr.newRecord;
      } else {
        state.bestNote = tr.bestScoreLine(prevBest);
      }

      render();
    }

    function showToast(text, kind) {
      state.toast = { text, kind, id: Date.now() };
    }

    function adjustDial(field, delta) {
      if (state.phase !== 'quotient') return;
      state.toast = null;
      if (field === 'num') {
        let next = state.dialNum + delta;
        // Skip 0 just like live Padlet Arcade
        if (next === 0) next += delta;
        state.dialNum = Math.max(-20, Math.min(20, next));
      } else if (field === 'den') {
        state.dialDen = Math.max(1, Math.min(13, state.dialDen + delta));
      } else if (field === 'pow') {
        state.dialPow = Math.max(0, Math.min(5, state.dialPow + delta));
      }
      render();
    }

    function lockQuotientTerm() {
      if (state.phase !== 'quotient') return;
      const tr = t();

      const leadDeg = polyDegree(state.currentRem);
      const divDeg = polyDegree(state.divisor);
      const targetPow = leadDeg - divDeg;
      const leadCoeff = state.currentRem[leadDeg];
      const divLeadCoeff = state.divisor[divDeg];
      const targetCoeff = fDiv(leadCoeff, divLeadCoeff);

      const userCoeff = frac(state.dialNum, state.dialDen);
      const userPow = state.dialPow;

      if (userPow === targetPow && fEq(userCoeff, targetCoeff)) {
        const elapsedSec = Math.max(0.1, (Date.now() - state.termStartTime) / 1000);
        const prodPoly = polyMulTerm(state.divisor, userCoeff, userPow);
        state.quotientMap[userPow] = userCoeff;
        state.pendingSub = {
          qPower: userPow,
          qCoeff: userCoeff,
          productPoly: prodPoly
        };
        state.phase = 'subtract';

        if (!state.isPractice) {
          state.termsTotal += 1;
          if (!state.hadWrongOnCurrentTerm) {
            state.termsFirstTry += 1;
          }
          // Speed-scaled score: 100 down to 50 over ~18s
          const pts = Math.round(Math.max(50, Math.min(100, 102 - elapsedSec * 2.8)));
          state.score += pts;
          showToast(`+${pts} (${elapsedSec.toFixed(1)}${tr.secUnit})`, 'good');
        }

        state.feedback = {
          type: 'success',
          text: tr.lockGood(formatTermText(userCoeff, userPow), formatPolyText(prodPoly))
        };
        render();
        return;
      }

      // Wrong guess
      state.hadWrongOnCurrentTerm = true;
      const uTerm = formatTermText(userCoeff, userPow);
      const dLead = formatTermText(divLeadCoeff, divDeg);
      const prodLead = formatTermText(fMul(userCoeff, divLeadCoeff), userPow + divDeg);
      const leadStr = formatTermText(leadCoeff, leadDeg);

      const msg =
        userPow !== targetPow
          ? tr.wrongPower(uTerm, dLead, prodLead, leadStr, leadDeg, divDeg)
          : tr.wrongCoeff(
              uTerm,
              dLead,
              prodLead,
              leadStr,
              fracSignedText(leadCoeff),
              fracSignedText(divLeadCoeff)
            );

      if (!state.isPractice) {
        state.score = Math.max(0, state.score - 50);
        state.cores = Math.max(0, state.cores - 1);
        showToast(`-50  -1 ${state.lang === 'zh' ? '核心' : 'Core'}`, 'bad');

        if (state.cores <= 0) {
          // Auto-set dials to the right term and transition to End Screen (matching Padlet)
          state.dialNum = targetCoeff.n;
          state.dialDen = targetCoeff.d;
          state.dialPow = targetPow;
          state.phase = 'dying';
          state.feedback = {
            type: 'error',
            text: tr.autoDialHint(formatTermText(targetCoeff, targetPow))
          };
          render();
          const timerId = setTimeout(() => {
            finishRun('out');
          }, 1400);
          animTimers.push(timerId);
          return;
        }
      }

      state.feedback = { type: 'error', text: msg };
      render();
    }

    function executeSubtraction() {
      if (state.phase !== 'subtract' || !state.pendingSub) return;
      const tr = t();
      const { qPower, qCoeff, productPoly } = state.pendingSub;
      const prodDeg = polyDegree(productPoly);

      // Build list of active columns to animate sequentially
      const colsToAnimate = [];
      for (let p = prodDeg; p >= qPower; p--) {
        if (!fIsZero(productPoly[p] || frac(0))) {
          colsToAnimate.push(p);
        }
      }

      state.phase = 'sub-anim';
      state.feedback = { type: 'info', text: tr.subAnimating };

      const finishSub = () => {
        const nextRem = polySub(state.currentRem, productPoly);
        state.steps.push({
          qPower,
          qCoeff,
          productPoly,
          resultRem: nextRem
        });
        state.currentRem = nextRem;
        state.pendingSub = null;
        state.subAnimCol = null;

        if (polyDegree(state.currentRem) < polyDegree(state.divisor)) {
          const qPoly = quotientMapToPoly(state.quotientMap, polyDegree(state.dividend));
          const qStr = formatPolyText(qPoly);
          const rStr = formatPolyText(state.currentRem);
          if (!state.isPractice) {
            state.score += 200;
            state.shieldsBroken += 1;
            showToast('+200', 'good');
          }
          state.phase = 'cleared';
          state.feedback = { type: 'success', text: tr.shieldClearFeedback(qStr, rStr) };
        } else {
          state.phase = 'quotient';
          state.dialNum = 1;
          state.dialDen = 1;
          state.dialPow = 0;
          state.hadWrongOnCurrentTerm = false;
          state.termStartTime = Date.now();
          state.feedback = { type: 'success', text: tr.subGood(formatPolyText(state.currentRem)) };
        }
        render();
      };

      if (colsToAnimate.length === 0) {
        finishSub();
        return;
      }

      colsToAnimate.forEach((colPow, i) => {
        const id = setTimeout(() => {
          state.subAnimCol = colPow;
          render();
        }, i * 190);
        animTimers.push(id);
      });

      const doneId = setTimeout(finishSub, colsToAnimate.length * 190 + 180);
      animTimers.push(doneId);
    }

    function nextShield() {
      if (state.isPractice) {
        // In practice mode, advance to next ranked shield if available or replay
        state.isPractice = false;
      }
      if (state.shieldIndex >= TOTAL_SHIELDS - 1) {
        finishRun('victory');
        return;
      }
      state.shieldIndex += 1;
      loadShield(state.shieldIndex);
      render();
    }

    // ============================================================
    // Custom Polynomial Modals (Edit Dividend / Edit Divisor)
    // ============================================================
    function polyToDescInts(poly, targetDeg) {
      const arr = [];
      for (let p = targetDeg; p >= 0; p--) {
        const c = poly[p] || frac(0);
        arr.push(Math.round(c.n / c.d));
      }
      return arr;
    }

    function openPolyModal(target) {
      if (target === 'dividend') {
        const deg = Math.max(1, polyDegree(state.dividend));
        state.modal = {
          target: 'dividend',
          degree: deg,
          coeffs: polyToDescInts(state.dividend, deg)
        };
      } else {
        // Edit divisor shows columns from current dividend degree down to constant
        const deg = Math.max(1, polyDegree(state.dividend));
        state.modal = {
          target: 'divisor',
          degree: deg,
          coeffs: polyToDescInts(state.divisor, deg)
        };
      }
      render();
    }

    function getModalValidation() {
      const m = state.modal;
      const tr = t();
      const candidate = fromInts(m.coeffs);
      const candDeg = polyDegree(candidate);

      if (m.target === 'dividend') {
        if (candDeg < 0) return { ok: false, msg: tr.modalErrZeroDvd, poly: candidate };
        if (polyDegree(state.divisor) > candDeg) {
          return { ok: false, msg: tr.modalErrDeg, poly: candidate };
        }
        return { ok: true, msg: tr.modalReady, poly: candidate };
      } else {
        if (candDeg < 0) return { ok: false, msg: tr.modalErrZeroDiv, poly: candidate };
        if (candDeg === 0) return { ok: false, msg: tr.modalErrConstDiv, poly: candidate };
        if (candDeg > polyDegree(state.dividend)) {
          return { ok: false, msg: tr.modalErrDeg, poly: candidate };
        }
        return { ok: true, msg: tr.modalReady, poly: candidate };
      }
    }

    function adjustModalDegree(delta) {
      if (!state.modal || state.modal.target !== 'dividend') return;
      const nextDeg = Math.max(0, Math.min(5, state.modal.degree + delta));
      if (nextDeg === state.modal.degree) return;
      const old = state.modal.coeffs;
      const next = [];
      for (let i = 0; i <= nextDeg; i++) {
        const fromEnd = nextDeg - i;
        const oldIdx = old.length - 1 - fromEnd;
        if (oldIdx >= 0 && oldIdx < old.length) {
          next.push(old[oldIdx]);
        } else {
          next.push(i === 0 ? 1 : 0);
        }
      }
      state.modal.degree = nextDeg;
      state.modal.coeffs = next;
      render();
    }

    function adjustModalCoeff(idx, delta) {
      if (!state.modal) return;
      const cur = state.modal.coeffs[idx] || 0;
      state.modal.coeffs[idx] = Math.max(-20, Math.min(20, cur + delta));
      render();
    }

    function resetModalToOriginal() {
      if (!state.modal) return;
      if (state.modal.target === 'dividend') {
        const orig = state.originalPair.dividend;
        const deg = Math.max(1, polyDegree(orig));
        state.modal.degree = deg;
        state.modal.coeffs = polyToDescInts(orig, deg);
      } else {
        const orig = state.originalPair.divisor;
        const deg = Math.max(1, polyDegree(state.dividend));
        state.modal.degree = deg;
        state.modal.coeffs = polyToDescInts(orig, deg);
      }
      render();
    }

    function applyPolyModal() {
      if (!state.modal) return;
      const check = getModalValidation();
      if (!check.ok) return;

      const nextDiv = state.modal.target === 'dividend' ? check.poly : state.dividend;
      const nextDvr = state.modal.target === 'divisor' ? check.poly : state.divisor;

      state.isPractice = true;
      state.modal = null;
      loadShield(state.shieldIndex, { dividend: nextDiv, divisor: nextDvr }, true);
      render();
    }

    // ============================================================
    // Keyboard Controls
    // ============================================================
    function onKeyDown(e) {
      if (!state.activeView || state.showStart || state.showEnd || state.modal) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (state.phase === 'quotient') {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          adjustDial('num', 1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          adjustDial('num', -1);
        } else if (e.key === 'PageUp') {
          e.preventDefault();
          adjustDial('den', 1);
        } else if (e.key === 'PageDown') {
          e.preventDefault();
          adjustDial('den', -1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          adjustDial('pow', 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          adjustDial('pow', -1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          lockQuotientTerm();
        }
      } else if (state.phase === 'subtract' && e.key === 'Enter') {
        e.preventDefault();
        executeSubtraction();
      } else if (state.phase === 'cleared' && e.key === 'Enter') {
        e.preventDefault();
        nextShield();
      }
    }

    document.addEventListener('keydown', onKeyDown);

    // ============================================================
    // Render Board (Vertical Long Division Grid)
    // ============================================================
    function renderBoardHTML() {
      const tr = t();
      const maxDeg = Math.max(1, polyDegree(state.dividend));
      const numCols = maxDeg + 1;
      const gridStyle = `grid-template-columns: minmax(110px, auto) repeat(${numCols}, minmax(58px, 1fr));`;
      const cells = [];

      // Row 1: Quotient row
      cells.push(`<div class="pd-cell label">${tr.quotientRow}</div>`);
      for (let p = maxDeg; p >= 0; p--) {
        const locked = state.quotientMap[p];
        if (locked && !fIsZero(locked)) {
          const isFirst = !Object.keys(state.quotientMap).some(
            (k) => Number(k) > p && !fIsZero(state.quotientMap[k])
          );
          const finalCls = state.phase === 'cleared' ? ' final-q' : '';
          cells.push(
            `<div class="pd-cell quotient-done${finalCls}">${formatTermHTML(locked, p, { showPlus: !isFirst })}</div>`
          );
        } else if ((state.phase === 'quotient' || state.phase === 'dying') && state.dialPow === p) {
          const preview = formatTermHTML(frac(state.dialNum, state.dialDen), p, { showPlus: false });
          cells.push(`<div class="pd-cell quotient-preview">${preview}</div>`);
        } else {
          cells.push(`<div class="pd-cell"></div>`);
        }
      }

      // Row 2: Divisor ) Dividend
      const activeLeadDeg =
        state.steps.length === 0 && (state.phase === 'quotient' || state.phase === 'dying')
          ? polyDegree(state.currentRem)
          : -99;
      const isTopRowOld = state.steps.length > 0;

      cells.push(`<div class="pd-cell divisor">${formatPolyHTML(state.divisor)}</div>`);
      for (let p = maxDeg; p >= 0; p--) {
        const c = state.dividend[p] || frac(0);
        const isFirst = p === maxDeg;
        const isZero = fIsZero(c);
        const txt = isZero ? '0' : formatTermHTML(c, p, { showPlus: !isFirst });
        const cls = ['pd-cell', 'dividend-top'];
        if (isZero) cls.push('zero-tile');
        if (isTopRowOld) cls.push('old-row');
        if (p === activeLeadDeg) cls.push('active-lead');
        if (state.steps.length === 0 && state.subAnimCol === p) cls.push('sub-animating');
        cells.push(`<div class="${cls.join(' ')}">${txt}</div>`);
      }

      // Completed steps
      state.steps.forEach((step, idx) => {
        const isLastStep = idx === state.steps.length - 1;
        const prodDeg = polyDegree(step.productPoly);
        const remDeg = polyDegree(step.resultRem);

        // Subtraction row (missing divisor terms leave empty cells!)
        cells.push(`<div class="pd-cell label minus-lbl">−</div>`);
        for (let p = maxDeg; p >= 0; p--) {
          const c = step.productPoly[p] || frac(0);
          if (p <= prodDeg && p >= step.qPower && !fIsZero(c)) {
            const isFirst = p === prodDeg;
            const txt = formatTermHTML(c, p, { showPlus: !isFirst });
            cells.push(`<div class="pd-cell sub-row spent">${txt}</div>`);
          } else {
            cells.push(`<div class="pd-cell"></div>`);
          }
        }

        // Rule line
        cells.push(`<div></div>`);
        cells.push(`<div class="pd-rule-line" style="grid-column: 2 / span ${numCols};"></div>`);

        // Result remainder row
        const isFinalRem = isLastStep && state.phase === 'cleared';
        const isRowOld = !isLastStep;
        cells.push(
          `<div class="pd-cell label ${isFinalRem ? 'rem-lbl' : ''}">${isFinalRem ? tr.remainderRow : ''}</div>`
        );

        const highlightLead =
          isLastStep && (state.phase === 'quotient' || state.phase === 'dying') ? remDeg : -99;

        for (let p = maxDeg; p >= 0; p--) {
          const c = step.resultRem[p] || frac(0);
          if (remDeg < 0) {
            if (p === 0) {
              const cls = ['pd-cell', isFinalRem ? 'rem-final zero-tile' : 'rem-row zero-tile'];
              cells.push(`<div class="${cls.join(' ')}">0</div>`);
            } else {
              cells.push(`<div class="pd-cell"></div>`);
            }
          } else if (p <= remDeg) {
            const isFirst = p === remDeg;
            const isZero = fIsZero(c);
            const txt = isZero ? '0' : formatTermHTML(c, p, { showPlus: !isFirst });
            const cls = ['pd-cell', isFinalRem ? 'rem-final' : 'rem-row'];
            if (isZero) cls.push('zero-tile');
            if (isRowOld) cls.push('old-row');
            if (p === highlightLead) cls.push('active-lead');
            if (isLastStep && state.subAnimCol === p) cls.push('sub-animating');
            cells.push(`<div class="${cls.join(' ')}">${txt}</div>`);
          } else {
            cells.push(`<div class="pd-cell"></div>`);
          }
        }
      });

      // Pending subtraction preview row
      if ((state.phase === 'subtract' || state.phase === 'sub-anim') && state.pendingSub) {
        const prod = state.pendingSub.productPoly;
        const prodDeg = polyDegree(prod);
        cells.push(`<div class="pd-cell label minus-lbl">−</div>`);
        for (let p = maxDeg; p >= 0; p--) {
          const c = prod[p] || frac(0);
          if (p <= prodDeg && p >= state.pendingSub.qPower && !fIsZero(c)) {
            const isFirst = p === prodDeg;
            const txt = formatTermHTML(c, p, { showPlus: !isFirst });
            const animCls = state.subAnimCol === p ? ' sub-animating' : '';
            cells.push(`<div class="pd-cell sub-row-active${animCls}">${txt}</div>`);
          } else {
            cells.push(`<div class="pd-cell"></div>`);
          }
        }
      }

      return `<div class="pd-grid" style="${gridStyle}">${cells.join('')}</div>`;
    }

    // ============================================================
    // Render Left Control Card
    // ============================================================
    function renderControlCardHTML() {
      const tr = t();
      const toastHTML = state.toast
        ? `<div class="pd-float-toast ${state.toast.kind}" data-id="${state.toast.id}">${state.toast.text}</div>`
        : '';

      if (state.phase === 'quotient' || state.phase === 'dying') {
        const leadDeg = polyDegree(state.currentRem);
        const divDeg = polyDegree(state.divisor);
        const leadTerm = formatTermHTML(state.currentRem[leadDeg], leadDeg);
        const divLeadTerm = formatTermHTML(state.divisor[divDeg], divDeg);
        const userTerm = formatTermHTML(frac(state.dialNum, state.dialDen), state.dialPow);
        const disabledAttr = state.phase === 'dying' ? 'disabled' : '';

        return `
          <div class="pd-control-card">
            ${toastHTML}
            <p class="pd-prompt">${tr.promptQuotient}</p>
            <div class="pd-eq-preview">
              <div class="pd-eq-box amber">${leadTerm}</div>
              <span class="pd-eq-op">÷</span>
              <div class="pd-eq-box">${divLeadTerm}</div>
              <span class="pd-eq-op">=</span>
              <div class="pd-eq-box amber">${userTerm}</div>
            </div>

            <div class="pd-dials-grid">
              <div class="pd-dial">
                <span class="pd-dial-label">${tr.num}</span>
                <div class="pd-dial-row">
                  <button class="pd-dial-btn" data-dial="num" data-delta="-1" type="button" ${disabledAttr}>−</button>
                  <div class="pd-dial-val">
                    <span class="pd-dial-ring" style="transform: rotate(${state.dialNum * 30}deg);"></span>
                    ${state.dialNum}
                  </div>
                  <button class="pd-dial-btn" data-dial="num" data-delta="1" type="button" ${disabledAttr}>+</button>
                </div>
              </div>

              <div class="pd-dial">
                <span class="pd-dial-label">${tr.den}</span>
                <div class="pd-dial-row">
                  <button class="pd-dial-btn" data-dial="den" data-delta="-1" type="button" ${disabledAttr}>−</button>
                  <div class="pd-dial-val">
                    <span class="pd-dial-ring" style="transform: rotate(${state.dialDen * 30}deg);"></span>
                    ${state.dialDen}
                  </div>
                  <button class="pd-dial-btn" data-dial="den" data-delta="1" type="button" ${disabledAttr}>+</button>
                </div>
              </div>

              <div class="pd-dial">
                <span class="pd-dial-label">${tr.pow}</span>
                <div class="pd-dial-row">
                  <button class="pd-dial-btn" data-dial="pow" data-delta="-1" type="button" ${disabledAttr}>−</button>
                  <div class="pd-dial-val">
                    <span class="pd-dial-ring" style="transform: rotate(${state.dialPow * 30}deg);"></span>
                    ${state.dialPow}
                  </div>
                  <button class="pd-dial-btn" data-dial="pow" data-delta="1" type="button" ${disabledAttr}>+</button>
                </div>
              </div>

              <button class="pd-action-btn amber" data-action="lock" type="button" ${disabledAttr}>${tr.lockBtn}</button>
            </div>
          </div>
        `;
      }

      if ((state.phase === 'subtract' || state.phase === 'sub-anim') && state.pendingSub) {
        const qTermHTML = formatTermHTML(state.pendingSub.qCoeff, state.pendingSub.qPower);
        const divHTML = formatPolyHTML(state.divisor);
        const isAnim = state.phase === 'sub-anim';

        return `
          <div class="pd-control-card">
            ${toastHTML}
            <p class="pd-prompt">${tr.promptSubtract}</p>
            <div class="pd-sub-product">
              ${qTermHTML} × (${divHTML})
            </div>
            <button class="pd-action-btn emerald" data-action="subtract" type="button" ${isAnim ? 'disabled' : ''}>
              ${isAnim ? tr.subAnimating : tr.subBtn}
            </button>
          </div>
        `;
      }

      // Shield Cleared
      const qPoly = quotientMapToPoly(state.quotientMap, polyDegree(state.dividend));
      const isLast = !state.isPractice && state.shieldIndex >= TOTAL_SHIELDS - 1;

      return `
        <div class="pd-control-card">
          ${toastHTML}
          <div class="pd-cleared-box">
            <div class="pd-cleared-title">✓ ${tr.coreUnlocked}</div>
            <div class="pd-cleared-formula">
              <span style="color: var(--text-muted);">${tr.resQuotient}：</span>
              <strong style="color: var(--amber);">${formatPolyHTML(qPoly)}</strong>
            </div>
            <div class="pd-cleared-formula">
              <span style="color: var(--text-muted);">${tr.resRemainder}：</span>
              <strong style="color: var(--emerald);">${formatPolyHTML(state.currentRem)}</strong>
            </div>
          </div>
          <button class="pd-action-btn emerald" data-action="next" type="button">
            ${isLast ? tr.viewResults : tr.nextShield}
          </button>
        </div>
      `;
    }

    // ============================================================
    // Overlays: Start Screen, End Screen + Leaderboard, Custom Modals
    // ============================================================
    function renderStartOverlayHTML() {
      if (!state.showStart) return '';
      const tr = t();
      return `
        <div class="pd-overlay">
          <div class="pd-overlay-card">
            <div class="pd-overlay-kicker">${tr.kicker}</div>
            <h2>${tr.title}</h2>
            <p class="pd-overlay-sub">${tr.startDesc}</p>

            <div class="pd-rule-chips">
              <span class="pd-rule-chip">6<em class="pd-var">x</em><sup class="pd-sup">3</sup> ÷ 2<em class="pd-var">x</em> = 3<em class="pd-var">x</em><sup class="pd-sup">2</sup></span>
              <span class="pd-rule-chip">5<em class="pd-var">x</em> − 2<em class="pd-var">x</em> = 3<em class="pd-var">x</em></span>
            </div>

            <div class="pd-option-row">
              <span class="pd-option-label">${tr.modeLabel}</span>
              <div class="pd-seg">
                <button class="pd-seg-btn ${state.mode === 'fixed' ? 'active' : ''}" data-set-mode="fixed" type="button">${tr.fixed}</button>
                <button class="pd-seg-btn ${state.mode === 'random' ? 'active' : ''}" data-set-mode="random" type="button">${tr.random}</button>
              </div>
            </div>

            <div class="pd-option-row">
              <span class="pd-option-label">${tr.langLabel}</span>
              <div class="pd-seg">
                <button class="pd-seg-btn ${state.lang === 'zh' ? 'active' : ''}" data-set-lang="zh" type="button">中文</button>
                <button class="pd-seg-btn ${state.lang === 'en' ? 'active' : ''}" data-set-lang="en" type="button">English</button>
              </div>
            </div>

            <button class="pd-action-btn amber" data-action="start" type="button" style="margin-top: 10px;">
              ${tr.startBtn}
            </button>
          </div>
        </div>
      `;
    }

    function renderEndOverlayHTML() {
      if (!state.showEnd) return '';
      const tr = t();
      const acc = state.termsTotal > 0
        ? Math.round((state.termsFirstTry / state.termsTotal) * 100)
        : 0;
      const isWin = state.endReason === 'victory';

      const lbItems = state.leaderboard.length
        ? state.leaderboard
            .map(
              (item, idx) => `
              <li class="pd-lb-item">
                <span>#${idx + 1} · ${item.mode === 'fixed' ? tr.fixed : tr.random} · ${item.shields}/${TOTAL_SHIELDS} · ${item.acc}%</span>
                <strong>${item.score}</strong>
              </li>
            `
            )
            .join('')
        : `<li class="pd-lb-item" style="justify-content:center; color: var(--text-muted);">${tr.noRecords}</li>`;

      return `
        <div class="pd-overlay">
          <div class="pd-overlay-card">
            <div class="pd-overlay-kicker" style="color: ${isWin ? 'var(--emerald)' : 'var(--red)'};">
              ${isWin ? 'MISSION COMPLETE' : 'SYSTEM SHUTDOWN'}
            </div>
            <h2 style="color: ${isWin ? 'var(--emerald)' : 'var(--red)'};">
              ${isWin ? tr.endVictoryTitle : tr.endOutTitle}
            </h2>

            <div class="pd-end-stats">
              <div class="pd-end-stat">
                <span>${tr.finalScore}</span>
                <strong style="color: var(--amber);">${state.score}</strong>
              </div>
              <div class="pd-end-stat">
                <span>${tr.shieldsBroken}</span>
                <strong>${state.shieldsBroken}/${TOTAL_SHIELDS}</strong>
              </div>
              <div class="pd-end-stat">
                <span>${tr.firstTryRate}</span>
                <strong style="color: var(--cyan);">${acc}%</strong>
              </div>
            </div>

            <p class="pd-best-line">${state.bestNote}</p>

            <div class="pd-modal-actions">
              <button class="btn-primary" data-action="restart" type="button">${tr.playAgain}</button>
              <button class="btn-secondary" data-action="open-menu" type="button">${tr.changeSettings}</button>
            </div>

            <div class="pd-lb-box">
              <div class="pd-lb-head">
                <span>🏆 ${tr.leaderboard}</span>
                <button class="pd-lb-clear" data-action="clear-lb" type="button">${tr.clearRecords}</button>
              </div>
              <ul class="pd-lb-list">${lbItems}</ul>
            </div>
          </div>
        </div>
      `;
    }

    function renderModalHTML() {
      if (!state.modal) return '';
      const tr = t();
      const m = state.modal;
      const check = getModalValidation();

      const fields = [];
      for (let i = 0; i <= m.degree; i++) {
        const p = m.degree - i;
        const lbl = p === 0 ? tr.modalConst : varPowHTML(p);
        fields.push(`
          <div class="pd-knob-col">
            <label>${lbl}</label>
            <button class="pd-dial-btn" data-modal-coeff="${i}" data-delta="1" type="button">+</button>
            <span class="pd-knob-val">${m.coeffs[i]}</span>
            <button class="pd-dial-btn" data-modal-coeff="${i}" data-delta="-1" type="button">−</button>
          </div>
        `);
      }

      return `
        <div class="pd-overlay">
          <div class="pd-overlay-card">
            <h2>${m.target === 'dividend' ? tr.modalDividendTitle : tr.modalDivisorTitle}</h2>
            <div class="pd-modal-preview">${formatPolyHTML(check.poly)}</div>

            ${
              m.target === 'dividend'
                ? `
                  <div class="pd-option-row">
                    <span class="pd-option-label">${tr.modalMaxPow}</span>
                    <div class="pd-dial-row">
                      <button class="pd-dial-btn" data-modal-deg-delta="-1" type="button">−</button>
                      <span class="pd-knob-val">${m.degree}</span>
                      <button class="pd-dial-btn" data-modal-deg-delta="1" type="button">+</button>
                    </div>
                  </div>
                `
                : ''
            }

            <div class="pd-modal-coeffs">${fields.join('')}</div>

            <p class="pd-modal-status ${check.ok ? 'ok' : 'err'}">${check.msg}</p>

            <div class="pd-modal-actions">
              <button class="btn-ghost" data-action="modal-reset" type="button">${tr.modalReset}</button>
              <button class="btn-secondary" data-action="modal-cancel" type="button">${tr.modalCancel}</button>
              <button class="btn-primary" data-action="modal-apply" type="button" ${check.ok ? '' : 'disabled'}>
                ${tr.modalApply}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // ============================================================
    // Main Render
    // ============================================================
    function render() {
      const tr = t();

      const kbdText =
        state.phase === 'subtract' || state.phase === 'sub-anim'
          ? tr.kbdSubtract
          : state.phase === 'cleared'
            ? tr.kbdContinue
            : tr.kbdQuotient;

      const coresHTML = Array.from({ length: MAX_CORES }, (_, i) => {
        const lost = i >= state.cores;
        return `
          <span class="pd-core-hex ${lost ? 'lost' : ''}" aria-label="Energy Core">
            <svg width="22" height="24" viewBox="0 0 20 22" fill="none">
              <polygon points="10,1 19,6 19,16 10,21 1,16 1,6" stroke="currentColor" stroke-width="2" fill="rgba(79,216,255,0.2)"/>
              <circle cx="10" cy="11" r="3" fill="currentColor"/>
            </svg>
          </span>
        `;
      }).join('');

      container.innerHTML = `
        <div class="pd-hud">
          <div class="pd-hud-left">
            <span class="pd-stat">${tr.score} <strong>${state.score}</strong></span>
            <span class="pd-stat">${tr.shield} <strong>${Math.min(state.shieldIndex + 1, TOTAL_SHIELDS)}/${TOTAL_SHIELDS}</strong></span>
            ${state.isPractice ? `<span class="pd-mode-badge">${tr.practiceBadge}</span>` : ''}
            <span class="pd-kbd-legend">${kbdText}</span>
          </div>
          <div class="pd-hud-right">
            <div class="pd-cores" title="${state.lang === 'zh' ? '能量核心' : 'Energy Cores'}">${coresHTML}</div>
            ${
              state.isPractice
                ? `<button class="pd-hud-btn" data-action="back-ranked" type="button">${tr.backRanked}</button>`
                : ''
            }
            <button class="pd-hud-btn" data-action="open-menu" type="button">${tr.menu}</button>
          </div>
        </div>

        <div class="pd-body">
          <div class="pd-left">
            ${renderControlCardHTML()}

            <div class="pd-poly-rows">
              <div class="pd-poly-row">
                <div class="pd-poly-readout">
                  <span>${tr.dividendLabel}</span>
                  <span class="expr">${formatPolyHTML(state.dividend)}</span>
                </div>
                <button class="pd-edit-btn" data-action="edit-dividend" type="button">${tr.editDividend}</button>
              </div>
              <div class="pd-poly-row">
                <div class="pd-poly-readout">
                  <span>${state.isPractice ? tr.divisorPracticeLabel : tr.divisorLabel}</span>
                  <span class="expr">${formatPolyHTML(state.divisor)}</span>
                </div>
                <button class="pd-edit-btn" data-action="edit-divisor" type="button">${tr.editDivisor}</button>
              </div>
            </div>
          </div>

          <div class="pd-right">
            <div class="pd-board">
              ${renderBoardHTML()}
            </div>
            <div class="pd-feedback ${state.feedback.type}">
              ${state.feedback.text}
            </div>
          </div>
        </div>

        ${renderStartOverlayHTML()}
        ${renderEndOverlayHTML()}
        ${renderModalHTML()}
      `;
    }

    // Event delegation
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;

      if (btn.dataset.dial) {
        adjustDial(btn.dataset.dial, Number(btn.dataset.delta));
        return;
      }

      if (btn.dataset.setMode) {
        state.mode = btn.dataset.setMode;
        render();
        return;
      }

      if (btn.dataset.setLang) {
        state.lang = btn.dataset.setLang;
        state.feedback = { type: 'info', text: t().initFeedback };
        render();
        return;
      }

      if (btn.dataset.modalDegDelta) {
        adjustModalDegree(Number(btn.dataset.modalDegDelta));
        return;
      }

      if (btn.dataset.modalCoeff !== undefined) {
        adjustModalCoeff(Number(btn.dataset.modalCoeff), Number(btn.dataset.delta));
        return;
      }

      switch (btn.dataset.action) {
        case 'start':
        case 'restart':
          startNewRun();
          break;
        case 'lock':
          lockQuotientTerm();
          break;
        case 'subtract':
          executeSubtraction();
          break;
        case 'next':
          nextShield();
          break;
        case 'open-menu':
          clearTimers();
          state.showEnd = false;
          state.showStart = true;
          render();
          break;
        case 'back-ranked':
          startNewRun();
          break;
        case 'edit-dividend':
          openPolyModal('dividend');
          break;
        case 'edit-divisor':
          openPolyModal('divisor');
          break;
        case 'modal-reset':
          resetModalToOriginal();
          break;
        case 'modal-cancel':
          state.modal = null;
          render();
          break;
        case 'modal-apply':
          applyPolyModal();
          break;
        case 'clear-lb':
          clearLeaderboard();
          state.leaderboard = [];
          render();
          break;
      }
    });

    render();

    return {
      setActive(flag) {
        state.activeView = Boolean(flag);
      }
    };
  }

  global.PolynomialDemolitionGame = { mount };
})(window);
