(function (global) {
  'use strict';

  const STORAGE_KEY_BEST = 'jffm_s3_geom_best_v1';

  // ============================================================
  // Procedural Sound Effects (Web Audio API)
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
      if (kind === 'draw') tone(560, 0, 0.09, 'triangle', 0.06);
      else if (kind === 'lock') { tone(440, 0, 0.07, 'sine', 0.06); tone(660, 0.06, 0.1, 'sine', 0.06); }
      else if (kind === 'pass') { tone(523, 0, 0.12, 'triangle', 0.08); tone(659, 0.1, 0.12, 'triangle', 0.08); tone(784, 0.2, 0.24, 'triangle', 0.09); }
      else if (kind === 'fail') { tone(240, 0, 0.14, 'sawtooth', 0.05); tone(190, 0.12, 0.22, 'sawtooth', 0.05); }
    } catch (_) {
      // ignore
    }
  }

  // ============================================================
  // 2D Vector & Triangle Geometry Math
  // ============================================================
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const scale = (v, s) => ({ x: v.x * s, y: v.y * s });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const len = (v) => Math.hypot(v.x, v.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const unit = (v) => {
    const l = len(v) || 1;
    return { x: v.x / l, y: v.y / l };
  };
  const perpVec = (v) => ({ x: -v.y, y: v.x });

  function lineIntersect(p1, d1, p2, d2) {
    const denom = cross(d1, d2);
    if (Math.abs(denom) < 1e-7) return null;
    const t = cross(sub(p2, p1), d2) / denom;
    return add(p1, scale(d1, t));
  }

  function projectOnLine(P, A, B) {
    const ab = sub(B, A);
    const ab2 = dot(ab, ab) || 1;
    const t = dot(sub(P, A), ab) / ab2;
    const F = add(A, scale(ab, t));
    return { foot: F, t, d: dist(P, F) };
  }

  function pointInTriangle(P, A, B, C) {
    const c1 = cross(sub(B, A), sub(P, A));
    const c2 = cross(sub(C, B), sub(P, B));
    const c3 = cross(sub(A, C), sub(P, C));
    const hasNeg = c1 < -1e-4 || c2 < -1e-4 || c3 < -1e-4;
    const hasPos = c1 > 1e-4 || c2 > 1e-4 || c3 > 1e-4;
    return !(hasNeg && hasPos) && Math.abs(c1) > 1e-2 && Math.abs(c2) > 1e-2 && Math.abs(c3) > 1e-2;
  }

  function angleDeg(U, V, W) {
    const u = unit(sub(U, V));
    const w = unit(sub(W, V));
    const c = Math.max(-1, Math.min(1, dot(u, w)));
    return (Math.acos(c) * 180) / Math.PI;
  }

  function triangleKind(A, B, C) {
    const aA = angleDeg(B, A, C);
    const aB = angleDeg(A, B, C);
    const aC = angleDeg(A, C, B);
    const maxA = Math.max(aA, aB, aC);
    if (Math.abs(maxA - 90) < 1.2) return { type: 'right', maxDeg: 90 };
    if (maxA > 90) return { type: 'obtuse', maxDeg: Math.round(maxA) };
    return { type: 'acute', maxDeg: Math.round(maxA) };
  }

  function generateTriangle(desiredType) {
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    if (desiredType === 'right') {
      const A = { x: 110, y: 210 };
      const w = rand(145, 200);
      const h = rand(115, 165);
      const B = { x: A.x + w, y: A.y };
      const C = { x: A.x, y: A.y - h };
      return [A, B, C];
    }
    if (desiredType === 'obtuse') {
      const A = { x: 135, y: 210 };
      const B = { x: 315, y: 210 };
      const C = { x: rand(65, 95), y: rand(75, 115) };
      return [A, B, C];
    }
    // Acute
    const A = { x: 95, y: 215 };
    const B = { x: 310, y: 210 };
    const C = { x: rand(165, 240), y: rand(55, 95) };
    return [A, B, C];
  }

  // Exact centres
  function getIncentre(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const s = a + b + c;
    return {
      x: (a * A.x + b * B.x + c * C.x) / s,
      y: (a * A.y + b * B.y + c * C.y) / s
    };
  }

  function getCentroid(A, B, C) {
    return { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
  }

  function getCircumcentre(A, B, C) {
    const m1 = mid(A, B), d1 = perpVec(sub(B, A));
    const m2 = mid(B, C), d2 = perpVec(sub(C, B));
    return lineIntersect(m1, d1, m2, d2);
  }

  function getOrthocentre(A, B, C) {
    const fA = projectOnLine(A, B, C).foot;
    const fB = projectOnLine(B, C, A).foot;
    return lineIntersect(A, sub(fA, A), B, sub(fB, B));
  }

  function getTargetCentre(centreType, A, B, C) {
    if (centreType === 'incentre') return getIncentre(A, B, C);
    if (centreType === 'circumcentre') return getCircumcentre(A, B, C);
    if (centreType === 'centroid') return getCentroid(A, B, C);
    return getOrthocentre(A, B, C);
  }

  // Construction line descriptor: { tool, targetIdx, p1, p2, dir, origin, foot, extSeg, midPt, sidePts }
  function buildConstructionLine(tool, targetIdx, tri) {
    const [A, B, C] = tri;
    const verts = [A, B, C];
    const sides = [[A, B], [B, C], [C, A]];

    if (tool === 'bisector') {
      const V = verts[targetIdx];
      const U = verts[(targetIdx + 1) % 3];
      const W = verts[(targetIdx + 2) % 3];
      const d = unit(add(unit(sub(U, V)), unit(sub(W, V))));
      const hit = lineIntersect(V, d, U, sub(W, U)) || add(V, scale(d, 180));
      return { tool, targetIdx, origin: V, dir: d, p1: V, p2: hit, u: U, w: W };
    }

    if (tool === 'median') {
      const V = verts[targetIdx];
      const U = verts[(targetIdx + 1) % 3];
      const W = verts[(targetIdx + 2) % 3];
      const M = mid(U, W);
      const d = unit(sub(M, V));
      return { tool, targetIdx, origin: V, dir: d, p1: V, p2: M, midPt: M, sidePts: [U, W] };
    }

    if (tool === 'perp') {
      const [U, V] = sides[targetIdx];
      const M = mid(U, V);
      const d = unit(perpVec(sub(V, U)));
      return {
        tool,
        targetIdx,
        origin: M,
        dir: d,
        p1: add(M, scale(d, -260)),
        p2: add(M, scale(d, 260)),
        midPt: M,
        sidePts: [U, V]
      };
    }

    // altitude
    const V = verts[targetIdx];
    const U = verts[(targetIdx + 1) % 3];
    const W = verts[(targetIdx + 2) % 3];
    const proj = projectOnLine(V, U, W);
    const F = proj.foot;
    const rawDir = sub(F, V);
    const d = len(rawDir) > 1e-4 ? unit(rawDir) : unit(perpVec(sub(W, U)));
    let extSeg = null;
    if (proj.t < 0) extSeg = [U, F];
    else if (proj.t > 1) extSeg = [W, F];
    return {
      tool,
      targetIdx,
      origin: V,
      dir: d,
      p1: add(V, scale(d, -160)),
      p2: add(F, scale(d, 200)),
      foot: F,
      extSeg,
      sidePts: [U, W]
    };
  }

  // ============================================================
  // 12-Level Mission Pool (3 per centre, shuffled each run)
  // ============================================================
  const MISSION_POOL = [
    // Incentre (3)
    {
      centre: 'incentre',
      tool: 'bisector',
      triType: 'acute',
      zh: '玻璃展館要建一座最大的圓形舞台，讓它同時貼合三面牆。找出圓心位置。',
      en: 'Build the largest circular stage inside the triangular hall touching all 3 walls. Find its centre.'
    },
    {
      centre: 'incentre',
      tool: 'bisector',
      triType: 'right',
      zh: '找出這個三角形的內心 I（到三條邊距離相等的點）。',
      en: 'Find the incentre I of this triangle (equidistant from all three sides).'
    },
    {
      centre: 'incentre',
      tool: 'bisector',
      triType: 'obtuse',
      zh: '廣場要鋪一張最大的圓形地毯，使圓形邊緣剛好接觸三條邊界。標出圓心。',
      en: 'Place the largest circular carpet that just touches all 3 borders. Locate its centre.'
    },
    // Circumcentre (3)
    {
      centre: 'circumcentre',
      tool: 'perp',
      triType: 'acute',
      zh: '在三個頂點各有一座射燈，要建一個總控站 P 使 PA = PB = PC。',
      en: 'Three spotlights stand at A, B, and C. Place a hub P so that PA = PB = PC.'
    },
    {
      centre: 'circumcentre',
      tool: 'perp',
      triType: 'right',
      zh: '找出這個直角三角形的外心 O（外接圓的圓心）。',
      en: 'Find the circumcentre O of this right-angled triangle (centre of the circumcircle).'
    },
    {
      centre: 'circumcentre',
      tool: 'perp',
      triType: 'obtuse',
      zh: '三個消防栓位於 A、B、C，要設一個水泵站到三者的距離完全相等。',
      en: 'Three hydrants stand at A, B, and C. Place a pump station equidistant from all three.'
    },
    // Centroid (3)
    {
      centre: 'centroid',
      tool: 'median',
      triType: 'acute',
      zh: '把這塊三角形木板放在一根針尖上保持水平平衡，找出平衡點（重心 G）。',
      en: 'Balance this triangular board horizontally on a single pin. Find the balance point (centroid G).'
    },
    {
      centre: 'centroid',
      tool: 'median',
      triType: 'right',
      zh: '找出一點 G，使它把每條中線分成 2 : 1 兩段。',
      en: 'Find point G that divides every median in a 2 : 1 ratio.'
    },
    {
      centre: 'centroid',
      tool: 'median',
      triType: 'obtuse',
      zh: '吊起這塊鈍角三角形廣告牌並保持水平，找出唯一的重心掛點。',
      en: 'Suspend this obtuse triangular sign flat from one point. Find its centre of gravity.'
    },
    // Orthocentre (3)
    {
      centre: 'orthocentre',
      tool: 'altitude',
      triType: 'acute',
      zh: '從三個頂點發射雷射光束，各自垂直射向對邊，找出三條光束的交點（垂心 H）。',
      en: 'Fire three laser beams from A, B, and C perpendicular to each opposite side. Find their intersection (orthocentre H).'
    },
    {
      centre: 'orthocentre',
      tool: 'altitude',
      triType: 'right',
      zh: '找出這個三角形的垂心 H（三條高線的交點）。',
      en: 'Find the orthocentre H of this triangle (the intersection of its three altitudes).'
    },
    {
      centre: 'orthocentre',
      tool: 'altitude',
      triType: 'obtuse',
      zh: '找出三個頂點各自向對邊（或其延長線）所作垂線的交點。它不一定在三角形內。',
      en: 'Find the intersection of the perpendiculars from each vertex to the opposite side (or its extension).'
    }
  ];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ============================================================
  // I18N
  // ============================================================
  const I18N = {
    zh: {
      title: '幾何核心工程師',
      startDesc: '選對構造線，畫兩條找出中心，再啟動測試。每個任務只有三次測試機會。',
      startBtn: '開始工程',
      level: (n, tot) => `關卡 ${n} / ${tot}`,
      score: (s) => `得分 ${s}`,
      linesTries: (l, tr) => `構造線 ${l}/2 · 機會 ${tr}`,
      pickToolFirst: '先選一種構造線',
      clickVertex: (tName) => `點選一個頂點畫出${tName}`,
      clickSide: (tName) => `點選一條邊畫出${tName}`,
      locked: '交點已鎖定，請按「啟動測試」',
      clearBtn: '清除',
      testBtn: '啟動測試',
      nextBtn: '下一關 →',
      reportBtn: '查看報告 →',
      kinds: { acute: '銳角三角形', right: '直角三角形', obtuse: '鈍角三角形' },
      maxAngle: (d) => `最大角 ${d}°`,
      tools: {
        bisector: { name: '角平分線', sub: '點頂點' },
        perp: { name: '垂直平分線', sub: '點邊' },
        median: { name: '中線', sub: '點頂點' },
        altitude: { name: '高線', sub: '點頂點' }
      },
      centres: {
        incentre: '內心',
        circumcentre: '外心',
        centroid: '重心',
        orthocentre: '垂心'
      },
      toolHints: {
        incentre: '提示：要到三條邊距離相等，應使用「角平分線」求內心 I。',
        circumcentre: '提示：要到三個頂點距離相等，應使用「垂直平分線」求外心 O。',
        centroid: '提示：重心是平衡點，應使用「中線」求重心 G。',
        orthocentre: '提示：要從頂點垂直射向對邊，應使用「高線」求垂心 H。'
      },
      passMsg: {
        incentre: (r) => `測試通過！P 到三條邊的垂直距離皆為 ${r}，圓形完美內切。第三條角平分線亦必交於同點！`,
        circumcentre: (r) => `測試通過！PA = PB = PC = ${r}，外接圓精準通過三個頂點！`,
        centroid: () => '測試通過！木板在 P (= G) 上完全平衡不傾斜，三條中線必交於重心！',
        orthocentre: () => '測試通過！三條射線均與對邊呈 90° 垂直，三條高線交於垂心 H！'
      },
      failMix: '你混用了兩種不同的構造線！只有同一類構造線才會共點於對應的心。',
      failOutIncentre: 'P 在三角形外面，圓放不進三角形內。',
      failGeneric: '想一想：任務要求的性質，屬於哪一個心？',
      failOutOfTries: (tName, cName) => `三次機會用完。答案：用「${tName}」找出${cName}（圖上已以綠色虛線顯示全部三條線）。`,
      reportTitle: '工程報告',
      firstTrySub: (n) => `首次測試即成功：${n} / 12 關`,
      bestLine: (b) => `歷史最高分：${b} 分`,
      backHome: '回首頁',
      playAgain: '再玩一次'
    },
    en: {
      title: 'Geometry Centre Engineer',
      startDesc: 'Pick the right construction line, draw two to find the centre, then run the test. You get three tests per task.',
      startBtn: 'Start Building',
      level: (n, tot) => `Level ${n} / ${tot}`,
      score: (s) => `Score ${s}`,
      linesTries: (l, tr) => `Lines ${l}/2 · Tries ${tr}`,
      pickToolFirst: 'Pick a construction line first',
      clickVertex: (tName) => `Click a vertex to draw ${tName}`,
      clickSide: (tName) => `Click a side to draw ${tName}`,
      locked: 'Intersection locked — click Run test',
      clearBtn: 'Clear',
      testBtn: 'Run test',
      nextBtn: 'Next level →',
      reportBtn: 'View report →',
      kinds: { acute: 'Acute triangle', right: 'Right triangle', obtuse: 'Obtuse triangle' },
      maxAngle: (d) => `Max angle ${d}°`,
      tools: {
        bisector: { name: 'Angle bisector', sub: 'Pick vertex' },
        perp: { name: 'Perp. bisector', sub: 'Pick side' },
        median: { name: 'Median', sub: 'Pick vertex' },
        altitude: { name: 'Altitude', sub: 'Pick vertex' }
      },
      centres: {
        incentre: 'Incentre',
        circumcentre: 'Circumcentre',
        centroid: 'Centroid',
        orthocentre: 'Orthocentre'
      },
      toolHints: {
        incentre: 'Hint: Equidistant from the 3 sides → use Angle bisectors for the Incentre I.',
        circumcentre: 'Hint: Equidistant from the 3 vertices → use Perp. bisectors for the Circumcentre O.',
        centroid: 'Hint: Balance point → use Medians for the Centroid G.',
        orthocentre: 'Hint: Perpendicular from vertices to opposite sides → use Altitudes for the Orthocentre H.'
      },
      passMsg: {
        incentre: (r) => `Test passed! All 3 perpendicular distances equal ${r}. The 3rd angle bisector also meets here!`,
        circumcentre: (r) => `Test passed! PA = PB = PC = ${r}. The circumcircle passes through all 3 vertices!`,
        centroid: () => 'Test passed! The triangle balances perfectly at G, where all 3 medians concur!',
        orthocentre: () => 'Test passed! All 3 rays meet the opposite sides at 90° — concurrent at orthocentre H!'
      },
      failMix: 'You mixed two different construction tools! Only lines of the same type concur at a centre.',
      failOutIncentre: 'P lies outside the triangle, so an inscribed circle cannot fit inside.',
      failGeneric: 'Think: which centre has the property the task asks for?',
      failOutOfTries: (tName, cName) => `Out of tries. Answer: use "${tName}" to find the ${cName} (all 3 lines shown in green).`,
      reportTitle: 'Engineering Report',
      firstTrySub: (n) => `Passed on 1st test: ${n} / 12 levels`,
      bestLine: (b) => `Best score: ${b}`,
      backHome: 'Home',
      playAgain: 'Play again'
    }
  };

  // ============================================================
  // SVG Helper for Right-Angle Tick & Segment Ticks
  // ============================================================
  function rightAnglePath(F, dirA, dirB, sz = 9) {
    const u = scale(unit(dirA), sz);
    const v = scale(unit(dirB), sz);
    const p1 = add(F, u);
    const p2 = add(p1, v);
    const p3 = add(F, v);
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
  }

  // ============================================================
  // Game Mount Factory
  // ============================================================
  function mount(container) {
    const state = {
      screen: 'start', // 'start' | 'play' | 'end'
      lang: 'zh',
      muted: false,
      missions: [],
      levelIdx: 0,
      score: 0,
      triesLeft: 3,
      firstTryTotal: 0,
      firstTryByCentre: { incentre: 0, circumcentre: 0, centroid: 0, orthocentre: 0 },
      tri: generateTriangle('acute'),
      activeTool: null, // 'bisector' | 'perp' | 'median' | 'altitude'
      lines: [],
      intersection: null,
      testResult: null, // { pass: bool, fxType, data, msg, bonus }
      revealAllCorrect: false,
      swingAngle: 0
    };

    function t() {
      return I18N[state.lang];
    }

    function loadLevel(idx) {
      state.levelIdx = idx;
      const m = state.missions[idx];
      state.tri = generateTriangle(m.triType);
      state.triesLeft = 3;
      state.activeTool = null;
      state.lines = [];
      state.intersection = null;
      state.testResult = null;
      state.revealAllCorrect = false;
      state.swingAngle = 0;
    }

    function startRun() {
      state.missions = shuffle(MISSION_POOL);
      state.score = 0;
      state.firstTryTotal = 0;
      state.firstTryByCentre = { incentre: 0, circumcentre: 0, centroid: 0, orthocentre: 0 };
      state.screen = 'play';
      loadLevel(0);
      render();
    }

    function selectTool(tool) {
      if (state.lines.length >= 2 || (state.testResult && state.testResult.pass) || state.revealAllCorrect) return;
      state.activeTool = tool;
      state.testResult = null;
      state.swingAngle = 0;
      render();
    }

    function addLineAtTarget(targetIdx) {
      if (!state.activeTool || state.lines.length >= 2) return;
      // Avoid duplicate same tool + same target
      if (state.lines.some((l) => l.tool === state.activeTool && l.targetIdx === targetIdx)) return;

      const ln = buildConstructionLine(state.activeTool, targetIdx, state.tri);
      state.lines.push(ln);
      state.testResult = null;
      state.swingAngle = 0;

      if (state.lines.length === 2) {
        const [l1, l2] = state.lines;
        state.intersection = lineIntersect(l1.origin, l1.dir, l2.origin, l2.dir);
        playSfx('lock', state.muted);
      } else {
        playSfx('draw', state.muted);
      }
      render();
    }

    function clearLines() {
      if (state.testResult && state.testResult.pass) return;
      if (state.revealAllCorrect) return;
      state.lines = [];
      state.intersection = null;
      state.testResult = null;
      state.swingAngle = 0;
      render();
    }

    function runTest() {
      if (state.lines.length < 2 || !state.intersection) return;
      const tr = t();
      const m = state.missions[state.levelIdx];
      const [A, B, C] = state.tri;
      const P = state.intersection;
      const targetPt = getTargetCentre(m.centre, A, B, C);
      const sameTool = state.lines[0].tool === state.lines[1].tool;
      const rightTool = sameTool && state.lines[0].tool === m.tool;
      const isPass = rightTool && targetPt && dist(P, targetPt) < 3.5;

      // Measure simulation data
      const fxData = {};
      if (m.centre === 'incentre') {
        const pAB = projectOnLine(P, A, B);
        const pBC = projectOnLine(P, B, C);
        const pCA = projectOnLine(P, C, A);
        fxData.inside = pointInTriangle(P, A, B, C);
        fxData.projs = [pAB, pBC, pCA];
        fxData.r = Math.min(pAB.d, pBC.d, pCA.d);
      } else if (m.centre === 'circumcentre') {
        fxData.dA = dist(P, A);
        fxData.dB = dist(P, B);
        fxData.dC = dist(P, C);
      } else if (m.centre === 'centroid') {
        const G = getCentroid(A, B, C);
        fxData.G = G;
        if (!isPass) {
          // Swing triangle around P so G hangs straight down (+Y)
          const ang = Math.atan2(G.y - P.y, G.x - P.x);
          const deltaDeg = ((Math.PI / 2 - ang) * 180) / Math.PI;
          state.swingAngle = deltaDeg;
        }
      } else {
        // Orthocentre: rays from A, B, C through P to opposite sides
        const rays = [
          { V: A, U: B, W: C },
          { V: B, U: C, W: A },
          { V: C, U: A, W: B }
        ].map(({ V, U, W }) => {
          const dir = sub(P, V);
          const hit = len(dir) > 1e-4 ? lineIntersect(V, dir, U, sub(W, U)) : projectOnLine(V, U, W).foot;
          const foot = hit || projectOnLine(V, U, W).foot;
          const ang = len(dir) > 1e-4 ? angleDeg(V, foot, U) : 90;
          const minAng = Math.min(ang, 180 - ang);
          return { V, foot, angle: minAng, ok: Math.abs(minAng - 90) < 1.5 };
        });
        fxData.rays = rays;
      }

      if (isPass) {
        const bonus = state.triesLeft === 3 ? 100 : state.triesLeft === 2 ? 60 : 30;
        state.score += bonus;
        if (state.triesLeft === 3) {
          state.firstTryTotal += 1;
          state.firstTryByCentre[m.centre] += 1;
        }
        let msg = '';
        if (m.centre === 'incentre') msg = tr.passMsg.incentre(fxData.r.toFixed(1));
        else if (m.centre === 'circumcentre') msg = tr.passMsg.circumcentre(fxData.dA.toFixed(1));
        else if (m.centre === 'centroid') msg = tr.passMsg.centroid();
        else msg = tr.passMsg.orthocentre();

        state.testResult = { pass: true, fxType: m.centre, data: fxData, msg, bonus };
        playSfx('pass', state.muted);
      } else {
        state.triesLeft -= 1;
        let msg = '';
        if (!sameTool) {
          msg = tr.failMix;
        } else if (m.centre === 'incentre' && !fxData.inside) {
          msg = tr.failOutIncentre;
        } else {
          msg = state.triesLeft === 2 ? tr.failGeneric : tr.toolHints[m.centre];
        }

        if (state.triesLeft <= 0) {
          state.revealAllCorrect = true;
          msg = tr.failOutOfTries(tr.tools[m.tool].name, tr.centres[m.centre]);
        }

        state.testResult = { pass: false, fxType: m.centre, data: fxData, msg, bonus: 0 };
        playSfx('fail', state.muted);
      }

      render();
    }

    function nextLevel() {
      if (state.levelIdx >= state.missions.length - 1) {
        try {
          const prev = Number(global.localStorage.getItem(STORAGE_KEY_BEST) || '0');
          if (state.score > prev) global.localStorage.setItem(STORAGE_KEY_BEST, String(state.score));
        } catch (_) {}
        state.screen = 'end';
        render();
        return;
      }
      loadLevel(state.levelIdx + 1);
      render();
    }

    // ============================================================
    // Render SVG Board
    // ============================================================
    function renderBoardSVG() {
      const [A, B, C] = state.tri;
      const m = state.missions[state.levelIdx];
      const pts = [A, B, C];
      if (state.intersection) pts.push(state.intersection);
      if (state.testResult && state.testResult.pass) {
        const tc = getTargetCentre(m.centre, A, B, C);
        if (tc) pts.push(tc);
      }

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      pts.forEach((p) => {
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      });
      const pad = 65;
      const vbX = Math.max(-180, minX - pad);
      const vbY = Math.max(-180, minY - pad);
      const vbW = Math.min(820, Math.max(360, maxX - minX + pad * 2));
      const vbH = Math.min(620, Math.max(260, maxY - minY + pad * 2));

      const lineColor = {
        bisector: '#4fd1ff',
        perp: '#b69cff',
        median: '#ffb547',
        altitude: '#ff7eb6'
      };

      // Drawn user lines
      const userLinesSVG = state.lines
        .map((ln) => {
          const col = lineColor[ln.tool];
          let extra = '';
          if (ln.midPt) {
            extra += `<circle cx="${ln.midPt.x.toFixed(1)}" cy="${ln.midPt.y.toFixed(1)}" r="3.5" fill="${col}" />`;
          }
          if (ln.tool === 'perp' && ln.sidePts) {
            const sideDir = sub(ln.sidePts[1], ln.sidePts[0]);
            extra += `<path d="${rightAnglePath(ln.midPt, sideDir, ln.dir, 8)}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
          }
          if (ln.tool === 'altitude' && ln.foot && ln.sidePts) {
            const sideDir = sub(ln.sidePts[1], ln.sidePts[0]);
            extra += `<path d="${rightAnglePath(ln.foot, sideDir, sub(ln.origin, ln.foot), 8)}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
            if (ln.extSeg) {
              extra += `<line x1="${ln.extSeg[0].x.toFixed(1)}" y1="${ln.extSeg[0].y.toFixed(1)}" x2="${ln.extSeg[1].x.toFixed(1)}" y2="${ln.extSeg[1].y.toFixed(1)}" stroke="rgba(180,205,235,0.45)" stroke-dasharray="5 4" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
            }
          }
          return `
            <line x1="${ln.p1.x.toFixed(1)}" y1="${ln.p1.y.toFixed(1)}" x2="${ln.p2.x.toFixed(1)}" y2="${ln.p2.y.toFixed(1)}"
              stroke="${col}" stroke-width="2.2" vector-effect="non-scaling-stroke" />
            ${extra}
          `;
        })
        .join('');

      // Green dashed reveal line(s): 3rd line on pass, or all 3 on 3rd fail
      let revealSVG = '';
      if (state.testResult && state.testResult.pass) {
        const usedIdx = new Set(state.lines.map((l) => l.targetIdx));
        for (let i = 0; i < 3; i++) {
          if (!usedIdx.has(i)) {
            const ln = buildConstructionLine(m.tool, i, state.tri);
            revealSVG += `<line x1="${ln.p1.x.toFixed(1)}" y1="${ln.p1.y.toFixed(1)}" x2="${ln.p2.x.toFixed(1)}" y2="${ln.p2.y.toFixed(1)}" stroke="#5ef2a0" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>`;
          }
        }
      } else if (state.revealAllCorrect) {
        for (let i = 0; i < 3; i++) {
          const ln = buildConstructionLine(m.tool, i, state.tri);
          revealSVG += `<line x1="${ln.p1.x.toFixed(1)}" y1="${ln.p1.y.toFixed(1)}" x2="${ln.p2.x.toFixed(1)}" y2="${ln.p2.y.toFixed(1)}" stroke="#5ef2a0" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>`;
        }
      }

      // Simulation FX overlay
      let fxSVG = '';
      if (state.testResult && state.intersection) {
        const P = state.intersection;
        const { fxType, data, pass } = state.testResult;
        const okCol = '#5ef2a0';
        const badCol = '#ff6b6b';

        if (fxType === 'incentre' && data.inside) {
          fxSVG += `<circle cx="${P.x.toFixed(1)}" cy="${P.y.toFixed(1)}" r="${data.r.toFixed(1)}" fill="rgba(79,209,255,0.12)" stroke="${pass ? okCol : badCol}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
          data.projs.forEach((pr) => {
            const col = pass || Math.abs(pr.d - data.r) < 1 ? okCol : badCol;
            const mp = mid(P, pr.foot);
            fxSVG += `<line x1="${P.x.toFixed(1)}" y1="${P.y.toFixed(1)}" x2="${pr.foot.x.toFixed(1)}" y2="${pr.foot.y.toFixed(1)}" stroke="${col}" stroke-width="1.8" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`;
            fxSVG += `<text x="${mp.x.toFixed(1)}" y="${(mp.y - 4).toFixed(1)}" fill="${col}" font-size="11" font-weight="700" text-anchor="middle">${pr.d.toFixed(1)}</text>`;
          });
        } else if (fxType === 'circumcentre') {
          fxSVG += `<circle cx="${P.x.toFixed(1)}" cy="${P.y.toFixed(1)}" r="${data.dA.toFixed(1)}" fill="none" stroke="${pass ? okCol : badCol}" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>`;
          [[A, data.dA], [B, data.dB], [C, data.dC]].forEach(([V, d]) => {
            const col = pass ? okCol : badCol;
            const mp = mid(P, V);
            fxSVG += `<line x1="${P.x.toFixed(1)}" y1="${P.y.toFixed(1)}" x2="${V.x.toFixed(1)}" y2="${V.y.toFixed(1)}" stroke="${col}" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`;
            fxSVG += `<text x="${mp.x.toFixed(1)}" y="${(mp.y - 4).toFixed(1)}" fill="${col}" font-size="11" font-weight="700" text-anchor="middle">${d.toFixed(1)}</text>`;
          });
        } else if (fxType === 'centroid') {
          const G = data.G;
          fxSVG += `<line x1="${P.x.toFixed(1)}" y1="${(P.y - 40).toFixed(1)}" x2="${P.x.toFixed(1)}" y2="${(P.y + 85).toFixed(1)}" stroke="rgba(255,181,71,0.5)" stroke-dasharray="4 4" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
          fxSVG += `<circle cx="${G.x.toFixed(1)}" cy="${G.y.toFixed(1)}" r="4.5" fill="#5ef2a0"/>`;
          fxSVG += `<text x="${(G.x + 10).toFixed(1)}" y="${(G.y + 4).toFixed(1)}" fill="#5ef2a0" font-size="12" font-weight="700">G</text>`;
        } else if (fxType === 'orthocentre' && data.rays) {
          data.rays.forEach((ry) => {
            const col = ry.ok ? okCol : badCol;
            fxSVG += `<line x1="${ry.V.x.toFixed(1)}" y1="${ry.V.y.toFixed(1)}" x2="${ry.foot.x.toFixed(1)}" y2="${ry.foot.y.toFixed(1)}" stroke="${col}" stroke-width="1.8" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/>`;
            fxSVG += `<text x="${(ry.foot.x + 8).toFixed(1)}" y="${(ry.foot.y - 6).toFixed(1)}" fill="${col}" font-size="11" font-weight="700">${ry.angle.toFixed(1)}°</text>`;
          });
        }
      }

      // Interactive hit targets (vertices or side midpoints)
      let hitsSVG = '';
      if (state.activeTool && state.lines.length < 2 && !state.revealAllCorrect) {
        const col = lineColor[state.activeTool];
        if (state.activeTool === 'perp') {
          const sideMids = [mid(A, B), mid(B, C), mid(C, A)];
          const sideNames = ['AB', 'BC', 'CA'];
          sideMids.forEach((pt, idx) => {
            const used = state.lines.some((l) => l.tool === 'perp' && l.targetIdx === idx);
            if (used) return;
            hitsSVG += `
              <g class="gc-hit" data-hit="${idx}" role="button" tabindex="0" aria-label="Side ${sideNames[idx]}">
                <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="16" fill="transparent"/>
                <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="11" fill="rgba(182,156,255,0.2)" stroke="${col}" stroke-width="2" class="gc-hit-ring" vector-effect="non-scaling-stroke"/>
              </g>
            `;
          });
        } else {
          const vNames = ['A', 'B', 'C'];
          [A, B, C].forEach((pt, idx) => {
            const used = state.lines.some((l) => l.tool === state.activeTool && l.targetIdx === idx);
            if (used) return;
            hitsSVG += `
              <g class="gc-hit" data-hit="${idx}" role="button" tabindex="0" aria-label="Vertex ${vNames[idx]}">
                <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="18" fill="transparent"/>
                <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="12" fill="rgba(79,209,255,0.16)" stroke="${col}" stroke-width="2" class="gc-hit-ring" vector-effect="non-scaling-stroke"/>
              </g>
            `;
          });
        }
      }

      const P = state.intersection;
      const rotAttr =
        P && Math.abs(state.swingAngle) > 0.1
          ? `transform="rotate(${state.swingAngle.toFixed(1)} ${P.x.toFixed(1)} ${P.y.toFixed(1)})"`
          : '';

      const pMarkSVG = P
        ? `
          <circle cx="${P.x.toFixed(1)}" cy="${P.y.toFixed(1)}" r="10" fill="none" stroke="#ffb547" stroke-width="2" class="gc-pring" vector-effect="non-scaling-stroke"/>
          <circle cx="${P.x.toFixed(1)}" cy="${P.y.toFixed(1)}" r="4.5" fill="#ffb547"/>
          <text x="${(P.x + 10).toFixed(1)}" y="${(P.y - 8).toFixed(1)}" fill="#ffb547" font-size="13" font-weight="900">P</text>
        `
        : '';

      return `
        <svg class="gc-board-svg" viewBox="${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
          <g class="gc-rot-group" ${rotAttr}>
            <polygon points="${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}" fill="rgba(79,209,255,0.09)" stroke="#e8f1ff" stroke-width="2.4" vector-effect="non-scaling-stroke"/>
            ${userLinesSVG}
            ${revealSVG}
            ${fxSVG}
            <circle cx="${A.x}" cy="${A.y}" r="4" fill="#e8f1ff"/>
            <circle cx="${B.x}" cy="${B.y}" r="4" fill="#e8f1ff"/>
            <circle cx="${C.x}" cy="${C.y}" r="4" fill="#e8f1ff"/>
            <text x="${A.x - 14}" y="${A.y + 16}" fill="#e8f1ff" font-size="14" font-weight="700">A</text>
            <text x="${B.x + 10}" y="${B.y + 16}" fill="#e8f1ff" font-size="14" font-weight="700">B</text>
            <text x="${C.x}" y="${C.y - 12}" fill="#e8f1ff" font-size="14" font-weight="700" text-anchor="middle">C</text>
          </g>
          ${pMarkSVG}
          ${hitsSVG}
        </svg>
      `;
    }

    // ============================================================
    // Main Render
    // ============================================================
    function render() {
      const tr = t();

      if (state.screen === 'start') {
        container.innerHTML = `
          <div class="gc-app gc-start-screen">
            <svg class="gc-start-art" viewBox="0 0 300 220" aria-hidden="true">
              <polygon points="150,20 30,200 275,190" fill="rgba(79,209,255,0.12)" stroke="#4fd1ff" stroke-width="2.5"/>
              <line x1="150" y1="20" x2="152.5" y2="195" stroke="#ffb547" stroke-width="2" stroke-dasharray="5 4"/>
              <line x1="30" y1="200" x2="212.5" y2="105" stroke="#ffb547" stroke-width="2" stroke-dasharray="5 4"/>
              <line x1="275" y1="190" x2="90" y2="110" stroke="#ffb547" stroke-width="2" stroke-dasharray="5 4"/>
              <circle cx="151.7" cy="136.7" r="10" fill="none" stroke="#ffb547" stroke-width="2" class="gc-pring"/>
              <circle cx="151.7" cy="136.7" r="4.5" fill="#ffb547"/>
            </svg>
            <h2 class="gc-title">${tr.title}</h2>
            <p class="gc-instr">${tr.startDesc}</p>
            <div class="gc-lang-row">
              <button class="pd-seg-btn ${state.lang === 'zh' ? 'active' : ''}" data-gc-lang="zh" type="button">中文</button>
              <button class="pd-seg-btn ${state.lang === 'en' ? 'active' : ''}" data-gc-lang="en" type="button">English</button>
            </div>
            <button class="btn-primary" data-gc-action="start" type="button" style="min-width: 200px;">${tr.startBtn}</button>
          </div>
        `;
        return;
      }

      if (state.screen === 'end') {
        const best = Number(global.localStorage.getItem(STORAGE_KEY_BEST) || state.score);
        const centreKeys = ['incentre', 'circumcentre', 'centroid', 'orthocentre'];
        container.innerHTML = `
          <div class="gc-app gc-end-screen">
            <h2 class="gc-title">${tr.reportTitle}</h2>
            <div class="gc-final-score">${state.score} <span>${state.lang === 'zh' ? '分' : 'pts'}</span></div>
            <p class="gc-instr">${tr.firstTrySub(state.firstTryTotal)}</p>
            <div class="gc-centre-chips">
              ${centreKeys
                .map((k) => {
                  const cnt = state.firstTryByCentre[k];
                  return `<div class="gc-cchip ${cnt === 3 ? 'good' : ''}"><span>${tr.centres[k]}</span><strong>${cnt}/3</strong></div>`;
                })
                .join('')}
            </div>
            <p class="gc-best-line">${tr.bestLine(best)}</p>
            <div class="gc-end-actions">
              <button class="btn-secondary" data-gc-action="home" type="button">${tr.backHome}</button>
              <button class="btn-primary" data-gc-action="start" type="button">${tr.playAgain}</button>
            </div>
          </div>
        `;
        return;
      }

      // Play screen
      const m = state.missions[state.levelIdx];
      const tk = triangleKind(state.tri[0], state.tri[1], state.tri[2]);
      const kindLabel = `${tr.kinds[tk.type]} · ${tr.maxAngle(tk.maxDeg)}`;
      const missionText = state.lang === 'zh' ? m.zh : m.en;

      let hintText = tr.pickToolFirst;
      if (state.lines.length >= 2) {
        hintText = tr.locked;
      } else if (state.activeTool) {
        const tName = tr.tools[state.activeTool].name;
        hintText = state.activeTool === 'perp' ? tr.clickSide(tName) : tr.clickVertex(tName);
      }

      const isLevelDone = (state.testResult && state.testResult.pass) || state.revealAllCorrect;
      const toolKeys = ['bisector', 'perp', 'median', 'altitude'];

      container.innerHTML = `
        <div class="gc-app">
          <div class="gc-hud">
            <div class="gc-hud-left">
              <button class="pd-hud-btn" data-gc-action="home" type="button">⌂</button>
              <span class="gc-hud-pill">${tr.level(state.levelIdx + 1, state.missions.length)}</span>
              <span class="gc-hud-pill amber">${tr.score(state.score)}</span>
            </div>
            <button class="pd-hud-btn" data-gc-action="mute" type="button">${state.muted ? '🔇' : '🔊'}</button>
          </div>

          <div class="gc-play-body">
            <div class="gc-left">
              <div class="gc-mission-card">
                <div class="gc-kind-tag">${kindLabel}</div>
                <p class="gc-mission-text">${missionText}</p>
              </div>

              <div class="gc-tools-grid">
                ${toolKeys
                  .map((tkKey) => {
                    const info = tr.tools[tkKey];
                    const active = state.activeTool === tkKey;
                    const dis = state.lines.length >= 2 || isLevelDone ? 'disabled' : '';
                    return `
                      <button class="gc-tool-btn gc-tool-${tkKey} ${active ? 'active' : ''}" data-gc-tool="${tkKey}" type="button" ${dis}>
                        <strong>${info.name}</strong>
                        <span>${info.sub}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              <div class="gc-controls-row">
                <button class="btn-secondary" data-gc-action="clear" type="button" ${state.lines.length === 0 || isLevelDone ? 'disabled' : ''}>
                  ${tr.clearBtn}
                </button>
                ${
                  isLevelDone
                    ? `<button class="btn-primary" data-gc-action="next" type="button">${state.levelIdx >= state.missions.length - 1 ? tr.reportBtn : tr.nextBtn}</button>`
                    : `<button class="btn-primary" data-gc-action="test" type="button" ${state.lines.length < 2 ? 'disabled' : ''}>${tr.testBtn}</button>`
                }
              </div>

              ${
                state.testResult
                  ? `
                    <div class="gc-feedback ${state.testResult.pass ? 'pass' : 'fail'}">
                      ${state.testResult.bonus > 0 ? `<div class="gc-bonus">+${state.testResult.bonus}</div>` : ''}
                      ${state.testResult.msg}
                    </div>
                  `
                  : ''
              }
            </div>

            <div class="gc-field">
              <div class="gc-field-bar">
                <span>${tr.linesTries(state.lines.length, state.triesLeft)}</span>
                <span class="gc-field-hint">${hintText}</span>
              </div>
              <div class="gc-board-wrap">
                ${renderBoardSVG()}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    container.addEventListener('click', (e) => {
      const hitEl = e.target.closest('.gc-hit');
      if (hitEl) {
        addLineAtTarget(Number(hitEl.dataset.hit));
        return;
      }

      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;

      if (btn.dataset.gcLang) {
        state.lang = btn.dataset.gcLang;
        render();
        return;
      }

      if (btn.dataset.gcTool) {
        selectTool(btn.dataset.gcTool);
        return;
      }

      switch (btn.dataset.gcAction) {
        case 'start':
          startRun();
          break;
        case 'home':
          state.screen = 'start';
          render();
          break;
        case 'mute':
          state.muted = !state.muted;
          render();
          break;
        case 'clear':
          clearLines();
          break;
        case 'test':
          runTest();
          break;
        case 'next':
          nextLevel();
          break;
      }
    });

    render();

    return {
      setActive() {}
    };
  }

  global.GeometryCentreGame = { mount };
})(window);
