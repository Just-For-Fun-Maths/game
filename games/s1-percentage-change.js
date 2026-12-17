(function (global) {
  'use strict';

  const LADDER = [
    100, 200, 300, 500, 1000,
    2000, 4000, 8000, 16000, 32000,
    64000, 125000, 250000, 500000, 1000000
  ];
  const SAFE_INDICES = new Set([4, 9]); // 1,000 & 32,000
  const LETTERS = ['A', 'B', 'C', 'D'];

  // ============================================================
  // Offline Procedural Studio Audio (Web Audio API)
  // ============================================================
  let audioCtx = null;
  function playTone(type, enabled) {
    if (!enabled) return;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;

      const beep = (freq, start, dur, wave = 'sine', gainVal = 0.08) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        g.gain.setValueAtTime(gainVal, now + start);
        g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (type === 'select') {
        beep(520, 0, 0.08, 'triangle', 0.06);
      } else if (type === 'correct') {
        beep(523.25, 0, 0.14, 'triangle', 0.09);
        beep(659.25, 0.1, 0.14, 'triangle', 0.09);
        beep(783.99, 0.2, 0.28, 'triangle', 0.1);
      } else if (type === 'wrong') {
        beep(240, 0, 0.18, 'sawtooth', 0.06);
        beep(185, 0.16, 0.3, 'sawtooth', 0.06);
      } else if (type === 'lifeline') {
        beep(440, 0, 0.09, 'sine', 0.07);
        beep(660, 0.08, 0.14, 'sine', 0.07);
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => beep(f, i * 0.11, 0.35, 'triangle', 0.09));
      }
    } catch (_) {
      // Audio optional
    }
  }

  // ============================================================
  // Formatting & Math Helpers
  // ============================================================
  function fmtNum(n) {
    if (Number.isInteger(n)) return n.toLocaleString('en-US');
    const rounded = Math.round(n * 100) / 100;
    return Number(rounded.toFixed(2)).toLocaleString('en-US');
  }

  function fmtMoney(n) {
    return `$${fmtNum(n)}`;
  }

  function fmtPct(n) {
    return `${fmtNum(n)}%`;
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

  function buildChoices(correctText, distractorTexts, fallbackFn) {
    const set = new Set([correctText]);
    const list = [correctText];
    for (const d of distractorTexts) {
      if (list.length >= 4) break;
      if (d && !set.has(d)) {
        set.add(d);
        list.push(d);
      }
    }
    let guard = 0;
    while (list.length < 4 && guard < 30) {
      guard += 1;
      const cand = fallbackFn(guard);
      if (cand && !set.has(cand)) {
        set.add(cand);
        list.push(cand);
      }
    }
    const shuffled = shuffle(list);
    return {
      options: shuffled,
      answerIndex: shuffled.indexOf(correctText)
    };
  }

  // ============================================================
  // S1 Percentage Question Generators (Levels 1 - 4)
  // ============================================================
  const ITEMS = [
    { zh: '手錶', en: 'watch (手錶)', unitZh: '隻' },
    { zh: '外套', en: 'jacket (外套)', unitZh: '件' },
    { zh: '耳機', en: 'headphones (耳機)', unitZh: '副' },
    { zh: '背囊', en: 'backpack (背囊)', unitZh: '個' },
    { zh: '遊戲機', en: 'game console (遊戲機)', unitZh: '部' },
    { zh: '相機', en: 'camera (相機)', unitZh: '部' },
    { zh: '波鞋', en: 'sneakers (波鞋)', unitZh: '對' },
    { zh: '單車', en: 'bicycle (單車)', unitZh: '部' }
  ];

  function genLevel1(hard) {
    const sub = hard ? pick([2, 3, 4]) : pick([0, 1, 2, 3]);

    // 0: Decimal -> Percentage
    if (sub === 0) {
      const pct = pick([6, 8, 11, 15, 24, 35, 48, 62, 75, 115, 125, 144, 180]);
      const dec = Number((pct / 100).toFixed(2));
      const ans = fmtPct(pct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(pct * 10), fmtPct(pct / 10), fmtPct(dec), fmtPct(100 - (pct % 100))],
        (k) => fmtPct(pct + k * 10)
      );
      return {
        zh: `把小數 ${dec} 寫成百分數。`,
        en: `Write the decimal (小數) ${dec} as a percentage (百分數).`,
        options,
        answerIndex,
        hintZh: '把小數化成百分數，只需將小數乘以 100，再加上「%」。',
        hintEn: 'To convert a decimal (小數) to a percentage (百分數), multiply by 100 and add %.',
        explainZh: `${dec} × 100% = ${ans}。小數化成百分數，是乘以 100 再加上 %。`,
        explainEn: `${dec} × 100% = ${ans}. Multiply the decimal by 100 and add %.`
      };
    }

    // 1: Fraction -> Percentage
    if (sub === 1) {
      const fracs = [
        [3, 5], [7, 10], [3, 4], [1, 8], [3, 8], [5, 8],
        [7, 20], [11, 20], [9, 25], [17, 25], [9, 40], [13, 50]
      ];
      const [n, d] = pick(fracs);
      const pct = (n / d) * 100;
      const ans = fmtPct(pct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(n), fmtPct(pct * 10), fmtPct(100 - pct), fmtPct(Math.round((d / n) * 10) / 10)],
        (k) => fmtPct(pct + k * 5)
      );
      return {
        zh: `把分數 ${n}/${d} 寫成百分數。`,
        en: `Write the fraction (分數) ${n}/${d} as a percentage (百分數).`,
        options,
        answerIndex,
        hintZh: '分數化成百分數：用分子除以分母，再乘以 100%。',
        hintEn: 'Divide the numerator by the denominator, then multiply by 100%.',
        explainZh: `${n}/${d} × 100% = ${ans}。`,
        explainEn: `${n}/${d} × 100% = ${ans}.`
      };
    }

    // 2: Part as % of Whole
    if (sub === 2) {
      const whole = pick([200, 250, 300, 400, 500, 800]);
      const pct = pick([10, 15, 20, 25, 30, 35, 40, 60, 75]);
      const part = (whole * pct) / 100;
      const ans = fmtPct(pct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(100 - pct), fmtPct(pct * 2), fmtPct(Math.round((whole / part) * 10000) / 100), fmtPct(part)],
        (k) => fmtPct(pct + k * 5)
      );
      return {
        zh: `某店舖今日的營業額是 ${fmtMoney(whole)}，其中 ${fmtMoney(part)} 來自飲品。飲品佔營業額的百分之幾？`,
        en: `A shop's daily sales (營業額) are ${fmtMoney(whole)}, of which ${fmtMoney(part)} comes from drinks. What percentage of the sales comes from drinks?`,
        options,
        answerIndex,
        hintZh: '部分佔全部的多少？用「部分 ÷ 全部 × 100%」。',
        hintEn: 'Find part ÷ whole (部分 ÷ 全部), then multiply by 100%.',
        explainZh: `${fmtMoney(part)} ÷ ${fmtMoney(whole)} × 100% = ${ans}。`,
        explainEn: `${fmtMoney(part)} ÷ ${fmtMoney(whole)} × 100% = ${ans}.`
      };
    }

    // 3: Percentage of a quantity
    if (sub === 3) {
      const total = pick([80, 120, 150, 200, 240, 300, 400]);
      const pct = pick([15, 20, 25, 30, 35, 40, 45, 60, 75]);
      const val = (total * pct) / 100;
      const ans = fmtNum(val);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtNum(total - val), fmtNum(val * 2), fmtNum(Math.round((total * 100) / pct)), fmtNum(total + pct)],
        (k) => fmtNum(val + k * 10)
      );
      return {
        zh: `禮堂共有 ${total} 個座位，其中 ${pct}% 已有觀眾入座。有多少個座位有人入座？`,
        en: `A hall (禮堂) has ${total} seats (座位), and ${pct}% of them are taken. How many seats are taken?`,
        options,
        answerIndex,
        hintZh: '求全部的百分之幾，只需用「全部 × 百分數」。',
        hintEn: 'Multiply the whole (全部) by the percentage (百分數).',
        explainZh: `${total} × ${pct}% = ${ans} 個座位。`,
        explainEn: `${total} × ${pct}% = ${ans} seats.`
      };
    }

    // 4: Finding Whole from Part & %
    const whole = pick([80, 120, 160, 200, 240, 300, 400]);
    const pct = pick([20, 25, 40, 50, 60, 75, 80]);
    const part = (whole * pct) / 100;
    const ans = fmtNum(whole);
    const { options, answerIndex } = buildChoices(
      ans,
      [fmtNum((part * pct) / 100), fmtNum(part + pct), fmtNum(whole + 40), fmtNum(Math.max(10, whole - 40))],
      (k) => fmtNum(whole + k * 20)
    );
    return {
      zh: `在禮堂內，有 ${part} 個座位已有人入座，佔全部座位的 ${pct}%。禮堂共有多少個座位？`,
      en: `In a hall (禮堂), ${part} seats (座位) are taken, which is ${pct}% of all the seats. How many seats does the hall have?`,
      options,
      answerIndex,
      hintZh: '已知部分和它佔的百分率，求全部要用「部分 ÷ 百分率」。',
      hintEn: 'When given a part and its percentage, whole (全部) = part ÷ percentage.',
      explainZh: `${part} 是全部的 ${pct}%，所以全部 = ${part} ÷ ${pct}% = ${ans}。不要將 ${part} 乘以 ${pct}%。`,
      explainEn: `${part} is ${pct}% of the whole (全部), so whole = ${part} ÷ ${pct}% = ${ans}. Do not multiply ${part} by ${pct}%.`
    };
  }

  function genLevel2(hard) {
    const item = pick(ITEMS);
    const sub = hard ? pick([1, 2, 3]) : pick([0, 1, 2]);

    // 0: Amount of increase / decrease
    if (sub === 0) {
      const orig = pick([200, 300, 400, 500, 600, 800]);
      const pct = pick([10, 15, 20, 25, 30, 40, 50]);
      const isInc = Math.random() < 0.5;
      const diff = (orig * pct) / 100;
      const newVal = isInc ? orig + diff : orig - diff;
      const ans = fmtMoney(diff);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(newVal), fmtMoney(orig + diff), fmtMoney(diff / 2), fmtMoney(pct)],
        (k) => fmtMoney(diff + k * 20)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的價錢原本是 ${fmtMoney(orig)}，${isInc ? '上升' : '下降'} ${pct}%。${isInc ? '增加' : '減少'}了多少？`,
        en: `The price of a ${item.en} was ${fmtMoney(orig)} and ${isInc ? 'increased (上升)' : 'decreased (下降)'} by ${pct}%. By how much did it ${isInc ? 'increase' : 'decrease'}?`,
        options,
        answerIndex,
        hintZh: `${isInc ? '增加' : '減少'}的數量 = 原值 × 百分率。注意題目問的是變化量，不是新值。`,
        hintEn: `Amount of change = original value × percentage. Notice it asks for the change, not the new value.`,
        explainZh: `${isInc ? '增加' : '減少'}的數量 = ${fmtMoney(orig)} × ${pct}% = ${ans}。${fmtMoney(newVal)} 是新的數值。`,
        explainEn: `Change = ${fmtMoney(orig)} × ${pct}% = ${ans}. (${fmtMoney(newVal)} is the new value.)`
      };
    }

    // 1: New value after % increase / decrease
    if (sub === 1) {
      const orig = pick([200, 250, 300, 400, 500, 600, 800]);
      const pct = pick([10, 15, 20, 25, 30, 40]);
      const isInc = Math.random() < 0.5;
      const diff = (orig * pct) / 100;
      const newVal = isInc ? orig + diff : orig - diff;
      const wrongDir = isInc ? orig - diff : orig + diff;
      const ans = fmtMoney(newVal);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(diff), fmtMoney(wrongDir), fmtMoney(orig + (isInc ? pct : -pct))],
        (k) => fmtMoney(newVal + k * 25)
      );
      return {
        zh: `一${item.unitZh}${item.zh}原價 ${fmtMoney(orig)}，現${isInc ? '加價' : '減價'} ${pct}%。新的售價是多少？`,
        en: `A ${item.en} originally cost ${fmtMoney(orig)} and its price ${isInc ? 'increased (加價)' : 'decreased (減價)'} by ${pct}%. What is the new price (新價)?`,
        options,
        answerIndex,
        hintZh: `新值 = 原值 × (1 ${isInc ? '+' : '−'} 百分率)。`,
        hintEn: `New value = original × (1 ${isInc ? '+' : '−'} percentage).`,
        explainZh: `新價 = ${fmtMoney(orig)} × (1 ${isInc ? '+' : '−'} ${pct}%) = ${ans}。`,
        explainEn: `New price = ${fmtMoney(orig)} × (1 ${isInc ? '+' : '−'} ${pct}%) = ${ans}.`
      };
    }

    // 2: Percentage increase / decrease
    if (sub === 2) {
      const orig = pick([200, 250, 400, 500, 800]);
      const pct = pick([10, 15, 20, 25, 30, 40]);
      const isInc = Math.random() < 0.5;
      const diff = (orig * pct) / 100;
      const newVal = isInc ? orig + diff : orig - diff;
      const wrongBase = Math.round((diff / newVal) * 10000) / 100;
      const ans = fmtPct(pct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(wrongBase), fmtPct(100 - pct), fmtPct(diff), fmtPct(pct * 2)],
        (k) => fmtPct(pct + k * 5)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的價錢由 ${fmtMoney(orig)} ${isInc ? '上升' : '下降'}至 ${fmtMoney(newVal)}。${isInc ? '增加' : '減少'}百分率是多少？`,
        en: `The price of a ${item.en} ${isInc ? 'increased (上升)' : 'decreased (下降)'} from ${fmtMoney(orig)} to ${fmtMoney(newVal)}. What is the percentage ${isInc ? 'increase (增加百分率)' : 'decrease (減少百分率)'}?`,
        options,
        answerIndex,
        hintZh: '百分變化 = 變化量 ÷ 原值 × 100%。記住分母一定是「原來的數值」！',
        hintEn: 'Percentage change = change ÷ original value × 100%. Always divide by the original value!',
        explainZh: `${isInc ? '增加' : '減少'}了 ${fmtMoney(diff)}，${fmtMoney(diff)} ÷ ${fmtMoney(orig)} × 100% = ${ans}。要除以原值 ${fmtMoney(orig)}，不是新值 ${fmtMoney(newVal)}。`,
        explainEn: `Change is ${fmtMoney(diff)}, so ${fmtMoney(diff)} ÷ ${fmtMoney(orig)} × 100% = ${ans}. Divide by original ${fmtMoney(orig)}, not ${fmtMoney(newVal)}.`
      };
    }

    // 3: Reverse percentage (find original value)
    const orig = pick([200, 300, 400, 500, 600, 800]);
    const isInc = Math.random() < 0.5;
    const pct = isInc ? pick([20, 25, 50]) : pick([20, 25, 50]);
    const factor = isInc ? 1 + pct / 100 : 1 - pct / 100;
    const newVal = Math.round(orig * factor);
    const wrongTrap = Math.round(newVal * (isInc ? 1 - pct / 100 : 1 + pct / 100));
    const ans = fmtMoney(orig);
    const { options, answerIndex } = buildChoices(
      ans,
      [fmtMoney(wrongTrap), fmtMoney(Math.round(newVal * factor)), fmtMoney(newVal + (isInc ? -pct : pct))],
      (k) => fmtMoney(orig + k * 40)
    );
    return {
      zh: `一${item.unitZh}${item.zh}的價錢${isInc ? '上升' : '下降'} ${pct}% 後變成 ${fmtMoney(newVal)}。它原來的價錢是多少？`,
      en: `After ${isInc ? 'increasing (上升)' : 'decreasing (下降)'} by ${pct}%, the price of a ${item.en} becomes ${fmtMoney(newVal)}. What was its original price (原價)?`,
      options,
      answerIndex,
      hintZh: `設原價為 x，則 x × (1 ${isInc ? '+' : '−'} ${pct}%) = ${fmtMoney(newVal)}，用除法求原價！`,
      hintEn: `Original × (1 ${isInc ? '+' : '−'} ${pct}%) = ${fmtMoney(newVal)}. Divide by ${Math.round(factor * 100)}% to find the original!`,
      explainZh: `原價 = ${fmtMoney(newVal)} ÷ (1 ${isInc ? '+' : '−'} ${pct}%) = ${fmtMoney(newVal)} ÷ ${Math.round(factor * 100)}% = ${ans}。`,
      explainEn: `Original price = ${fmtMoney(newVal)} ÷ ${Math.round(factor * 100)}% = ${ans}.`
    };
  }

  function genLevel3(hard) {
    const item = pick(ITEMS);
    const sub = hard ? pick([2, 3, 4]) : pick([0, 1, 2, 3]);

    // 0: Profit / Loss amount
    if (sub === 0) {
      const cost = pick([150, 200, 250, 300, 400, 500]);
      const isProfit = Math.random() < 0.5;
      const diff = pick([30, 40, 60, 80, 120, 160]);
      const sp = isProfit ? cost + diff : Math.max(40, cost - diff);
      const actualDiff = Math.abs(sp - cost);
      const ans = fmtMoney(actualDiff);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(cost + sp), fmtMoney(sp), fmtMoney(cost), fmtMoney(actualDiff * 2)],
        (k) => fmtMoney(actualDiff + k * 20)
      );
      return {
        zh: `某店舖以 ${fmtMoney(cost)} 買入一${item.unitZh}${item.zh}，再以 ${fmtMoney(sp)} 售出。${isProfit ? '利潤' : '虧蝕'}是多少元？`,
        en: `A shop buys a ${item.en} for ${fmtMoney(cost)} and sells it for ${fmtMoney(sp)}. What is the ${isProfit ? 'profit (利潤)' : 'loss (虧蝕)'}?`,
        options,
        answerIndex,
        hintZh: isProfit ? '售價比成本高，利潤是兩者之差（售價 − 成本）。' : '售價比成本低，虧蝕是兩者之差（成本 − 售價）。',
        hintEn: isProfit ? 'Profit (利潤) = selling price (售價) − cost (成本).' : 'Loss (虧蝕) = cost (成本) − selling price (售價).',
        explainZh: `${isProfit ? '利潤' : '虧蝕'} = |${fmtMoney(sp)} − ${fmtMoney(cost)}| = ${ans}。`,
        explainEn: `${isProfit ? 'Profit' : 'Loss'} = |${fmtMoney(sp)} − ${fmtMoney(cost)}| = ${ans}.`
      };
    }

    // 1: Selling price from cost & profit/loss amount
    if (sub === 1) {
      const cost = pick([120, 180, 200, 250, 320, 400]);
      const isProfit = Math.random() < 0.5;
      const diff = pick([12, 24, 35, 45, 60, 75]);
      const sp = isProfit ? cost + diff : cost - diff;
      const wrongSp = isProfit ? cost - diff : cost + diff;
      const ans = fmtMoney(sp);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(wrongSp), fmtMoney(cost), fmtMoney(diff)],
        (k) => fmtMoney(sp + k * 10)
      );
      return {
        zh: `某店舖以 ${fmtMoney(cost)} 買入一${item.unitZh}${item.zh}，結果${isProfit ? '獲利' : '虧蝕'} ${fmtMoney(diff)}。售價是多少？`,
        en: `A shop buys a ${item.en} for ${fmtMoney(cost)} and sells it at a ${isProfit ? 'profit (利潤)' : 'loss (虧蝕)'} of ${fmtMoney(diff)}. What is the selling price (售價)?`,
        options,
        answerIndex,
        hintZh: isProfit ? '獲利代表售價高於成本：售價 = 成本 + 利潤。' : '虧蝕代表售價低於成本：售價 = 成本 − 虧蝕。',
        hintEn: isProfit ? 'A profit (利潤) means selling price is higher than cost (成本).' : 'A loss (虧蝕) means selling price is lower than cost (成本).',
        explainZh: `售價 = ${fmtMoney(cost)} ${isProfit ? '+' : '−'} ${fmtMoney(diff)} = ${ans}。`,
        explainEn: `Selling price = ${fmtMoney(cost)} ${isProfit ? '+' : '−'} ${fmtMoney(diff)} = ${ans}.`
      };
    }

    // 2: Profit % / Loss %
    if (sub === 2) {
      const cost = pick([200, 250, 400, 500, 800]);
      const pct = pick([10, 15, 20, 25, 30, 40]);
      const isProfit = Math.random() < 0.5;
      const diff = (cost * pct) / 100;
      const sp = isProfit ? cost + diff : cost - diff;
      const wrongBase = Math.round((diff / sp) * 10000) / 100;
      const ans = fmtPct(pct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(wrongBase), fmtPct(diff), fmtPct(100 - pct)],
        (k) => fmtPct(pct + k * 5)
      );
      return {
        zh: `某店舖以成本 ${fmtMoney(cost)} 買入一${item.unitZh}${item.zh}，並以 ${fmtMoney(sp)} 售出。求${isProfit ? '盈利百分率' : '虧蝕百分率'}。`,
        en: `A shop buys a ${item.en} at a cost (成本) of ${fmtMoney(cost)} and sells it for ${fmtMoney(sp)}. Find the ${isProfit ? 'profit per cent (盈利百分率)' : 'loss per cent (虧蝕百分率)'}.`,
        options,
        answerIndex,
        hintZh: '盈利或虧蝕百分率，分母永遠是「成本」（Cost），不是售價！',
        hintEn: 'Profit/loss per cent always divides by the cost price (成本), never the selling price!',
        explainZh: `${isProfit ? '盈利' : '虧蝕'} = ${fmtMoney(diff)}，百分率 = ${fmtMoney(diff)} ÷ ${fmtMoney(cost)} × 100% = ${ans}。`,
        explainEn: `${isProfit ? 'Profit' : 'Loss'} = ${fmtMoney(diff)}, so ${fmtMoney(diff)} ÷ ${fmtMoney(cost)} × 100% = ${ans}.`
      };
    }

    // 3: Selling price from cost & profit/loss %
    if (sub === 3) {
      const cost = pick([200, 300, 400, 500, 600]);
      const pct = pick([10, 15, 20, 25, 30]);
      const isProfit = Math.random() < 0.5;
      const diff = (cost * pct) / 100;
      const sp = isProfit ? cost + diff : cost - diff;
      const ans = fmtMoney(sp);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(diff), fmtMoney(isProfit ? cost - diff : cost + diff), fmtMoney(cost + pct)],
        (k) => fmtMoney(sp + k * 20)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的成本是 ${fmtMoney(cost)}，店舖以 ${pct}% ${isProfit ? '盈利' : '虧蝕'}售出。售價是多少？`,
        en: `A ${item.en} has a cost (成本) of ${fmtMoney(cost)} and is sold at a ${pct}% ${isProfit ? 'profit (盈利)' : 'loss (虧蝕)'}. What is the selling price (售價)?`,
        options,
        answerIndex,
        hintZh: `售價 = 成本 × (1 ${isProfit ? '+' : '−'} 百分率)。`,
        hintEn: `Selling price = cost × (1 ${isProfit ? '+' : '−'} percentage).`,
        explainZh: `售價 = ${fmtMoney(cost)} × (1 ${isProfit ? '+' : '−'} ${pct}%) = ${ans}。`,
        explainEn: `Selling price = ${fmtMoney(cost)} × (1 ${isProfit ? '+' : '−'} ${pct}%) = ${ans}.`
      };
    }

    // 4: Reverse — Find Cost from Selling Price & Profit/Loss %
    const cost = pick([200, 300, 400, 500, 600]);
    const isProfit = Math.random() < 0.5;
    const pct = pick([20, 25, 50]);
    const factor = isProfit ? 1 + pct / 100 : 1 - pct / 100;
    const sp = Math.round(cost * factor);
    const wrongTrap = Math.round(sp * (isProfit ? 1 - pct / 100 : 1 + pct / 100));
    const ans = fmtMoney(cost);
    const { options, answerIndex } = buildChoices(
      ans,
      [fmtMoney(wrongTrap), fmtMoney(Math.round(sp * factor)), fmtMoney(sp)],
      (k) => fmtMoney(cost + k * 40)
    );
    return {
      zh: `一${item.unitZh}${item.zh}以 ${fmtMoney(sp)} 售出，${isProfit ? '獲利' : '虧蝕'} ${pct}%。求它的成本。`,
      en: `A ${item.en} is sold for ${fmtMoney(sp)} at a ${pct}% ${isProfit ? 'profit (盈利)' : 'loss (虧蝕)'}. Find its cost price (成本).`,
      options,
      answerIndex,
      hintZh: `售價 = 成本 × (1 ${isProfit ? '+' : '−'} ${pct}%)，所以求成本要用除法！`,
      hintEn: `Selling price = cost × (1 ${isProfit ? '+' : '−'} ${pct}%), so divide by ${Math.round(factor * 100)}%!`,
      explainZh: `成本 = ${fmtMoney(sp)} ÷ (1 ${isProfit ? '+' : '−'} ${pct}%) = ${ans}。`,
      explainEn: `Cost = ${fmtMoney(sp)} ÷ ${Math.round(factor * 100)}% = ${ans}.`
    };
  }

  function genLevel4(hard) {
    const item = pick(ITEMS);
    const sub = hard ? pick([1, 2, 3]) : pick([0, 1, 2]);
    const zheList = [
      { zh: '九折', payPct: 90, offPct: 10 },
      { zh: '八五折', payPct: 85, offPct: 15 },
      { zh: '八折', payPct: 80, offPct: 20 },
      { zh: '七五折', payPct: 75, offPct: 25 },
      { zh: '七折', payPct: 70, offPct: 30 },
      { zh: '六折', payPct: 60, offPct: 40 }
    ];

    // 0: HK "折" -> Discount amount
    if (sub === 0) {
      const z = pick(zheList);
      const mp = pick([200, 300, 400, 500, 600, 800]);
      const disc = (mp * z.offPct) / 100;
      const sp = mp - disc;
      const ans = fmtMoney(disc);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(sp), fmtMoney(disc / 2), fmtMoney(disc * 2), fmtMoney(mp + disc)],
        (k) => fmtMoney(disc + k * 15)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的標價是 ${fmtMoney(mp)}，以${z.zh}出售。折扣是多少元？`,
        en: `A ${item.en} has a marked price (標價) of ${fmtMoney(mp)} and is sold at ${z.offPct}% off (${z.zh}). What is the discount (折扣)?`,
        options,
        answerIndex,
        hintZh: `${z.zh}代表付標價的 ${z.payPct}%，所以折扣率是 ${z.offPct}%。折扣 = 標價 × 折扣率。`,
        hintEn: `Discount (折扣) = marked price (標價) × discount % (${z.offPct}%).`,
        explainZh: `${z.zh}即付標價的 ${z.payPct}%，所以折扣率是 ${z.offPct}%。折扣 = ${fmtMoney(mp)} × ${z.offPct}% = ${ans}。`,
        explainEn: `Discount = ${fmtMoney(mp)} × ${z.offPct}% = ${ans}. (Selling price is ${fmtMoney(sp)}.)`
      };
    }

    // 1: Selling price after discount ("折")
    if (sub === 1) {
      const z = pick(zheList);
      const mp = pick([200, 300, 400, 500, 600, 800]);
      const disc = (mp * z.offPct) / 100;
      const sp = mp - disc;
      const ans = fmtMoney(sp);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtMoney(disc), fmtMoney(mp + disc), fmtMoney(mp - z.offPct)],
        (k) => fmtMoney(sp + k * 20)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的標價是 ${fmtMoney(mp)}，現以${z.zh}發售。售價是多少？`,
        en: `A ${item.en} has a marked price (標價) of ${fmtMoney(mp)} and is sold at ${z.offPct}% off (${z.zh}). What is the selling price (售價)?`,
        options,
        answerIndex,
        hintZh: `售價 = 標價 × (1 − 折扣率) = 標價 × ${z.payPct}%。`,
        hintEn: `Selling price = marked price × (1 − discount %) = ${fmtMoney(mp)} × ${z.payPct}%.`,
        explainZh: `${z.zh}即以標價的 ${z.payPct}% 出售，售價 = ${fmtMoney(mp)} × ${z.payPct}% = ${ans}。`,
        explainEn: `Selling price = ${fmtMoney(mp)} × ${z.payPct}% = ${ans}.`
      };
    }

    // 2: Discount % from Marked Price & Selling Price
    if (sub === 2) {
      const z = pick(zheList);
      const mp = pick([200, 400, 500, 600, 800]);
      const disc = (mp * z.offPct) / 100;
      const sp = mp - disc;
      const ans = fmtPct(z.offPct);
      const { options, answerIndex } = buildChoices(
        ans,
        [fmtPct(z.payPct), fmtPct(Math.round((disc / sp) * 10000) / 100), fmtPct(disc)],
        (k) => fmtPct(z.offPct + k * 5)
      );
      return {
        zh: `一${item.unitZh}${item.zh}的標價是 ${fmtMoney(mp)}，折後售價是 ${fmtMoney(sp)}。折扣百分率是多少？`,
        en: `A ${item.en} has a marked price (標價) of ${fmtMoney(mp)} and a selling price (售價) of ${fmtMoney(sp)}. What is the discount per cent (折扣百分率)?`,
        options,
        answerIndex,
        hintZh: '折扣百分率 = 折扣 ÷ 標價 × 100%。注意分母是「標價」！',
        hintEn: 'Discount % = discount ÷ marked price (標價) × 100%.',
        explainZh: `折扣 = ${fmtMoney(mp)} − ${fmtMoney(sp)} = ${fmtMoney(disc)}，折扣百分率 = ${fmtMoney(disc)} ÷ ${fmtMoney(mp)} × 100% = ${ans}。`,
        explainEn: `Discount = ${fmtMoney(disc)}, so ${fmtMoney(disc)} ÷ ${fmtMoney(mp)} × 100% = ${ans}.`
      };
    }

    // 3: Reverse — Find Marked Price from Selling Price & Discount %
    const mp = pick([200, 300, 400, 500, 600, 800]);
    const z = pick([
      { zh: '八折', payPct: 80, offPct: 20 },
      { zh: '七五折', payPct: 75, offPct: 25 },
      { zh: '六折', payPct: 60, offPct: 40 },
      { zh: '五折', payPct: 50, offPct: 50 }
    ]);
    const sp = (mp * z.payPct) / 100;
    const wrongTrap = Math.round(sp * (1 + z.offPct / 100));
    const ans = fmtMoney(mp);
    const { options, answerIndex } = buildChoices(
      ans,
      [fmtMoney(wrongTrap), fmtMoney(Math.round(sp * (z.payPct / 100))), fmtMoney(sp + z.offPct)],
      (k) => fmtMoney(mp + k * 40)
    );
    return {
      zh: `一${item.unitZh}${item.zh}以${z.zh}出售後的售價是 ${fmtMoney(sp)}。它的標價是多少？`,
      en: `A ${item.en} is sold at ${z.offPct}% off (${z.zh}) for ${fmtMoney(sp)}. What is its marked price (標價)?`,
      options,
      answerIndex,
      hintZh: `標價 × ${z.payPct}% = 售價 ${fmtMoney(sp)}，用除法求標價！`,
      hintEn: `Marked price × ${z.payPct}% = ${fmtMoney(sp)}. Divide by ${z.payPct}% to find the marked price!`,
      explainZh: `標價 = ${fmtMoney(sp)} ÷ ${z.payPct}% = ${ans}。`,
      explainEn: `Marked price = ${fmtMoney(sp)} ÷ ${z.payPct}% = ${ans}.`
    };
  }

  function generateQuestion(levelId, rungIndex) {
    const hard = rungIndex >= 7;
    if (levelId === 1) return genLevel1(hard);
    if (levelId === 2) return genLevel2(hard);
    if (levelId === 3) return genLevel3(hard);
    if (levelId === 4) return genLevel4(hard);
    // Mixed (levelId === 5): progressive 1 -> 2 -> 3 -> 4
    if (rungIndex <= 3) return genLevel1(rungIndex >= 2);
    if (rungIndex <= 7) return genLevel2(rungIndex >= 6);
    if (rungIndex <= 10) return genLevel3(rungIndex >= 9);
    return genLevel4(rungIndex >= 13);
  }

  // ============================================================
  // Offline Inline SVG Portraits (Host Mandy & Expert Dr. Lee)
  // ============================================================
  const PORTRAIT_HOST = `
    <svg viewBox="0 0 120 120" class="pc-avatar-svg" aria-hidden="true">
      <defs>
        <linearGradient id="pcHostBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3c2882"/>
          <stop offset="100%" stop-color="#19103f"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#pcHostBg)" stroke="#ffb627" stroke-width="3"/>
      <path d="M26 112 C28 84 44 76 60 76 C76 76 92 84 94 112 Z" fill="#e8447a"/>
      <path d="M46 77 L60 95 L74 77 Z" fill="#fff6e3"/>
      <circle cx="60" cy="48" r="24" fill="#3a231b"/>
      <ellipse cx="60" cy="52" rx="18" ry="20" fill="#f7c8a4"/>
      <path d="M41 46 C44 28 76 28 79 46 C72 36 48 36 41 46 Z" fill="#3a231b"/>
      <circle cx="53" cy="51" r="2.3" fill="#1b1238"/>
      <circle cx="67" cy="51" r="2.3" fill="#1b1238"/>
      <path d="M54 60 Q60 66 66 60" stroke="#a63c4c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="77" cy="62" r="4" fill="#ffb627"/>
    </svg>
  `;

  const PORTRAIT_EXPERT = `
    <svg viewBox="0 0 120 120" class="pc-avatar-svg" aria-hidden="true">
      <defs>
        <linearGradient id="pcExpBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#185b6e"/>
          <stop offset="100%" stop-color="#102247"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#pcExpBg)" stroke="#4fd8ff" stroke-width="3"/>
      <path d="M26 112 C28 84 44 76 60 76 C76 76 92 84 94 112 Z" fill="#148f85"/>
      <path d="M48 77 L60 94 L72 77 Z" fill="#261d5e"/>
      <circle cx="60" cy="46" r="25" fill="#462b1c"/>
      <ellipse cx="60" cy="52" rx="18" ry="20" fill="#f7c8a4"/>
      <circle cx="52" cy="51" r="6" fill="none" stroke="#1b1238" stroke-width="2"/>
      <circle cx="68" cy="51" r="6" fill="none" stroke="#1b1238" stroke-width="2"/>
      <line x1="58" y1="51" x2="62" y2="51" stroke="#1b1238" stroke-width="2"/>
      <circle cx="52" cy="51" r="2" fill="#1b1238"/>
      <circle cx="68" cy="51" r="2" fill="#1b1238"/>
      <path d="M54 61 Q60 65 66 61" stroke="#a63c4c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>
  `;

  // ============================================================
  // I18N
  // ============================================================
  const I18N = {
    zh: {
      title: '百分變化挑戰賽',
      subTitle: 'Percentage Change Challenge',
      homeBtn: '首頁',
      soundOn: '音效開',
      soundOff: '音效關',
      helpBtn: '說明',
      helpTitle: '玩法說明',
      backToGame: '返回遊戲',
      steps: [
        '逐題作答，一步一步登上獎分階梯。',
        '點選答案，再按「確定答案」。鍵盤：A 至 D，然後按 Enter。',
        '答錯會跌回最近的安全階。你隨時可以選擇離場。'
      ],
      levels: [
        { id: 1, name: '程度一', desc: '基礎百分數' },
        { id: 2, name: '程度二', desc: '百分變化' },
        { id: 3, name: '程度三', desc: '盈虧' },
        { id: 4, name: '程度四', desc: '折扣' },
        { id: 5, name: '綜合程度', desc: '由程度一至四，由淺至深', full: true }
      ],
      youHave: '你現有',
      ptsUnit: '分',
      qOf: (n) => `第 ${n} 題，共 15 題`,
      playingFor: (v) => `本題獎分 ${fmtNum(v)}`,
      chances: (c) => `機會：${c}`,
      hostName: '美琪說：',
      expertName: '李博士說：',
      hostWelcome: '歡迎來到百分變化挑戰賽！請細心看題目，選出你的答案。',
      hostFinalAsk: '這是你的最終答案嗎？',
      hostCorrect: '答對了！太棒了，我們繼續向下一階進發！',
      hostWrongFirst: '今次不對，但你仍在遊戲中。這是同一階的新題目。',
      hostWrongOut: (safe) =>
        safe > 0
          ? `好可惜！你安全帶走最近安全階的 ${fmtNum(safe)} 分。再試一次吧！`
          : '好可惜！你還未到達安全階，今次得 0 分。再試一次吧！',
      hostWalkAway: (pts) => `明智的決定！你成功帶走 ${fmtNum(pts)} 分！`,
      hostMillion: '恭喜你登上 1,000,000 分大獎！你是真正的百分變化大師！',
      life50: '刪去兩項',
      lifePoll: '全班投票',
      lifeExpert: '請教專家',
      usedTag: '(已用)',
      walkAway: '離場',
      confirmPrompt: '確定答案嗎？',
      changeBtn: '更改',
      lockBtn: '確定答案',
      walkConfirm: (pts) => `現在離場，帶走 ${fmtNum(pts)} 分？`,
      keepPlaying: '繼續作答',
      yesWalk: '是，離場',
      nextQ: '下一題 →',
      viewResult: '查看結果 →',
      kbdHint: '鍵盤：A 至 D 選擇，Enter 確定答案',
      lostChanceNote: '你失去一次機會，尚餘 1 次。',
      endWalkTitle: '你選擇了離場',
      endWinTitle: '百萬大獎得主！',
      endOverTitle: '挑戰結束',
      pointsWon: '贏得獎分',
      highestRung: '最高階數',
      lifelinesUsed: '已用求助',
      none: '沒有',
      reviewTitle: '溫習',
      reviewEmpty: '太厲害了！這次沒有答錯任何題目。',
      unansweredTag: '你離場時未作答的題目',
      missedTag: '答錯題目',
      correctAnsLabel: '正確答案：',
      playAgain: '再玩一次',
      chooseLevel: '選擇程度'
    },
    en: {
      title: 'Percentage Change Challenge',
      subTitle: '百分變化挑戰賽',
      homeBtn: 'Home',
      soundOn: 'Sound on',
      soundOff: 'Sound off',
      helpBtn: 'Help',
      helpTitle: 'How to play',
      backToGame: 'Back to game',
      steps: [
        'Answer each question to climb the points ladder.',
        'Tap an answer, then press Lock in. Keyboard: A to D, then Enter.',
        'A wrong answer drops you to the last safe step. You can walk away any time.'
      ],
      levels: [
        { id: 1, name: 'Level 1', desc: 'Basic percentages' },
        { id: 2, name: 'Level 2', desc: 'Percentage change' },
        { id: 3, name: 'Level 3', desc: 'Profit and loss' },
        { id: 4, name: 'Level 4', desc: 'Discount' },
        { id: 5, name: 'Mixed', desc: 'Levels 1 to 4, easy to hard', full: true }
      ],
      youHave: 'You have',
      ptsUnit: 'pts',
      qOf: (n) => `Question ${n} of 15`,
      playingFor: (v) => `Playing for ${fmtNum(v)}`,
      chances: (c) => `Chances: ${c}`,
      hostName: 'Mandy says:',
      expertName: 'Dr. Lee says:',
      hostWelcome: 'Welcome to Percentage Change Challenge! Read carefully and pick an answer.',
      hostFinalAsk: 'Is that your final answer?',
      hostCorrect: 'Spot on! Brilliant work — let us climb to the next rung!',
      hostWrongFirst: 'Not quite, but you are still in the game! Here is a new question for this rung.',
      hostWrongOut: (safe) =>
        safe > 0
          ? `So close! You drop safely to ${fmtNum(safe)} pts. Try again!`
          : 'Unlucky! You have not reached a safe step yet, finishing with 0 pts.',
      hostWalkAway: (pts) => `Smart move! You walk away with ${fmtNum(pts)} pts!`,
      hostMillion: 'Congratulations! You conquered the 1,000,000 pts grand prize!',
      life50: 'Remove two',
      lifePoll: 'Class vote',
      lifeExpert: 'Ask the expert',
      usedTag: '(used)',
      walkAway: 'Walk away',
      confirmPrompt: 'Final answer?',
      changeBtn: 'Change',
      lockBtn: 'Lock in',
      walkConfirm: (pts) => `Walk away now with ${fmtNum(pts)} pts?`,
      keepPlaying: 'Keep playing',
      yesWalk: 'Yes, walk away',
      nextQ: 'Next question →',
      viewResult: 'See results →',
      kbdHint: 'Keyboard: A to D to choose, Enter to lock in',
      lostChanceNote: 'You lost 1 chance. 1 chance remaining.',
      endWalkTitle: 'You walked away',
      endWinTitle: 'Grand Prize Winner!',
      endOverTitle: 'Game Over',
      pointsWon: 'Points won',
      highestRung: 'Highest rung',
      lifelinesUsed: 'Lifelines used',
      none: 'None',
      reviewTitle: 'Review',
      reviewEmpty: 'Awesome! You did not miss any questions this run.',
      unansweredTag: 'The question you left unanswered',
      missedTag: 'Missed question',
      correctAnsLabel: 'Correct answer: ',
      playAgain: 'Play again',
      chooseLevel: 'Choose level'
    }
  };

  // ============================================================
  // Game Mount Factory
  // ============================================================
  function mount(container) {
    const state = {
      activeView: true,
      screen: 'home', // 'home' | 'start' | 'play' | 'end'
      lang: 'zh',
      soundOn: true,
      showHelp: false,
      levelId: 1,
      rung: 0, // 0..14
      score: 0,
      highestRungPassed: -1,
      chances: 2,
      question: null,
      selectedIdx: null,
      phase: 'choose', // 'choose' | 'confirm' | 'walk-confirm' | 'revealed-right' | 'revealed-wrong1' | 'revealed-out'
      removedSet: new Set(),
      pollData: null, // array of 4 percentages or null
      speaker: 'host', // 'host' | 'expert'
      bubbleText: '',
      feedback: null, // { ok: bool, text: string }
      lifelines: { fifty: false, poll: false, expert: false },
      reviewItems: [], // { q, type: 'missed' | 'unanswered' }
      endReason: 'walk' // 'walk' | 'win' | 'out'
    };

    function t() {
      return I18N[state.lang];
    }

    function getSafeScore() {
      if (state.highestRungPassed >= 9) return 32000;
      if (state.highestRungPassed >= 4) return 1000;
      return 0;
    }

    function loadQuestionForRung() {
      state.question = generateQuestion(state.levelId, state.rung);
      state.selectedIdx = null;
      state.phase = 'choose';
      state.removedSet = new Set();
      state.pollData = null;
      state.speaker = 'host';
      state.feedback = null;
      if (state.rung === 0 && state.chances === 2) {
        state.bubbleText = t().hostWelcome;
      }
    }

    function startLevel(levelId) {
      state.levelId = levelId;
      state.screen = 'play';
      state.rung = 0;
      state.score = 0;
      state.highestRungPassed = -1;
      state.chances = 2;
      state.lifelines = { fifty: false, poll: false, expert: false };
      state.reviewItems = [];
      loadQuestionForRung();
      render();
    }

    function selectAnswer(idx) {
      if (state.phase !== 'choose' && state.phase !== 'confirm') return;
      if (state.removedSet.has(idx)) return;
      state.selectedIdx = idx;
      state.phase = 'confirm';
      state.speaker = 'host';
      state.bubbleText = t().hostFinalAsk;
      playTone('select', state.soundOn);
      render();
    }

    function cancelSelection() {
      if (state.phase !== 'confirm') return;
      state.selectedIdx = null;
      state.phase = 'choose';
      state.bubbleText = t().hostWelcome;
      render();
    }

    function lockInAnswer() {
      if (state.phase !== 'confirm' || state.selectedIdx === null) return;
      const tr = t();
      const q = state.question;
      const isRight = state.selectedIdx === q.answerIndex;
      const expText = state.lang === 'zh' ? q.explainZh : q.explainEn;

      if (isRight) {
        state.score = LADDER[state.rung];
        state.highestRungPassed = state.rung;
        state.speaker = 'host';
        state.feedback = { ok: true, text: expText };

        if (state.rung >= LADDER.length - 1) {
          state.bubbleText = tr.hostMillion;
          state.phase = 'revealed-right';
          playTone('win', state.soundOn);
        } else {
          state.bubbleText = tr.hostCorrect;
          state.phase = 'revealed-right';
          playTone('correct', state.soundOn);
        }
      } else {
        state.chances -= 1;
        state.reviewItems.push({ q, type: 'missed' });
        state.speaker = 'host';
        playTone('wrong', state.soundOn);

        if (state.chances > 0) {
          state.phase = 'revealed-wrong1';
          state.bubbleText = tr.hostWrongFirst;
          state.feedback = { ok: false, text: `${expText} ${tr.lostChanceNote}` };
        } else {
          const safe = getSafeScore();
          state.score = safe;
          state.phase = 'revealed-out';
          state.bubbleText = tr.hostWrongOut(safe);
          state.feedback = { ok: false, text: expText };
        }
      }
      render();
    }

    function proceedAfterReveal() {
      if (state.phase === 'revealed-right') {
        if (state.rung >= LADDER.length - 1) {
          state.endReason = 'win';
          state.screen = 'end';
          render();
          return;
        }
        state.rung += 1;
        loadQuestionForRung();
        render();
      } else if (state.phase === 'revealed-wrong1') {
        // Replacement question at the same rung
        loadQuestionForRung();
        state.bubbleText = t().hostWrongFirst;
        render();
      } else if (state.phase === 'revealed-out') {
        state.endReason = 'out';
        state.screen = 'end';
        render();
      }
    }

    function confirmWalkAway() {
      if (state.question) {
        state.reviewItems.push({ q: state.question, type: 'unanswered' });
      }
      state.endReason = 'walk';
      state.screen = 'end';
      state.speaker = 'host';
      state.bubbleText = t().hostWalkAway(state.score);
      render();
    }

    // Lifelines
    function useFifty() {
      if (state.lifelines.fifty || (state.phase !== 'choose' && state.phase !== 'confirm')) return;
      state.lifelines.fifty = true;
      const wrongIndices = [0, 1, 2, 3].filter((i) => i !== state.question.answerIndex);
      const toRemove = shuffle(wrongIndices).slice(0, 2);
      toRemove.forEach((i) => state.removedSet.add(i));
      if (state.selectedIdx !== null && state.removedSet.has(state.selectedIdx)) {
        state.selectedIdx = null;
        state.phase = 'choose';
      }
      playTone('lifeline', state.soundOn);
      render();
    }

    function usePoll() {
      if (state.lifelines.poll || (state.phase !== 'choose' && state.phase !== 'confirm')) return;
      state.lifelines.poll = true;
      const remaining = [0, 1, 2, 3].filter((i) => !state.removedSet.has(i));
      const ans = state.question.answerIndex;
      const pcts = [0, 0, 0, 0];

      // Class vote strongly favors the correct answer (55% - 76%)
      const correctPct = 56 + Math.floor(Math.random() * 20);
      pcts[ans] = correctPct;
      let left = 100 - correctPct;
      const others = remaining.filter((i) => i !== ans);
      others.forEach((idx, pos) => {
        if (pos === others.length - 1) {
          pcts[idx] = left;
        } else {
          const share = Math.floor(Math.random() * (left + 1));
          pcts[idx] = share;
          left -= share;
        }
      });

      state.pollData = pcts;
      playTone('lifeline', state.soundOn);
      render();
    }

    function useExpert() {
      if (state.lifelines.expert || (state.phase !== 'choose' && state.phase !== 'confirm')) return;
      state.lifelines.expert = true;
      state.speaker = 'expert';
      state.bubbleText = state.lang === 'zh' ? state.question.hintZh : state.question.hintEn;
      playTone('lifeline', state.soundOn);
      render();
    }

    // Keyboard shortcuts (A-D, Enter)
    function onKeyDown(e) {
      if (!state.activeView || state.screen !== 'play' || state.showHelp) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toUpperCase();
      const idx = LETTERS.indexOf(key);
      if (idx >= 0 && (state.phase === 'choose' || state.phase === 'confirm')) {
        e.preventDefault();
        selectAnswer(idx);
      } else if (e.key === 'Enter') {
        if (state.phase === 'confirm') {
          e.preventDefault();
          lockInAnswer();
        } else if (
          state.phase === 'revealed-right' ||
          state.phase === 'revealed-wrong1' ||
          state.phase === 'revealed-out'
        ) {
          e.preventDefault();
          proceedAfterReveal();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);

    // ============================================================
    // Render Screens
    // ============================================================
    function renderHomeHTML() {
      return `
        <div class="pc-center-screen">
          <div class="pc-logo-badge">★ S1 STUDIO QUIZ ★</div>
          <h2 class="pc-hero-title">百分變化挑戰賽</h2>
          <p class="pc-hero-sub">Percentage Change Challenge</p>
          <p class="pc-home-prompt">選擇語言 / Choose a language</p>
          <div class="pc-lang-row">
            <button class="pc-lang-card" data-lang-start="zh" type="button">
              <strong>繁體中文</strong>
              <span>開始遊戲</span>
            </button>
            <button class="pc-lang-card" data-lang-start="en" type="button">
              <strong>English</strong>
              <span>Start game</span>
            </button>
          </div>
        </div>
      `;
    }

    function renderStartHTML() {
      const tr = t();
      const stepIcons = [
        `<svg viewBox="0 0 36 36" width="28" height="28"><rect x="4" y="24" width="28" height="5" rx="2" fill="#ffb627"/><rect x="8" y="16" width="20" height="5" rx="2" fill="#9fd8ff"/><rect x="12" y="8" width="12" height="5" rx="2" fill="#f6f1ff"/></svg>`,
        `<svg viewBox="0 0 36 36" width="28" height="28"><rect x="3" y="9" width="30" height="18" rx="9" fill="#261d5e" stroke="#ffb627" stroke-width="2"/><text x="18" y="23" text-anchor="middle" fill="#ffb627" font-size="14" font-weight="bold">A</text></svg>`,
        `<svg viewBox="0 0 36 36" width="28" height="28"><polygon points="18,4 31,18 18,32 5,18" fill="#ffd75e"/></svg>`
      ];

      return `
        <div class="pc-topbar">
          <button class="pc-pill-btn" data-action="go-home" type="button">← ${tr.homeBtn}</button>
          <button class="pc-pill-btn" data-action="toggle-sound" type="button">
            ${state.soundOn ? '🔊 ' + tr.soundOn : '🔇 ' + tr.soundOff}
          </button>
        </div>

        <div class="pc-start-wrap">
          <h2 class="pc-start-title">${tr.title}</h2>
          <div class="pc-steps-list">
            ${tr.steps
              .map(
                (txt, i) => `
                <div class="pc-step-item">
                  <div class="pc-step-vis">${stepIcons[i]}</div>
                  <span>${txt}</span>
                </div>
              `
              )
              .join('')}
          </div>

          <div class="pc-level-grid">
            ${tr.levels
              .map(
                (lv) => `
                <button class="pc-level-btn ${lv.full ? 'full' : ''}" data-start-level="${lv.id}" type="button">
                  <strong>${lv.name}</strong>
                  <span>${lv.desc}</span>
                </button>
              `
              )
              .join('')}
          </div>
        </div>
      `;
    }

    function renderPlayHTML() {
      const tr = t();
      const q = state.question;
      const qText = state.lang === 'zh' ? q.zh : q.en;
      const isRevealed =
        state.phase === 'revealed-right' ||
        state.phase === 'revealed-wrong1' ||
        state.phase === 'revealed-out';

      // Build Ladder (bottom-to-top via CSS column-reverse)
      const ladderHTML = LADDER.map((val, idx) => {
        const isSafe = SAFE_INDICES.has(idx);
        const cls = ['pc-rung'];
        if (isSafe) cls.push('safe');
        if (idx === state.rung) {
          cls.push(state.phase === 'revealed-out' ? 'lost' : 'current');
        } else if (idx < state.rung) {
          cls.push('passed');
        }
        return `
          <div class="${cls.join(' ')}">
            <span class="pc-rung-mark">${isSafe || idx === state.rung ? '◆' : ''}</span>
            <span class="pc-rung-val">${fmtNum(val)}</span>
          </div>
        `;
      }).join('');

      // Action row
      let actionRowHTML = '';
      if (state.phase === 'choose') {
        actionRowHTML = `
          <button class="pc-action-pill" data-action="ask-walk" type="button">${tr.walkAway}</button>
        `;
      } else if (state.phase === 'confirm') {
        actionRowHTML = `
          <div class="pc-confirm-bar">
            <span>${tr.confirmPrompt}</span>
            <button class="pc-action-pill" data-action="cancel-sel" type="button">${tr.changeBtn}</button>
            <button class="pc-action-pill gold" data-action="lock-in" type="button">${tr.lockBtn}</button>
          </div>
        `;
      } else if (state.phase === 'walk-confirm') {
        actionRowHTML = `
          <div class="pc-confirm-bar">
            <span>${tr.walkConfirm(state.score)}</span>
            <button class="pc-action-pill" data-action="cancel-walk" type="button">${tr.keepPlaying}</button>
            <button class="pc-action-pill gold" data-action="confirm-walk" type="button">${tr.yesWalk}</button>
          </div>
        `;
      } else if (state.phase === 'revealed-right' || state.phase === 'revealed-wrong1') {
        actionRowHTML = `
          <button class="pc-action-pill gold" data-action="proceed" type="button">
            ${state.phase === 'revealed-right' && state.rung >= LADDER.length - 1 ? tr.viewResult : tr.nextQ}
          </button>
        `;
      } else if (state.phase === 'revealed-out') {
        actionRowHTML = `
          <button class="pc-action-pill gold" data-action="proceed" type="button">${tr.viewResult}</button>
        `;
      }

      const answersHTML = q.options
        .map((opt, idx) => {
          const cls = ['pc-answer'];
          const isRemoved = state.removedSet.has(idx);
          if (isRemoved) cls.push('removed');
          if (!isRevealed && state.selectedIdx === idx) cls.push('pending');
          if (isRevealed) {
            if (idx === q.answerIndex) {
              cls.push(state.selectedIdx === idx ? 'is-correct' : 'show-correct');
            } else if (state.selectedIdx === idx) {
              cls.push('is-wrong');
            }
          }
          const pollPct = state.pollData ? state.pollData[idx] : null;
          return `
            <button class="${cls.join(' ')}" data-answer="${idx}" type="button" ${isRemoved || isRevealed ? 'disabled' : ''}>
              ${pollPct !== null && !isRemoved ? `<span class="pc-poll-bar" style="width:${pollPct}%"></span>` : ''}
              <span class="pc-ans-letter">${LETTERS[idx]}</span>
              <span class="pc-ans-text">${opt}</span>
              ${pollPct !== null && !isRemoved ? `<span class="pc-poll-pct">${pollPct}%</span>` : ''}
            </button>
          `;
        })
        .join('');

      return `
        <div class="pc-hud">
          <div class="pc-score-box">
            <span>${tr.youHave}</span>
            <strong>${fmtNum(state.score)}</strong>
            <span>${tr.ptsUnit}</span>
          </div>
          <div class="pc-hud-mid">
            <div>${tr.qOf(state.rung + 1)}</div>
            <div class="pc-playing-for">${tr.playingFor(LADDER[state.rung])}</div>
            <div class="pc-chances">${tr.chances(state.chances)}</div>
          </div>
          <div class="pc-hud-right">
            <button class="pc-pill-btn" data-action="open-help" type="button">? ${tr.helpBtn}</button>
            <button class="pc-pill-btn" data-action="toggle-sound" type="button">
              ${state.soundOn ? '🔊 ' + tr.soundOn : '🔇 ' + tr.soundOff}
            </button>
          </div>
        </div>

        <div class="pc-play-grid">
          <!-- Left: Character + Speech Bubble + Lifelines -->
          <div class="pc-col-left">
            <div class="pc-avatar-wrap">
              ${state.speaker === 'expert' ? PORTRAIT_EXPERT : PORTRAIT_HOST}
            </div>
            <div class="pc-bubble">
              <div class="pc-bubble-speaker">${state.speaker === 'expert' ? tr.expertName : tr.hostName}</div>
              <div>${state.bubbleText}</div>
            </div>
            <div class="pc-lifelines">
              <button class="pc-life-btn ${state.lifelines.fifty ? 'used' : ''}" data-action="life-50" type="button" ${state.lifelines.fifty || isRevealed ? 'disabled' : ''}>
                <span class="pc-life-ico">50</span>
                <span>${tr.life50} ${state.lifelines.fifty ? tr.usedTag : ''}</span>
              </button>
              <button class="pc-life-btn ${state.lifelines.poll ? 'used' : ''}" data-action="life-poll" type="button" ${state.lifelines.poll || isRevealed ? 'disabled' : ''}>
                <span class="pc-life-ico">📊</span>
                <span>${tr.lifePoll} ${state.lifelines.poll ? tr.usedTag : ''}</span>
              </button>
              <button class="pc-life-btn ${state.lifelines.expert ? 'used' : ''}" data-action="life-expert" type="button" ${state.lifelines.expert || isRevealed ? 'disabled' : ''}>
                <span class="pc-life-ico">🎓</span>
                <span>${tr.lifeExpert} ${state.lifelines.expert ? tr.usedTag : ''}</span>
              </button>
            </div>
          </div>

          <!-- Center: Question + Answers + Actions + Feedback -->
          <div class="pc-col-center">
            <div class="pc-question-card">${qText}</div>
            <div class="pc-answers-grid">${answersHTML}</div>
            <div class="pc-action-row">${actionRowHTML}</div>
            ${
              state.feedback
                ? `<div class="pc-feedback ${state.feedback.ok ? 'ok' : 'bad'}">${state.feedback.text}</div>`
                : `<div class="pc-kbd-hint">${tr.kbdHint}</div>`
            }
          </div>

          <!-- Right: 15-Rung Ladder -->
          <div class="pc-ladder">${ladderHTML}</div>
        </div>
      `;
    }

    function renderEndHTML() {
      const tr = t();
      const title =
        state.endReason === 'win'
          ? tr.endWinTitle
          : state.endReason === 'walk'
            ? tr.endWalkTitle
            : tr.endOverTitle;

      const usedList = [];
      if (state.lifelines.fifty) usedList.push(tr.life50);
      if (state.lifelines.poll) usedList.push(tr.lifePoll);
      if (state.lifelines.expert) usedList.push(tr.lifeExpert);

      const highestText =
        state.highestRungPassed >= 0
          ? `${fmtNum(LADDER[state.highestRungPassed])} (${tr.qOf(state.highestRungPassed + 1)})`
          : '0';

      const reviewHTML = state.reviewItems.length
        ? state.reviewItems
            .map((item) => {
              const q = item.q;
              const qText = state.lang === 'zh' ? q.zh : q.en;
              const exp = state.lang === 'zh' ? q.explainZh : q.explainEn;
              const ans = q.options[q.answerIndex];
              return `
                <div class="pc-review-item ${item.type === 'missed' ? 'missed' : ''}">
                  <div class="pc-review-tag">${item.type === 'missed' ? tr.missedTag : tr.unansweredTag}</div>
                  <div class="pc-review-q">${qText}</div>
                  <div class="pc-review-ans">${tr.correctAnsLabel}<strong>${ans}</strong></div>
                  <div class="pc-review-exp">${exp}</div>
                </div>
              `;
            })
            .join('')
        : `<p class="pc-review-empty">${tr.reviewEmpty}</p>`;

      return `
        <div class="pc-end-card">
          <div class="pc-end-main">
            <h2 class="pc-end-title">${title}</h2>
            <div class="pc-end-host">
              <div class="pc-end-avatar">${PORTRAIT_HOST}</div>
              <div class="pc-bubble">${state.bubbleText}</div>
            </div>
            <div class="pc-end-score-label">${tr.pointsWon}</div>
            <div class="pc-end-score">${fmtNum(state.score)}</div>
            <div class="pc-end-stats">
              <div class="pc-end-stat">
                <span>${tr.highestRung}</span>
                <strong>${highestText}</strong>
              </div>
              <div class="pc-end-stat">
                <span>${tr.lifelinesUsed}</span>
                <strong>${usedList.length ? usedList.join('、') : tr.none}</strong>
              </div>
            </div>
            <div class="pc-end-actions">
              <button class="pc-action-pill gold" data-action="replay" type="button">${tr.playAgain}</button>
              <button class="pc-action-pill" data-action="choose-level" type="button">${tr.chooseLevel}</button>
              <button class="pc-action-pill" data-action="go-home" type="button">${tr.homeBtn}</button>
            </div>
          </div>

          <div class="pc-end-side">
            <h3>${tr.reviewTitle}</h3>
            <div class="pc-review-list">${reviewHTML}</div>
          </div>
        </div>
      `;
    }

    function renderHelpModalHTML() {
      if (!state.showHelp) return '';
      const tr = t();
      return `
        <div class="pc-modal-overlay">
          <div class="pc-modal-card">
            <h3>${tr.helpTitle}</h3>
            <ol class="pc-help-list">
              ${tr.steps.map((s) => `<li>${s}</li>`).join('')}
            </ol>
            <button class="pc-action-pill gold" data-action="close-help" type="button">${tr.backToGame}</button>
          </div>
        </div>
      `;
    }

    function render() {
      let bodyHTML = '';
      if (state.screen === 'home') bodyHTML = renderHomeHTML();
      else if (state.screen === 'start') bodyHTML = renderStartHTML();
      else if (state.screen === 'play') bodyHTML = renderPlayHTML();
      else bodyHTML = renderEndHTML();

      container.innerHTML = `
        <div class="pc-studio">
          <div class="pc-beam pc-beam-1" aria-hidden="true"></div>
          <div class="pc-beam pc-beam-2" aria-hidden="true"></div>
          <div class="pc-beam pc-beam-3" aria-hidden="true"></div>
          <div class="pc-stage-content">
            ${bodyHTML}
          </div>
          ${renderHelpModalHTML()}
        </div>
      `;
    }

    // Event delegation
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;

      if (btn.dataset.langStart) {
        state.lang = btn.dataset.langStart;
        state.screen = 'start';
        render();
        return;
      }

      if (btn.dataset.startLevel) {
        startLevel(Number(btn.dataset.startLevel));
        return;
      }

      if (btn.dataset.answer !== undefined) {
        selectAnswer(Number(btn.dataset.answer));
        return;
      }

      switch (btn.dataset.action) {
        case 'go-home':
          state.screen = 'home';
          render();
          break;
        case 'choose-level':
          state.screen = 'start';
          render();
          break;
        case 'replay':
          startLevel(state.levelId);
          break;
        case 'toggle-sound':
          state.soundOn = !state.soundOn;
          render();
          break;
        case 'open-help':
          state.showHelp = true;
          render();
          break;
        case 'close-help':
          state.showHelp = false;
          render();
          break;
        case 'cancel-sel':
          cancelSelection();
          break;
        case 'lock-in':
          lockInAnswer();
          break;
        case 'ask-walk':
          state.phase = 'walk-confirm';
          render();
          break;
        case 'cancel-walk':
          state.phase = 'choose';
          render();
          break;
        case 'confirm-walk':
          confirmWalkAway();
          break;
        case 'proceed':
          proceedAfterReveal();
          break;
        case 'life-50':
          useFifty();
          break;
        case 'life-poll':
          usePoll();
          break;
        case 'life-expert':
          useExpert();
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

  global.PercentageChallengeGame = { mount };
})(window);
