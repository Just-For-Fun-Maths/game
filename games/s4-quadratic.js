(function (global) {
  'use strict';

  const STORAGE_KEY_BEST = 'jffm_s4_quad_best_v1';

  // ============================================================
  // Offline Procedural Audio
  // ============================================================
  let audioCtx = null;
  function playSfx(kind, muted) {
    if (muted) return;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const tone = (f, t0, d, type = 'sine', v = 0.06) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, now + t0);
        g.gain.setValueAtTime(v, now + t0);
        g.gain.exponentialRampToValueAtTime(0.0008, now + t0 + d);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now + t0);
        o.stop(now + t0 + d + 0.02);
      };
      if (kind === 'ok') { tone(523, 0, 0.1, 'triangle', 0.07); tone(659, 0.08, 0.14, 'triangle', 0.07); }
      else if (kind === 'bad') { tone(230, 0, 0.14, 'sawtooth', 0.05); tone(180, 0.12, 0.18, 'sawtooth', 0.05); }
      else if (kind === 'clear') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.08)); }
    } catch (_) {}
  }

  // ============================================================
  // Math Formatting Helpers (HTML with stacked fractions & radicals)
  // ============================================================
  const X = '<i class="qd-v">x</i>';
  const X2 = '<i class="qd-v">x</i><sup>2</sup>';

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function fracHTML(num, den) {
    if (den < 0) { num = -num; den = -den; }
    const g = gcd(num, den);
    num /= g;
    den /= g;
    if (den === 1) return num < 0 ? `−${Math.abs(num)}` : String(num);
    const sign = num < 0 ? '−' : '';
    return `${sign}<span class="qd-frac"><span class="num">${Math.abs(num)}</span><span class="den">${den}</span></span>`;
  }

  function radHTML(inner) {
    return `<span class="qd-rad">√<span class="qd-rad-in">${inner}</span></span>`;
  }

  function fmtSignedTerm(coeff, varStr, isFirst) {
    if (coeff === 0) return '';
    const abs = Math.abs(coeff);
    const sign = coeff < 0 ? (isFirst ? '−' : ' − ') : (isFirst ? '' : ' + ');
    if (!varStr) return `${sign}${abs}`;
    return `${sign}${abs === 1 ? '' : abs}${varStr}`;
  }

  function fmtQuad(a, b, c) {
    let s = '';
    if (a !== 0) s += fmtSignedTerm(a, X2, true);
    if (b !== 0) s += fmtSignedTerm(b, X, s === '');
    if (c !== 0) s += fmtSignedTerm(c, '', s === '');
    return s || '0';
  }

  function fmtLin(a, b) {
    let s = '';
    if (a !== 0) s += fmtSignedTerm(a, X, true);
    if (b !== 0) s += fmtSignedTerm(b, '', s === '');
    return s || '0';
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function simplifySqrt(n) {
    let out = 1;
    let rem = n;
    for (let d = 2; d * d <= rem; d++) {
      while (rem % (d * d) === 0) {
        out *= d;
        rem /= d * d;
      }
    }
    return { out, rem };
  }

  // ============================================================
  // I18N Labels & Method Names
  // ============================================================
  const I18N = {
    zh: {
      title: '二次方程拆解師',
      startSub: '先選策略，再把正確步驟與做法放進配對槽',
      startBtn: '開始煉成',
      langSwitch: 'English',
      menuTitle: '目錄：選擇題型',
      menuNote: '以上 6 種題型為練習（不計分，每次 4 題）；只有綜合挑戰計分。',
      mixedTitle: '綜合挑戰',
      mixedSub: '設有三個難度，只有綜合挑戰計分',
      homeBtn: '回首頁',
      backMenu: '返回目錄',
      diffTitle: '綜合挑戰：選擇難度',
      diffRules: '每題起初 100 分，每秒扣 1 分，答對加 10 分，答錯扣 5 分，全部零失誤額外加 100 分。',
      diffs: [
        { id: 'easy', name: '簡單', count: 4, desc: '4 題：提取公因式、十字相乘（首項為 1）' },
        { id: 'normal', name: '正常', count: 5, desc: '5 題：全題型（不含化簡根式答案）' },
        { id: 'hard', name: '困難', count: 6, desc: '6 題：全題型（含分數與根式答案）' }
      ],
      types: [
        { id: 1, name: '提取公因式', ex: `2${X2} = 6${X}` },
        { id: 2, name: '十字相乘（首項為 1）', ex: `${X2} = 5${X} − 6` },
        { id: 3, name: '十字相乘（首項不為 1）', ex: `3${X2} + 5${X} − 2 = 0` },
        { id: 4, name: '完全平方與開平方', ex: `${X2} − 6${X} + 9 = 16` },
        { id: 5, name: '展開再因式分解', ex: `(${X} + 1)(${X} − 2) = 4` },
        { id: 6, name: '二次公式', ex: `${X2} + 4${X} − 1 = 0` }
      ],
      qLabel: (i, tot) => `第 ${i} / ${tot} 題`,
      thisQ: '本題',
      totalScore: '總分',
      stratPrompt: '下一步最佳策略是？',
      stratSub: '觀察方程的結構，揀選最合適的一步。',
      stratRight: '對了，這才是最合適的策略。現在配對這一步的「步驟」與「做法」。',
      matchPrompt: '把卡片拖進上方配對槽，或直接點按卡片',
      slotStep: '步驟',
      slotReason: '做法',
      verifyBtn: '驗證',
      exprPoolTitle: '步驟卡',
      reasonPoolTitle: '做法卡',
      verifyOk: (r) => `驗證成功！做法：${r}`,
      clearTitle: '法陣啟動！',
      clearScored: (pts, sec) => `本題得 ${pts} 分，已計入總分（用時 ${sec} 秒）`,
      clearPractice: (sec) => `練習題不計分（用時 ${sec} 秒）`,
      nextQ: '下一題 →',
      finishBtn: '完成煉成 →',
      endTitle: '煉成完成',
      stratAcc: '策略首選正確',
      matchAcc: '配對首次正確',
      perfectBonus: '零失誤完美煉成！額外獎勵 +100 分！',
      bestFirst: '第一次煉成紀錄！',
      bestLine: (b) => `歷史最高分：${b} 分`,
      playAgain: '再玩一次',
      menuBtn: '目錄',
      orWord: '或',
      andWord: '且',
      // Methods
      mEqProp: '等式性質',
      mFactorCommon: '提取公因式',
      mCross: '十字相乘法',
      mZeroProd: '零乘積性質',
      mSolveLin: '解一次方程',
      mPerfSq: '完全平方公式',
      mSqrt: '開平方',
      mExpand: '展開括號',
      mQuadForm: '二次公式',
      mDisc: '計算根號內的值',
      mSimpSurd: '化簡根式'
    },
    en: {
      title: 'Equation Decoder',
      startSub: 'Choose the strategy, then match the step and method.',
      startBtn: 'Start Forging',
      langSwitch: '中文',
      menuTitle: 'Menu: Choose a Question Type',
      menuNote: 'The 6 types above are unscored practice (4 questions each). Only Mixed Challenge is scored.',
      mixedTitle: 'Mixed Challenge',
      mixedSub: 'Three difficulty levels. Only Mixed Challenge is scored.',
      homeBtn: 'Home',
      backMenu: 'Back to Menu',
      diffTitle: 'Mixed Challenge: Choose Difficulty',
      diffRules: 'Start at 100 pts per Q, −1 pt/s, +10 correct, −5 wrong, +100 bonus for zero mistakes.',
      diffs: [
        { id: 'easy', name: 'Easy', count: 4, desc: '4 Qs: common factor, cross-multiplication (a = 1)' },
        { id: 'normal', name: 'Normal', count: 5, desc: '5 Qs: all types (no surd simplification)' },
        { id: 'hard', name: 'Hard', count: 6, desc: '6 Qs: all types (includes fractions & surds)' }
      ],
      types: [
        { id: 1, name: 'Common factor', ex: `2${X2} = 6${X}` },
        { id: 2, name: 'Cross-method (a = 1)', ex: `${X2} = 5${X} − 6` },
        { id: 3, name: 'Cross-method (a ≠ 1)', ex: `3${X2} + 5${X} − 2 = 0` },
        { id: 4, name: 'Perfect square & sqrt', ex: `${X2} − 6${X} + 9 = 16` },
        { id: 5, name: 'Expand, then factorise', ex: `(${X} + 1)(${X} − 2) = 4` },
        { id: 6, name: 'Quadratic formula', ex: `${X2} + 4${X} − 1 = 0` }
      ],
      qLabel: (i, tot) => `Q ${i} / ${tot}`,
      thisQ: 'This Q',
      totalScore: 'Total',
      stratPrompt: 'What is the best next strategy?',
      stratSub: 'Inspect the structure of the equation and choose the best next move.',
      stratRight: 'Spot on! Now match the resulting step and method.',
      matchPrompt: 'Drag cards into the slots above, or click a card to place it.',
      slotStep: 'Step',
      slotReason: 'Method',
      verifyBtn: 'Verify',
      exprPoolTitle: 'Step Cards',
      reasonPoolTitle: 'Method Cards',
      verifyOk: (r) => `Verified! Method: ${r}`,
      clearTitle: 'Circle Activated!',
      clearScored: (pts, sec) => `Earned ${pts} pts (Time: ${sec}s)`,
      clearPractice: (sec) => `Practice mode — unscored (Time: ${sec}s)`,
      nextQ: 'Next Question →',
      finishBtn: 'Finish →',
      endTitle: 'Forging Complete',
      stratAcc: 'Strategy 1st Try',
      matchAcc: 'Match 1st Try',
      perfectBonus: 'Flawless run! +100 bonus points!',
      bestFirst: 'First mission completed!',
      bestLine: (b) => `Best score: ${b}`,
      playAgain: 'Play Again',
      menuBtn: 'Menu',
      orWord: 'or',
      andWord: 'and',
      mEqProp: 'Properties of equality',
      mFactorCommon: 'Take out common factor',
      mCross: 'Cross-multiplication',
      mZeroProd: 'Zero product property',
      mSolveLin: 'Solve linear equations',
      mPerfSq: 'Perfect square identity',
      mSqrt: 'Take square roots',
      mExpand: 'Expand brackets',
      mQuadForm: 'Quadratic formula',
      mDisc: 'Evaluate discriminant',
      mSimpSurd: 'Simplify surd'
    }
  };

  // ============================================================
  // 6 Mathematically Consistent S4 Quadratic Question Generators
  // ============================================================
  function buildQuestion(typeId, lang) {
    const tr = I18N[lang];
    const OR = ` ${tr.orWord} `;
    const AND = ` ${tr.andWord} `;

    // TYPE 1: Common Factor (a x^2 = k x -> a x^2 - k x = 0 -> a x(x - r) = 0)
    if (typeId === 1) {
      const a = pick([2, 3, 4, 5, 6]);
      const r = pick([-7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7]);
      const rhsCoeff = a * r; // a x^2 = rhsCoeff x -> a x^2 - rhsCoeff x = 0 -> a x (x - r) = 0
      const startEq = `${a}${X2} = ${fmtLin(rhsCoeff, 0)}`;
      const stdEq = `${fmtQuad(a, -rhsCoeff, 0)} = 0`;
      const factEq = `${a}${X}(${fmtLin(1, -r)}) = 0`;
      const splitEq = `${a}${X} = 0${OR}${fmtLin(1, -r)} = 0`;
      const finalEq = `${X} = 0${OR}${X} = ${r < 0 ? `−${Math.abs(r)}` : r}`;

      return {
        startEq,
        finalRoots: finalEq,
        steps: [
          {
            strat: {
              correct: lang === 'zh' ? '移項使右方為零' : 'Move terms so RHS = 0',
              options: shuffle([
                { text: lang === 'zh' ? '移項使右方為零' : 'Move terms so RHS = 0', ok: true },
                {
                  text: lang === 'zh' ? '兩邊同除以 x' : 'Divide both sides by x',
                  ok: false,
                  err: lang === 'zh' ? '除以 x 會失去 x = 0 這個根，x 可能等於 0，不能隨便除。' : 'Dividing by x loses the root x = 0!'
                },
                {
                  text: lang === 'zh' ? '兩邊直接開平方' : 'Take square root directly',
                  ok: false,
                  err: lang === 'zh' ? '右方含有未知數 x，不能直接開平方。' : 'RHS contains x; cannot take square root directly.'
                },
                {
                  text: lang === 'zh' ? '運用二次公式' : 'Use quadratic formula',
                  ok: false,
                  err: lang === 'zh' ? '先移項令右方為 0，且本題直接提取公因式更快。' : 'Move terms to one side first; factoring is much cleaner.'
                }
              ])
            },
            exprs: shuffle([
              { html: stdEq, ok: true },
              { html: `${fmtQuad(a, rhsCoeff, 0)} = 0`, ok: false, err: lang === 'zh' ? '移項時必須變號！' : 'Remember to flip the sign when moving terms!' },
              { html: `${a}${X} = ${rhsCoeff}`, ok: false, err: lang === 'zh' ? '不能兩邊同除以 x，會漏掉 x = 0。' : 'Do not divide by x; you lose x = 0.' }
            ]),
            reasons: shuffle([
              { text: tr.mEqProp, ok: true },
              { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? '「零乘積性質」解釋不了移項這一步。' : 'Zero product property does not apply to rearranging.' },
              { text: tr.mExpand, ok: false, err: lang === 'zh' ? '這裡沒有括號需要展開。' : 'There are no brackets to expand here.' }
            ]),
            nextEq: stdEq,
            reasonTag: tr.mEqProp
          },
          {
            strat: {
              correct: tr.mFactorCommon,
              options: shuffle([
                { text: tr.mFactorCommon, ok: true },
                { text: tr.mCross, ok: false, err: lang === 'zh' ? '缺少常數項時，直接提取公因式最合適。' : 'With no constant term, factor out the common factor directly.' },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方，不能直接開平方。' : 'LHS is not a perfect square.' },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '已經是展開形式，下一步應因式分解。' : 'Already expanded; factorise next.' }
              ])
            },
            exprs: shuffle([
              { html: factEq, ok: true },
              { html: `${a}${X}(${fmtLin(1, -rhsCoeff)}) = 0`, ok: false, err: lang === 'zh' ? `提取 ${a}x 後，常數項也要除以 ${a}！` : `Divide the second term by ${a} when factoring out ${a}x!` },
              { html: `${a}${X}(${fmtLin(1, r)}) = 0`, ok: false, err: lang === 'zh' ? '檢查括號內的正負號。' : 'Check the sign inside the bracket.' }
            ]),
            reasons: shuffle([
              { text: tr.mFactorCommon, ok: true },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '這一步是提取公因式，不是十字相乘。' : 'This step extracts a common factor.' },
              { text: tr.mPerfSq, ok: false, err: lang === 'zh' ? '這不是完全平方公式。' : 'Not a perfect square identity.' }
            ]),
            nextEq: factEq,
            reasonTag: tr.mFactorCommon
          },
          {
            strat: {
              correct: lang === 'zh' ? '應用零乘積性質' : 'Apply zero product property',
              options: shuffle([
                { text: lang === 'zh' ? '應用零乘積性質' : 'Apply zero product property', ok: true },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '展開會退回上一步！' : 'Expanding undoes your factoring!' },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '兩因式相乘為 0，應用零乘積性質。' : 'Use zero product property when a product equals 0.' },
                { text: tr.mQuadForm, ok: false, err: lang === 'zh' ? '已經完成因式分解，無需再用二次公式。' : 'Already factorised; no need for the formula.' }
              ])
            },
            exprs: shuffle([
              { html: splitEq, ok: true },
              { html: `${a}${X} = 0${AND}${fmtLin(1, -r)} = 0`, ok: false, err: lang === 'zh' ? '乘積為 0 只需「其中一個」因式為 0，應用「或」不是「且」。' : 'Use "or" (not "and") for the zero product property.' },
              { html: `${a}${X} = 1${OR}${fmtLin(1, -r)} = 0`, ok: false, err: lang === 'zh' ? '每個因式都應等於 0。' : 'Each factor must be set equal to 0.' }
            ]),
            reasons: shuffle([
              { text: tr.mZeroProd, ok: true },
              { text: tr.mEqProp, ok: false, err: lang === 'zh' ? '把乘積拆成兩個等於 0 的方程是「零乘積性質」。' : 'Splitting a zero product uses the zero product property.' },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '因式分解已完成，這一步是零乘積性質。' : 'Factoring is already done.' }
            ]),
            nextEq: splitEq,
            reasonTag: tr.mZeroProd
          },
          {
            strat: null, // auto-skip to match
            exprs: shuffle([
              { html: finalEq, ok: true },
              { html: `${X} = 0${OR}${X} = ${-r < 0 ? `−${Math.abs(r)}` : -r}`, ok: false, err: lang === 'zh' ? '移項解一次方程時要變號！' : 'Flip the sign when solving the linear equation!' },
              { html: `${X} = ${a}${OR}${X} = ${r < 0 ? `−${Math.abs(r)}` : r}`, ok: false, err: lang === 'zh' ? `${a}x = 0 的解是 x = 0。` : `${a}x = 0 gives x = 0.` }
            ]),
            reasons: shuffle([
              { text: tr.mSolveLin, ok: true },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '這一步是解一次方程。' : 'This step solves the linear equations.' },
              { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '這裡沒有開平方。' : 'No square root is taken here.' }
            ]),
            nextEq: finalEq,
            reasonTag: tr.mSolveLin
          }
        ]
      };
    }

    // TYPE 2: Cross-multiplication (a = 1), e.g. x^2 = -bx - c
    if (typeId === 2) {
      const r1 = pick([-8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7]);
      let r2 = pick([-8, -6, -5, -4, -3, -2, 1, 2, 3, 4, 5, 6]);
      if (r2 === r1) r2 = -r1;
      const b = -(r1 + r2);
      const c = r1 * r2;
      const startEq = `${X2} = ${fmtLin(-b, -c)}`;
      const stdEq = `${fmtQuad(1, b, c)} = 0`;
      const factEq = `(${fmtLin(1, -r1)})(${fmtLin(1, -r2)}) = 0`;
      const finalEq = `${X} = ${r1 < 0 ? `−${Math.abs(r1)}` : r1}${OR}${X} = ${r2 < 0 ? `−${Math.abs(r2)}` : r2}`;

      return {
        startEq,
        finalRoots: finalEq,
        steps: [
          {
            strat: {
              correct: lang === 'zh' ? '移項使右方為零' : 'Move terms so RHS = 0',
              options: shuffle([
                { text: lang === 'zh' ? '移項使右方為零' : 'Move terms so RHS = 0', ok: true },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '右方含有未知數 x，不能直接開平方。' : 'RHS has x; cannot take square root.' },
                { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? '右方不是 0，不能使用零乘積性質。' : 'RHS is not 0 yet.' },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '先移項化為標準式 ax² + bx + c = 0。' : 'Rearrange into standard form first.' }
              ])
            },
            exprs: shuffle([
              { html: stdEq, ok: true },
              { html: `${fmtQuad(1, -b, c)} = 0`, ok: false, err: lang === 'zh' ? '檢查一次項移項後的正負號。' : 'Check the sign of the x term after moving.' },
              { html: `${fmtQuad(1, b, -c)} = 0`, ok: false, err: lang === 'zh' ? '檢查常數項移項後的正負號。' : 'Check the sign of the constant term.' }
            ]),
            reasons: shuffle([
              { text: tr.mEqProp, ok: true },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '這一步是移項（等式性質）。' : 'Rearranging uses properties of equality.' },
              { text: tr.mExpand, ok: false, err: lang === 'zh' ? '這裡沒有展開括號。' : 'No brackets expanded.' }
            ]),
            nextEq: stdEq,
            reasonTag: tr.mEqProp
          },
          {
            strat: {
              correct: tr.mCross,
              options: shuffle([
                { text: tr.mCross, ok: true },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '三項沒有公因式可提。' : 'No common factor across all 3 terms.' },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方。' : 'LHS is not a perfect square.' },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '方程已展開，應進行因式分解。' : 'Already expanded; factorise next.' }
              ])
            },
            exprs: shuffle([
              { html: factEq, ok: true },
              { html: `(${fmtLin(1, r1)})(${fmtLin(1, r2)}) = 0`, ok: false, err: lang === 'zh' ? '展開檢查一次項係數的正負號！' : 'Check the middle term sign when expanding!' },
              { html: `(${fmtLin(1, -r1)})(${fmtLin(1, r2)}) = 0`, ok: false, err: lang === 'zh' ? '兩常數相乘必須等於常數項！' : 'Product of constants must match the constant term!' }
            ]),
            reasons: shuffle([
              { text: tr.mCross, ok: true },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '這是十字相乘法。' : 'This uses cross-multiplication.' },
              { text: tr.mPerfSq, ok: false, err: lang === 'zh' ? '兩個因式不相同，不是完全平方。' : 'Factors are distinct, not a perfect square.' }
            ]),
            nextEq: factEq,
            reasonTag: tr.mCross
          },
          {
            strat: null,
            exprs: shuffle([
              { html: finalEq, ok: true },
              { html: `${X} = ${-r1 < 0 ? `−${Math.abs(r1)}` : -r1}${OR}${X} = ${-r2 < 0 ? `−${Math.abs(r2)}` : -r2}`, ok: false, err: lang === 'zh' ? '由 (x − r) = 0 解得 x = r，記得變號！' : '(x − r) = 0 gives x = r; check your signs!' },
              { html: `${X} = ${r1 < 0 ? `−${Math.abs(r1)}` : r1}${AND}${X} = ${r2 < 0 ? `−${Math.abs(r2)}` : r2}`, ok: false, err: lang === 'zh' ? '應使用「或」而不是「且」。' : 'Use "or", not "and".' }
            ]),
            reasons: shuffle([
              { text: tr.mZeroProd, ok: true },
              { text: tr.mExpand, ok: false, err: lang === 'zh' ? '由因式乘積為 0 得解是「零乘積性質」。' : 'Getting roots from factors uses zero product property.' },
              { text: tr.mQuadForm, ok: false, err: lang === 'zh' ? '這裡沒有用二次公式。' : 'Quadratic formula was not used.' }
            ]),
            nextEq: finalEq,
            reasonTag: tr.mZeroProd
          }
        ]
      };
    }

    // TYPE 3: Cross-multiplication (a != 1) -> (x - r)(p x + q) = 0
    if (typeId === 3) {
      const p = pick([2, 3, 4, 5]);
      const q = pick([-5, -3, -2, -1, 1, 2, 3, 5].filter((v) => gcd(Math.abs(v), p) === 1));
      const r = pick([-4, -3, -2, -1, 1, 2, 3, 4]);
      const a = p;
      const b = q - p * r;
      const c = -q * r;
      const startEq = `${fmtQuad(a, b, c)} = 0`;
      const factEq = `(${fmtLin(1, -r)})(${fmtLin(p, q)}) = 0`;
      const fracRoot = fracHTML(-q, p);
      const finalEq = `${X} = ${r < 0 ? `−${Math.abs(r)}` : r}${OR}${X} = ${fracRoot}`;

      return {
        startEq,
        finalRoots: finalEq,
        steps: [
          {
            strat: {
              correct: tr.mCross,
              options: shuffle([
                { text: tr.mCross, ok: true },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '三項沒有公因式。' : 'No common factor.' },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方。' : 'LHS is not a perfect square.' },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '已是標準展開式。' : 'Already in standard form.' }
              ])
            },
            exprs: shuffle([
              { html: factEq, ok: true },
              { html: `(${fmtLin(1, r)})(${fmtLin(p, -q)}) = 0`, ok: false, err: lang === 'zh' ? '十字相乘後的一次項符號相反了！' : 'Middle term sign is flipped!' },
              { html: `(${fmtLin(p, -r)})(${fmtLin(1, q)}) = 0`, ok: false, err: lang === 'zh' ? '交叉相乘的和不符合一次項係數。' : 'Cross-products do not sum to the middle coefficient.' }
            ]),
            reasons: shuffle([
              { text: tr.mCross, ok: true },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '這一步是十字相乘法。' : 'This uses cross-multiplication.' },
              { text: tr.mQuadForm, ok: false, err: lang === 'zh' ? '這一步沒有使用二次公式。' : 'Not using quadratic formula.' }
            ]),
            nextEq: factEq,
            reasonTag: tr.mCross
          },
          {
            strat: null,
            exprs: shuffle([
              { html: finalEq, ok: true },
              {
                html: `${X} = ${r < 0 ? `−${Math.abs(r)}` : r}${OR}${X} = ${-q < 0 ? `−${Math.abs(q)}` : -q}`,
                ok: false,
                err: lang === 'zh' ? `含係數的因式還要除以 ${p}：${fmtLin(p, q)} = 0 得 x = ${fracRoot}。` : `Remember to divide by ${p}!`
              },
              {
                html: `${X} = ${-r < 0 ? `−${Math.abs(r)}` : -r}${OR}${X} = ${fracHTML(q, p)}`,
                ok: false,
                err: lang === 'zh' ? '兩個根的符號都弄反了！' : 'Both root signs are flipped!'
              }
            ]),
            reasons: shuffle([
              { text: tr.mZeroProd, ok: true },
              { text: tr.mEqProp, ok: false, err: lang === 'zh' ? '由因式乘積為 0 得根是「零乘積性質」。' : 'Uses the zero product property.' },
              { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '這裡沒有開平方。' : 'No square root taken.' }
            ]),
            nextEq: finalEq,
            reasonTag: tr.mZeroProd
          }
        ]
      };
    }

    // TYPE 4: Perfect Square & Square Root: x^2 + 2hx + h^2 = k^2
    if (typeId === 4) {
      const h = pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
      const k = pick([2, 3, 4, 5, 6, 7]);
      const k2 = k * k;
      const startEq = `${fmtQuad(1, 2 * h, h * h)} = ${k2}`;
      const sqEq = `(${fmtLin(1, h)})<sup>2</sup> = ${k2}`;
      const rootEq = `${fmtLin(1, h)} = ±${k}`;
      const r1 = -h + k;
      const r2 = -h - k;
      const finalEq = `${X} = ${r1 < 0 ? `−${Math.abs(r1)}` : r1}${OR}${X} = ${r2 < 0 ? `−${Math.abs(r2)}` : r2}`;

      return {
        startEq,
        finalRoots: finalEq,
        steps: [
          {
            strat: {
              correct: lang === 'zh' ? '用完全平方公式化簡左方' : 'Rewrite LHS as a perfect square',
              options: shuffle([
                { text: lang === 'zh' ? '用完全平方公式化簡左方' : 'Rewrite LHS as a perfect square', ok: true },
                { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? `右方是 ${k2} 不是 0，不能用零乘積性質。` : `RHS is ${k2}, not 0.` },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '左方三項沒有公因式。' : 'No common factor on LHS.' },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '左方已是展開形式。' : 'LHS is already expanded.' }
              ])
            },
            exprs: shuffle([
              { html: sqEq, ok: true },
              { html: `(${fmtLin(1, -h)})<sup>2</sup> = ${k2}`, ok: false, err: lang === 'zh' ? '檢查完全平方內一次項的符號！' : 'Check the sign inside the square!' },
              { html: `(${fmtLin(1, h * 2)})<sup>2</sup> = ${k2}`, ok: false, err: lang === 'zh' ? '括號內常數應是一次項係數的一半。' : 'Constant inside should be half the middle coefficient.' }
            ]),
            reasons: shuffle([
              { text: tr.mPerfSq, ok: true },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '這是完全平方公式。' : 'Uses the perfect square identity.' },
              { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '這一步還沒開平方，是先寫成完全平方。' : 'Not taking square root yet.' }
            ]),
            nextEq: sqEq,
            reasonTag: tr.mPerfSq
          },
          {
            strat: {
              correct: lang === 'zh' ? '兩邊開平方' : 'Take square roots of both sides',
              options: shuffle([
                { text: lang === 'zh' ? '兩邊開平方' : 'Take square roots of both sides', ok: true },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '展開會退回第一步！' : 'Expanding undoes step 1!' },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '已寫成平方等於常數，直接開平方最快。' : 'Square equals a constant — take square roots!' },
                { text: tr.mQuadForm, ok: false, err: lang === 'zh' ? '直接開平方比二次公式更簡潔。' : 'Taking square roots is much faster here.' }
              ])
            },
            exprs: shuffle([
              { html: rootEq, ok: true },
              { html: `${fmtLin(1, h)} = ${k}`, ok: false, err: lang === 'zh' ? '開平方漏了「±」號！負數的平方也是正數。' : 'Missing ± sign when taking square roots!' },
              { html: `${fmtLin(1, h)} = ±${k2}`, ok: false, err: lang === 'zh' ? `右方 ${k2} 也要開平方得 ${k}！` : `Remember √${k2} = ${k}!` }
            ]),
            reasons: shuffle([
              { text: tr.mSqrt, ok: true },
              { text: tr.mPerfSq, ok: false, err: lang === 'zh' ? '這一步是兩邊「開平方」。' : 'This step takes square roots.' },
              { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? '這不是零乘積性質。' : 'Not zero product property.' }
            ]),
            nextEq: rootEq,
            reasonTag: tr.mSqrt
          },
          {
            strat: null,
            exprs: shuffle([
              { html: finalEq, ok: true },
              { html: `${X} = ${h + k}${OR}${X} = ${h - k}`, ok: false, err: lang === 'zh' ? '移項時忘記變號了！' : 'Remember to flip the sign when isolating x!' },
              { html: `${X} = ${r1 < 0 ? `−${Math.abs(r1)}` : r1}`, ok: false, err: lang === 'zh' ? '± 會產生兩個解！' : '± gives two solutions!' }
            ]),
            reasons: shuffle([
              { text: tr.mSolveLin, ok: true },
              { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '這一步是解一次方程。' : 'This step solves the linear equations.' },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '這裡沒有用十字相乘。' : 'No cross-multiplication here.' }
            ]),
            nextEq: finalEq,
            reasonTag: tr.mSolveLin
          }
        ]
      };
    }

    // TYPE 5: Expand then factorise: (x + m)(x + n) = rhs -> (x - r1)(x - r2) = 0
    if (typeId === 5) {
      const presets = [
        { m: 1, n: -2, rhs: 4, r1: 3, r2: -2 },     // x^2 - x - 2 = 4 -> x^2 - x - 6 = 0
        { m: -5, n: 3, rhs: -7, r1: 4, r2: -2 },    // x^2 - 2x - 15 = -7 -> x^2 - 2x - 8 = 0
        { m: 2, n: -3, rhs: 6, r1: 4, r2: -3 },     // x^2 - x - 6 = 6 -> x^2 - x - 12 = 0
        { m: -1, n: -4, rhs: 10, r1: 6, r2: -1 },   // x^2 - 5x + 4 = 10 -> x^2 - 5x - 6 = 0
        { m: 3, n: 1, rhs: 15, r1: 2, r2: -6 },     // x^2 + 4x + 3 = 15 -> x^2 + 4x - 12 = 0
        { m: -2, n: 4, rhs: -5, r1: 1, r2: -3 }     // x^2 + 2x - 8 = -5 -> x^2 + 2x - 3 = 0
      ];
      const p = pick(presets);
      const b = p.m + p.n;
      const cExp = p.m * p.n;
      const cStd = cExp - p.rhs;
      const startEq = `(${fmtLin(1, p.m)})(${fmtLin(1, p.n)}) = ${p.rhs < 0 ? `−${Math.abs(p.rhs)}` : p.rhs}`;
      const expEq = `${fmtQuad(1, b, cExp)} = ${p.rhs < 0 ? `−${Math.abs(p.rhs)}` : p.rhs}`;
      const stdEq = `${fmtQuad(1, b, cStd)} = 0`;
      const factEq = `(${fmtLin(1, -p.r1)})(${fmtLin(1, -p.r2)}) = 0`;
      const finalEq = `${X} = ${p.r1 < 0 ? `−${Math.abs(p.r1)}` : p.r1}${OR}${X} = ${p.r2 < 0 ? `−${Math.abs(p.r2)}` : p.r2}`;

      return {
        startEq,
        finalRoots: finalEq,
        steps: [
          {
            strat: {
              correct: tr.mExpand,
              options: shuffle([
                { text: tr.mExpand, ok: true },
                {
                  text: lang === 'zh' ? '應用零乘積性質' : 'Apply zero product property',
                  ok: false,
                  err: lang === 'zh' ? `常見陷阱！右方是 ${p.rhs} 不是 0，不能說括號內的某個因式 = ${p.rhs}。` : `Classic trap! RHS is ${p.rhs}, not 0 — you cannot set factors equal to ${p.rhs}!`
                },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方，不能開平方。' : 'LHS is not a perfect square.' },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '右方不是 0，必須先展開括號再移項。' : 'Expand brackets first so you can bring RHS over.' }
              ])
            },
            exprs: shuffle([
              { html: expEq, ok: true },
              { html: `${fmtQuad(1, b, -cExp)} = ${p.rhs < 0 ? `−${Math.abs(p.rhs)}` : p.rhs}`, ok: false, err: lang === 'zh' ? '展開後的常數項符號有誤！' : 'Check the sign of the constant term after expanding.' },
              { html: `${fmtQuad(1, -b, cExp)} = ${p.rhs < 0 ? `−${Math.abs(p.rhs)}` : p.rhs}`, ok: false, err: lang === 'zh' ? '展開後的一次項符號有誤！' : 'Check the sign of the x term after expanding.' }
            ]),
            reasons: shuffle([
              { text: tr.mExpand, ok: true },
              { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? '右方不是 0，這一步是展開括號。' : 'This step expands the brackets.' },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '我們正在展開，而不是因式分解。' : 'We are expanding, not factorising.' }
            ]),
            nextEq: expEq,
            reasonTag: tr.mExpand
          },
          {
            strat: null,
            exprs: shuffle([
              { html: stdEq, ok: true },
              { html: `${fmtQuad(1, b, cExp + p.rhs)} = 0`, ok: false, err: lang === 'zh' ? '移項時忘記變號！' : 'Flip the sign when moving the constant to LHS!' },
              { html: `${fmtQuad(1, b, cExp)} = 0`, ok: false, err: lang === 'zh' ? '別忘了把右方的常數移到左方！' : 'Do not drop the RHS constant!' }
            ]),
            reasons: shuffle([
              { text: tr.mEqProp, ok: true },
              { text: tr.mExpand, ok: false, err: lang === 'zh' ? '移項使右方為 0 是「等式性質」。' : 'Moving terms uses properties of equality.' },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '還沒做因式分解。' : 'Not factorising yet.' }
            ]),
            nextEq: stdEq,
            reasonTag: tr.mEqProp
          },
          {
            strat: {
              correct: tr.mCross,
              options: shuffle([
                { text: tr.mCross, ok: true },
                { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '三項沒有公因式。' : 'No common factor.' },
                { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方。' : 'LHS is not a perfect square.' },
                { text: tr.mExpand, ok: false, err: lang === 'zh' ? '已經是展開標準式。' : 'Already expanded.' }
              ])
            },
            exprs: shuffle([
              { html: factEq, ok: true },
              { html: `(${fmtLin(1, p.r1)})(${fmtLin(1, p.r2)}) = 0`, ok: false, err: lang === 'zh' ? '檢查一次項係數符號！' : 'Check the middle term sign!' },
              { html: `(${fmtLin(1, p.m)})(${fmtLin(1, p.n)}) = 0`, ok: false, err: lang === 'zh' ? '常數項已改變，不能沿用原來的括號！' : 'Constant changed — cannot reuse original brackets!' }
            ]),
            reasons: shuffle([
              { text: tr.mCross, ok: true },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '這是十字相乘法。' : 'Uses cross-multiplication.' },
              { text: tr.mPerfSq, ok: false, err: lang === 'zh' ? '這不是完全平方。' : 'Not a perfect square.' }
            ]),
            nextEq: factEq,
            reasonTag: tr.mCross
          },
          {
            strat: null,
            exprs: shuffle([
              { html: finalEq, ok: true },
              { html: `${X} = ${-p.r1 < 0 ? `−${Math.abs(p.r1)}` : -p.r1}${OR}${X} = ${-p.r2 < 0 ? `−${Math.abs(p.r2)}` : -p.r2}`, ok: false, err: lang === 'zh' ? '解每個括號等於 0 時要變號！' : 'Check root signs!' },
              { html: `${X} = ${p.r1}${AND}${X} = ${p.r2}`, ok: false, err: lang === 'zh' ? '應用「或」不是「且」。' : 'Use "or", not "and".' }
            ]),
            reasons: shuffle([
              { text: tr.mZeroProd, ok: true },
              { text: tr.mExpand, ok: false, err: lang === 'zh' ? '這是零乘積性質。' : 'Uses zero product property.' },
              { text: tr.mQuadForm, ok: false, err: lang === 'zh' ? '這裡沒有用二次公式。' : 'No quadratic formula used.' }
            ]),
            nextEq: finalEq,
            reasonTag: tr.mZeroProd
          }
        ]
      };
    }

    // TYPE 6: Quadratic Formula (100% mathematically consistent surd/fraction simplification!)
    const qPresets = [
      { a: 1, b: 4, c: -1 },   // Δ = 20 = 4*5 -> -2 ± √5
      { a: 1, b: -6, c: 2 },   // Δ = 28 = 4*7 -> 3 ± √7
      { a: 1, b: 2, c: -5 },   // Δ = 24 = 4*6 -> -1 ± √6
      { a: 2, b: -8, c: 2 },   // Δ = 48 = 16*3 -> 2 ± √3
      { a: 1, b: -4, c: -2 },  // Δ = 24 = 4*6 -> 2 ± √6
      { a: 2, b: 6, c: 1 }     // Δ = 28 = 4*7 -> (-3 ± √7)/2
    ];
    const qp = pick(qPresets);
    const { a, b, c } = qp;
    const negB = -b;
    const disc = b * b - 4 * a * c;
    const twoA = 2 * a;
    const { out, rem } = simplifySqrt(disc);
    const g = gcd(gcd(Math.abs(negB), out), twoA);
    const sNegB = negB / g;
    const sOut = out / g;
    const sDen = twoA / g;
    const surdPart = sOut === 1 ? radHTML(rem) : `${sOut}${radHTML(rem)}`;
    const simplifiedAns =
      sDen === 1
        ? `${X} = ${sNegB < 0 ? `−${Math.abs(sNegB)}` : sNegB} ± ${surdPart}`
        : `${X} = <span class="qd-frac"><span class="num">${sNegB < 0 ? `−${Math.abs(sNegB)}` : sNegB} ± ${surdPart}</span><span class="den">${sDen}</span></span>`;

    const wrongAns1 =
      sDen === 1
        ? `${X} = ${-sNegB < 0 ? `−${Math.abs(sNegB)}` : -sNegB} ± ${surdPart}`
        : `${X} = <span class="qd-frac"><span class="num">${-sNegB < 0 ? `−${Math.abs(sNegB)}` : -sNegB} ± ${surdPart}</span><span class="den">${sDen}</span></span>`;
    const wrongAns2 = `${X} = ${sNegB < 0 ? `−${Math.abs(sNegB)}` : sNegB} ± ${radHTML(disc)}`;

    const bParen = b < 0 ? `(−${Math.abs(b)})` : `${b}`;
    const cParen = c < 0 ? `(−${Math.abs(c)})` : `(${c})`;
    const step1Good = `${X} = <span class="qd-frac"><span class="num">${negB < 0 ? `−${Math.abs(negB)}` : negB} ± ${radHTML(`${bParen}<sup>2</sup> − 4(${a})${cParen}`)}</span><span class="den">2(${a})</span></span>`;
    const step1Bad1 = `${X} = <span class="qd-frac"><span class="num">${b < 0 ? `−${Math.abs(b)}` : b} ± ${radHTML(`${bParen}<sup>2</sup> − 4(${a})${cParen}`)}</span><span class="den">2(${a})</span></span>`;
    const step1Bad2 = `${X} = <span class="qd-frac"><span class="num">${negB < 0 ? `−${Math.abs(negB)}` : negB} ± ${radHTML(`${bParen}<sup>2</sup> + 4(${a})${cParen}`)}</span><span class="den">2(${a})</span></span>`;

    const step2Good = `${X} = <span class="qd-frac"><span class="num">${negB < 0 ? `−${Math.abs(negB)}` : negB} ± ${radHTML(disc)}</span><span class="den">${twoA}</span></span>`;
    const step2Bad1 = `${X} = <span class="qd-frac"><span class="num">${negB < 0 ? `−${Math.abs(negB)}` : negB} ± ${radHTML(Math.abs(b * b + 4 * a * c))}</span><span class="den">${twoA}</span></span>`;
    const step2Bad2 = `${X} = <span class="qd-frac"><span class="num">${negB < 0 ? `−${Math.abs(negB)}` : negB} ± ${radHTML(disc)}</span><span class="den">${a}</span></span>`;

    const startEq = `${fmtQuad(a, b, c)} = 0`;

    return {
      startEq,
      finalRoots: simplifiedAns,
      steps: [
        {
          strat: {
            correct: lang === 'zh' ? '運用二次公式' : 'Use the quadratic formula',
            options: shuffle([
              { text: lang === 'zh' ? '運用二次公式' : 'Use the quadratic formula', ok: true },
              { text: tr.mCross, ok: false, err: lang === 'zh' ? '判別式不是完全平方數，無法整數十字相乘。' : 'Discriminant is not a perfect square; cannot factor over integers.' },
              { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '三項無法直接提取未知數公因式。' : 'Cannot factor out x across all 3 terms.' },
              { text: tr.mSqrt, ok: false, err: lang === 'zh' ? '左方不是完全平方。' : 'LHS is not a perfect square.' }
            ])
          },
          exprs: shuffle([
            { html: step1Good, ok: true },
            { html: step1Bad1, ok: false, err: lang === 'zh' ? '公式分子首項是 −b，注意負負得正！' : 'Numerator starts with −b; check the sign!' },
            { html: step1Bad2, ok: false, err: lang === 'zh' ? '根號內是 b² − 4ac，不是 + 4ac！' : 'Inside the root is b² − 4ac, not + 4ac!' }
          ]),
          reasons: shuffle([
            { text: tr.mQuadForm, ok: true },
            { text: tr.mCross, ok: false, err: lang === 'zh' ? '這一步代入了「二次公式」。' : 'This substitutes into the quadratic formula.' },
            { text: tr.mPerfSq, ok: false, err: lang === 'zh' ? '這不是完全平方公式。' : 'Not the perfect square identity.' }
          ]),
          nextEq: step1Good,
          reasonTag: tr.mQuadForm
        },
        {
          strat: null,
          exprs: shuffle([
            { html: step2Good, ok: true },
            { html: step2Bad1, ok: false, err: lang === 'zh' ? `再算一次根號內：${b}² − 4(${a})(${c}) = ${disc}。` : `Recompute b² − 4ac = ${disc}.` },
            { html: step2Bad2, ok: false, err: lang === 'zh' ? `分母是 2a = ${twoA}，不是 a！` : `Denominator is 2a = ${twoA}, not a!` }
          ]),
          reasons: shuffle([
            { text: tr.mDisc, ok: true },
            { text: tr.mSimpSurd, ok: false, err: lang === 'zh' ? '這一步先計算根號內的數值。' : 'First evaluate inside the square root.' },
            { text: tr.mZeroProd, ok: false, err: lang === 'zh' ? '這不是零乘積性質。' : 'Not zero product property.' }
          ]),
          nextEq: step2Good,
          reasonTag: tr.mDisc
        },
        {
          strat: null,
          exprs: shuffle([
            { html: simplifiedAns, ok: true },
            { html: wrongAns1, ok: false, err: lang === 'zh' ? '分子常數項的正負號出錯了！' : 'Check the sign of the first term!' },
            { html: wrongAns2, ok: false, err: lang === 'zh' ? `√${disc} 可以提出平方因子化簡，再與分母 ${twoA} 約分！` : `Simplify √${disc} and divide both terms by ${g}!` }
          ]),
          reasons: shuffle([
            { text: tr.mSimpSurd, ok: true },
            { text: tr.mExpand, ok: false, err: lang === 'zh' ? '這一步是「化簡根式」。' : 'This step simplifies the surd.' },
            { text: tr.mFactorCommon, ok: false, err: lang === 'zh' ? '這一步是化簡根式與約分。' : 'This simplifies the surd.' }
          ]),
          nextEq: simplifiedAns,
          reasonTag: tr.mSimpSurd
        }
      ]
    };
  }

  // ============================================================
  // Game Mount Factory
  // ============================================================
  function mount(container) {
    const state = {
      screen: 'start', // 'start' | 'menu' | 'diff' | 'play' | 'end'
      lang: 'zh',
      muted: false,
      isScored: false,
      difficulty: 'easy',
      practiceType: 1,
      queueTypes: [],
      qIdx: 0,
      question: null,
      stepIdx: 0,
      phase: 'strat', // 'strat' | 'match' | 'clear'
      history: [],
      currentEq: '',
      wrongStrats: new Set(),
      slotExpr: null,
      slotReason: null,
      msg: { type: 'info', text: '' },
      qScore: 100,
      totalScore: 0,
      qStartMs: 0,
      qElapsedSec: 0,
      hadMistakeRun: false,
      hadWrongStratStep: false,
      hadWrongMatchStep: false,
      stratFirstOk: 0,
      stratTotal: 0,
      matchFirstOk: 0,
      matchTotal: 0,
      dragPayload: null
    };

    let timerHandle = null;

    function stopTimer() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function t() {
      return I18N[state.lang];
    }

    function startQuestion(idx) {
      stopTimer();
      state.qIdx = idx;
      const typeId = state.queueTypes[idx];
      state.question = buildQuestion(typeId, state.lang);
      state.stepIdx = 0;
      state.history = [];
      state.currentEq = state.question.startEq;
      state.qScore = 100;
      state.qStartMs = Date.now();
      state.qElapsedSec = 0;
      enterStep(0);

      if (state.isScored) {
        timerHandle = setInterval(() => {
          if (state.screen !== 'play' || state.phase === 'clear') return;
          state.qElapsedSec = Math.floor((Date.now() - state.qStartMs) / 1000);
          state.qScore = Math.max(0, state.qScore - 1);
          const qEl = container.querySelector('.qd-hud-q-val');
          if (qEl) {
            qEl.textContent = String(state.qScore);
            qEl.classList.toggle('low', state.qScore <= 30);
          }
        }, 1000);
      }
      render();
    }

    function enterStep(idx) {
      state.stepIdx = idx;
      const step = state.question.steps[idx];
      state.wrongStrats = new Set();
      state.slotExpr = null;
      state.slotReason = null;
      state.hadWrongStratStep = false;
      state.hadWrongMatchStep = false;
      if (step.strat) {
        state.phase = 'strat';
        state.msg = { type: 'info', text: t().stratSub };
      } else {
        state.phase = 'match';
        state.msg = { type: 'info', text: t().matchPrompt };
      }
    }

    function startPractice(typeId) {
      state.isScored = false;
      state.practiceType = typeId;
      state.queueTypes = [typeId, typeId, typeId, typeId];
      state.totalScore = 0;
      state.hadMistakeRun = false;
      state.stratFirstOk = 0;
      state.stratTotal = 0;
      state.matchFirstOk = 0;
      state.matchTotal = 0;
      state.screen = 'play';
      startQuestion(0);
    }

    function startMixed(diffId) {
      state.isScored = true;
      state.difficulty = diffId;
      if (diffId === 'easy') {
        state.queueTypes = shuffle([1, 1, 2, 2]);
      } else if (diffId === 'normal') {
        state.queueTypes = shuffle([1, 2, 3, 4, 5]);
      } else {
        state.queueTypes = shuffle([1, 2, 3, 4, 5, 6]);
      }
      state.totalScore = 0;
      state.hadMistakeRun = false;
      state.stratFirstOk = 0;
      state.stratTotal = 0;
      state.matchFirstOk = 0;
      state.matchTotal = 0;
      state.screen = 'play';
      startQuestion(0);
    }

    function chooseStrategy(optIdx) {
      if (state.phase !== 'strat') return;
      const step = state.question.steps[state.stepIdx];
      const opt = step.strat.options[optIdx];
      if (!opt || state.wrongStrats.has(optIdx)) return;

      if (opt.ok) {
        state.stratTotal += 1;
        if (!state.hadWrongStratStep) state.stratFirstOk += 1;
        if (state.isScored) state.qScore += 10;
        state.phase = 'match';
        state.msg = { type: 'good', text: t().stratRight };
        playSfx('ok', state.muted);
      } else {
        state.wrongStrats.add(optIdx);
        state.hadWrongStratStep = true;
        state.hadMistakeRun = true;
        if (state.isScored) state.qScore = Math.max(0, state.qScore - 5);
        state.msg = { type: 'bad', text: opt.err };
        playSfx('bad', state.muted);
      }
      render();
    }

    function verifyMatch() {
      if (state.phase !== 'match' || state.slotExpr === null || state.slotReason === null) return;
      const step = state.question.steps[state.stepIdx];
      const eCard = step.exprs[state.slotExpr];
      const rCard = step.reasons[state.slotReason];

      if (eCard.ok && rCard.ok) {
        state.matchTotal += 1;
        if (!state.hadWrongMatchStep) state.matchFirstOk += 1;
        if (state.isScored) state.qScore += 10;

        state.history.push({ eq: state.currentEq, tag: step.reasonTag });
        state.currentEq = step.nextEq;
        state.msg = { type: 'good', text: t().verifyOk(step.reasonTag) };

        if (state.stepIdx >= state.question.steps.length - 1) {
          stopTimer();
          state.qElapsedSec = Math.max(1, Math.round((Date.now() - state.qStartMs) / 1000));
          if (state.isScored) state.totalScore += state.qScore;
          state.phase = 'clear';
          playSfx('clear', state.muted);
        } else {
          enterStep(state.stepIdx + 1);
          playSfx('ok', state.muted);
        }
      } else {
        state.hadWrongMatchStep = true;
        state.hadMistakeRun = true;
        if (state.isScored) state.qScore = Math.max(0, state.qScore - 5);
        const errs = [];
        if (!eCard.ok) {
          errs.push(eCard.err);
          state.slotExpr = null;
        }
        if (!rCard.ok) {
          errs.push(rCard.err);
          state.slotReason = null;
        }
        state.msg = { type: 'bad', text: errs.join(' ') };
        playSfx('bad', state.muted);
      }
      render();
    }

    function nextQuestion() {
      if (state.qIdx >= state.queueTypes.length - 1) {
        if (state.isScored && !state.hadMistakeRun) {
          state.totalScore += 100;
        }
        if (state.isScored) {
          try {
            const prev = Number(global.localStorage.getItem(STORAGE_KEY_BEST) || '0');
            if (state.totalScore > prev) {
              global.localStorage.setItem(STORAGE_KEY_BEST, String(state.totalScore));
            }
          } catch (_) {}
        }
        state.screen = 'end';
        render();
        return;
      }
      startQuestion(state.qIdx + 1);
    }

    // ============================================================
    // Render
    // ============================================================
    const SIGIL_SVG = `
      <svg class="qd-sigil" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="none" stroke="#f2c45a" stroke-width="2"/>
        <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(242,196,90,0.55)" stroke-width="1.5" stroke-dasharray="6 5"/>
        <polygon points="60,12 102,84 18,84" fill="none" stroke="#5fe0c8" stroke-width="1.8"/>
        <polygon points="60,108 18,36 102,36" fill="none" stroke="#5fe0c8" stroke-width="1.8"/>
        <text x="60" y="68" text-anchor="middle" fill="#f6ecd2" font-family="Times New Roman, serif" font-style="italic" font-size="30" font-weight="700">x</text>
      </svg>
    `;

    function render() {
      const tr = t();

      if (state.screen === 'start') {
        container.innerHTML = `
          <div class="qd-app qd-center">
            <button class="qd-lang-btn" data-qd-action="toggle-lang" type="button">${tr.langSwitch}</button>
            ${SIGIL_SVG}
            <h2 class="qd-title">${tr.title}</h2>
            <p class="qd-sub">${tr.startSub}</p>
            <button class="qd-btn gold big" data-qd-action="open-menu" type="button">${tr.startBtn}</button>
          </div>
        `;
        return;
      }

      if (state.screen === 'menu') {
        container.innerHTML = `
          <div class="qd-app qd-menu-screen">
            <div class="qd-menu-head">
              <h2>${tr.menuTitle}</h2>
              <button class="qd-lang-btn static" data-qd-action="toggle-lang" type="button">${tr.langSwitch}</button>
            </div>
            <div class="qd-type-grid">
              ${tr.types
                .map(
                  (tp) => `
                  <button class="qd-type-card" data-qd-practice="${tp.id}" type="button">
                    <strong>${tp.name}</strong>
                    <span class="qd-type-ex">${tp.ex}</span>
                  </button>
                `
                )
                .join('')}
            </div>
            <button class="qd-mixed-btn" data-qd-action="open-diff" type="button">
              <strong>✦ ${tr.mixedTitle}</strong>
              <span>${tr.mixedSub}</span>
            </button>
            <p class="qd-note">${tr.menuNote}</p>
            <div class="qd-menu-foot">
              <button class="qd-btn" data-qd-action="go-start" type="button">← ${tr.homeBtn}</button>
            </div>
          </div>
        `;
        return;
      }

      if (state.screen === 'diff') {
        container.innerHTML = `
          <div class="qd-app qd-menu-screen">
            <div class="qd-menu-head">
              <h2>${tr.diffTitle}</h2>
              <button class="qd-lang-btn static" data-qd-action="toggle-lang" type="button">${tr.langSwitch}</button>
            </div>
            <div class="qd-diff-grid">
              ${tr.diffs
                .map(
                  (d) => `
                  <button class="qd-type-card diff" data-qd-diff="${d.id}" type="button">
                    <strong>${d.name}</strong>
                    <span>${d.desc}</span>
                  </button>
                `
                )
                .join('')}
            </div>
            <p class="qd-note">${tr.diffRules}</p>
            <div class="qd-menu-foot">
              <button class="qd-btn" data-qd-action="open-menu" type="button">← ${tr.backMenu}</button>
              <button class="qd-btn" data-qd-action="go-start" type="button">${tr.homeBtn}</button>
            </div>
          </div>
        `;
        return;
      }

      if (state.screen === 'end') {
        const best = Number(global.localStorage.getItem(STORAGE_KEY_BEST) || state.totalScore);
        container.innerHTML = `
          <div class="qd-app qd-center">
            ${SIGIL_SVG}
            <h2 class="qd-title">${tr.endTitle}</h2>
            ${state.isScored ? `<div class="qd-end-score">${state.totalScore} <span>${state.lang === 'zh' ? '分' : 'pts'}</span></div>` : ''}
            ${state.isScored && !state.hadMistakeRun ? `<p class="qd-bonus-line">★ ${tr.perfectBonus}</p>` : ''}
            <div class="qd-end-stats">
              <div><span>${tr.stratAcc}</span><strong>${state.stratFirstOk} / ${state.stratTotal}</strong></div>
              <div><span>${tr.matchAcc}</span><strong>${state.matchFirstOk} / ${state.matchTotal}</strong></div>
            </div>
            ${state.isScored ? `<p class="qd-note">${tr.bestLine(best)}</p>` : ''}
            <div class="qd-menu-foot">
              <button class="qd-btn gold" data-qd-action="replay" type="button">${tr.playAgain}</button>
              <button class="qd-btn" data-qd-action="open-menu" type="button">${tr.menuBtn}</button>
              <button class="qd-btn" data-qd-action="go-start" type="button">${tr.homeBtn}</button>
            </div>
          </div>
        `;
        return;
      }

      // Play Screen
      const step = state.question.steps[state.stepIdx];
      const progPct = Math.round(
        ((state.qIdx + state.stepIdx / state.question.steps.length) / state.queueTypes.length) * 100
      );

      const historyHTML = state.history
        .map(
          (h) => `
          <div class="qd-hist-row">
            <span class="qd-hist-eq">${h.eq}</span>
            <span class="qd-hist-tag">${h.tag}</span>
          </div>
        `
        )
        .join('');

      let lowerPanelHTML = '';
      if (state.phase === 'strat') {
        lowerPanelHTML = `
          <div class="qd-panel">
            <div class="qd-panel-title">${tr.stratPrompt}</div>
            <div class="qd-strat-grid">
              ${step.strat.options
                .map((opt, idx) => {
                  const isWrong = state.wrongStrats.has(idx);
                  return `
                    <button class="qd-strat-btn ${isWrong ? 'wrong' : ''}" data-qd-strat="${idx}" type="button" ${isWrong ? 'disabled' : ''}>
                      ${opt.text}
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `;
      } else if (state.phase === 'match') {
        const exprSlotContent =
          state.slotExpr !== null ? step.exprs[state.slotExpr].html : `<span class="qd-slot-ph">${tr.slotStep}</span>`;
        const reasonSlotContent =
          state.slotReason !== null ? step.reasons[state.slotReason].text : `<span class="qd-slot-ph">${tr.slotReason}</span>`;

        lowerPanelHTML = `
          <div class="qd-panel">
            <div class="qd-slots-row">
              <div class="qd-slot expr ${state.slotExpr !== null ? 'filled' : ''}" data-qd-slot="expr" role="button" tabindex="0">
                ${exprSlotContent}
              </div>
              <div class="qd-slot reason ${state.slotReason !== null ? 'filled' : ''}" data-qd-slot="reason" role="button" tabindex="0">
                ${reasonSlotContent}
              </div>
              <button class="qd-btn gold" data-qd-action="verify" type="button" ${state.slotExpr === null || state.slotReason === null ? 'disabled' : ''}>
                ${tr.verifyBtn}
              </button>
            </div>

            <div class="qd-pools">
              <div class="qd-pool">
                <div class="qd-pool-label">${tr.exprPoolTitle}</div>
                <div class="qd-card-list">
                  ${step.exprs
                    .map(
                      (c, idx) => `
                      <button class="qd-card expr ${state.slotExpr === idx ? 'used' : ''}" draggable="true" data-qd-expr="${idx}" type="button">
                        ${c.html}
                      </button>
                    `
                    )
                    .join('')}
                </div>
              </div>

              <div class="qd-pool">
                <div class="qd-pool-label">${tr.reasonPoolTitle}</div>
                <div class="qd-card-list">
                  ${step.reasons
                    .map(
                      (c, idx) => `
                      <button class="qd-card reason ${state.slotReason === idx ? 'used' : ''}" draggable="true" data-qd-reason="${idx}" type="button">
                        ${c.text}
                      </button>
                    `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>
        `;
      } else {
        // Question Clear Overlay
        lowerPanelHTML = `
          <div class="qd-clear-panel">
            ${SIGIL_SVG}
            <h3>${tr.clearTitle}</h3>
            <div class="qd-clear-roots">${state.question.finalRoots}</div>
            <p class="qd-note">
              ${state.isScored ? tr.clearScored(state.qScore, state.qElapsedSec) : tr.clearPractice(state.qElapsedSec)}
            </p>
            <button class="qd-btn gold" data-qd-action="next-q" type="button">
              ${state.qIdx >= state.queueTypes.length - 1 ? tr.finishBtn : tr.nextQ}
            </button>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="qd-app">
          <div class="qd-hud">
            <div class="qd-hud-left">
              <span>${tr.qLabel(state.qIdx + 1, state.queueTypes.length)}</span>
              <div class="qd-prog"><div class="qd-prog-fill" style="width:${progPct}%"></div></div>
            </div>
            <div class="qd-hud-right">
              ${
                state.isScored
                  ? `
                    <span class="qd-hud-stat">${tr.thisQ} <strong class="qd-hud-q-val ${state.qScore <= 30 ? 'low' : ''}">${state.qScore}</strong></span>
                    <span class="qd-hud-stat">${tr.totalScore} <strong>${state.totalScore}</strong></span>
                  `
                  : ''
              }
              <button class="pd-hud-btn" data-qd-action="mute" type="button">${state.muted ? '🔇' : '🔊'}</button>
              <button class="pd-hud-btn" data-qd-action="open-menu" type="button">⌂</button>
            </div>
          </div>

          <div class="qd-eq-stage">
            ${historyHTML ? `<div class="qd-history">${historyHTML}</div>` : ''}
            <div class="qd-current-eq">${state.currentEq}</div>
          </div>

          <div class="qd-msg ${state.msg.type}">${state.msg.text}</div>

          ${lowerPanelHTML}
        </div>
      `;
    }

    // Drag & Drop support
    container.addEventListener('dragstart', (e) => {
      const exprBtn = e.target.closest('[data-qd-expr]');
      if (exprBtn) {
        state.dragPayload = { kind: 'expr', idx: Number(exprBtn.dataset.qdExpr) };
        return;
      }
      const reasonBtn = e.target.closest('[data-qd-reason]');
      if (reasonBtn) {
        state.dragPayload = { kind: 'reason', idx: Number(reasonBtn.dataset.qdReason) };
      }
    });

    container.addEventListener('dragover', (e) => {
      if (e.target.closest('[data-qd-slot]')) {
        e.preventDefault();
      }
    });

    container.addEventListener('drop', (e) => {
      const slot = e.target.closest('[data-qd-slot]');
      if (!slot || !state.dragPayload) return;
      e.preventDefault();
      if (slot.dataset.qdSlot === 'expr' && state.dragPayload.kind === 'expr') {
        state.slotExpr = state.dragPayload.idx;
        render();
      } else if (slot.dataset.qdSlot === 'reason' && state.dragPayload.kind === 'reason') {
        state.slotReason = state.dragPayload.idx;
        render();
      }
      state.dragPayload = null;
    });

    // Click delegation
    container.addEventListener('click', (e) => {
      const slot = e.target.closest('[data-qd-slot]');
      if (slot && state.phase === 'match') {
        if (slot.dataset.qdSlot === 'expr' && state.slotExpr !== null) {
          state.slotExpr = null;
          render();
        } else if (slot.dataset.qdSlot === 'reason' && state.slotReason !== null) {
          state.slotReason = null;
          render();
        }
        return;
      }

      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;

      if (btn.dataset.qdPractice) {
        startPractice(Number(btn.dataset.qdPractice));
        return;
      }
      if (btn.dataset.qdDiff) {
        startMixed(btn.dataset.qdDiff);
        return;
      }
      if (btn.dataset.qdStrat !== undefined) {
        chooseStrategy(Number(btn.dataset.qdStrat));
        return;
      }
      if (btn.dataset.qdExpr !== undefined) {
        state.slotExpr = Number(btn.dataset.qdExpr);
        render();
        return;
      }
      if (btn.dataset.qdReason !== undefined) {
        state.slotReason = Number(btn.dataset.qdReason);
        render();
        return;
      }

      switch (btn.dataset.qdAction) {
        case 'toggle-lang':
          state.lang = state.lang === 'zh' ? 'en' : 'zh';
          render();
          break;
        case 'open-menu':
          stopTimer();
          state.screen = 'menu';
          render();
          break;
        case 'open-diff':
          state.screen = 'diff';
          render();
          break;
        case 'go-start':
          stopTimer();
          state.screen = 'start';
          render();
          break;
        case 'mute':
          state.muted = !state.muted;
          render();
          break;
        case 'verify':
          verifyMatch();
          break;
        case 'next-q':
          nextQuestion();
          break;
        case 'replay':
          if (state.isScored) startMixed(state.difficulty);
          else startPractice(state.practiceType);
          break;
      }
    });

    render();

    return {
      setActive(flag) {
        if (!flag) stopTimer();
      }
    };
  }

  global.QuadraticDecoderGame = { mount };
})(window);
