(function () {
  'use strict';

  const GRADE_META = {
    S1: {
      kicker: 'S1 · 中一數學 · SECONDARY 1',
      title: 'S1 中一數學',
      desc: '打好代數與數感基礎，從有向數、方程到幾何世界。',
      cardTitle: 'S1 互動數學遊戲籌備中',
      cardDesc: '此分區已預留給中一數學小遊戲，未來可直接在此掛載新的互動挑戰。',
      topics: ['有向數運算', '代數式化簡', '一元一次方程', '百分法與比率', '基礎幾何']
    },
    S2: {
      kicker: 'S2 · 中二數學 · SECONDARY 2',
      title: 'S2 中二數學',
      desc: '探索代數恆等式、因式分解與直角三角形的奧秘。',
      cardTitle: 'S2 互動數學遊戲籌備中',
      cardDesc: '此分區已預留給中二數學小遊戲，未來可直接在此掛載新的互動挑戰。',
      topics: ['展開與因式分解', '代數恆等式', '聯立二元一次方程', '畢氏定理', '三角比']
    },
    S3: {
      kicker: 'S3 · 中三數學 · SECONDARY 3',
      title: 'S3 中三數學',
      desc: '進階指數律、演繹幾何證明與坐標平面分析。',
      cardTitle: 'S3 互動數學遊戲籌備中',
      cardDesc: '此分區已預留給中三數學小遊戲，未來可直接在此掛載新的互動挑戰。',
      topics: ['整數指數律', '一元一次不等式', '演繹幾何', '坐標幾何', '概率基礎']
    },
    S5: {
      kicker: 'S5 · 中五數學 · SECONDARY 5',
      title: 'S5 中五數學',
      desc: '從圓方程到排列組合，挑戰更高層次的邏輯推演。',
      cardTitle: 'S5 互動數學遊戲籌備中',
      cardDesc: '此分區已預留給中五數學小遊戲，未來可直接在此掛載新的互動挑戰。',
      topics: ['圓的方程', '軌跡', '排列與組合', '線性規劃', '進階概率']
    },
    S6: {
      kicker: 'S6 · 中六數學 · SECONDARY 6',
      title: 'S6 中六數學',
      desc: '數列求和、統計推斷與綜合解難實戰訓練。',
      cardTitle: 'S6 互動數學遊戲籌備中',
      cardDesc: '此分區已預留給中六數學小遊戲，未來可直接在此掛載新的互動挑戰。',
      topics: ['等差與等比數列', '無限項之和', '統計應用', 'DSE 綜合題挑戰']
    }
  };

  let currentView = 'home';
  let s1GameInstance = null;
  let s3GameInstance = null;
  let s4GameInstance = null;
  let s4QuadInstance = null;

  const navButtons = document.querySelectorAll('.nav-pill[data-view]');
  const viewHome = document.getElementById('view-home');
  const viewPlaceholder = document.getElementById('view-grade-placeholder');
  const viewS1 = document.getElementById('view-S1');
  const viewS3 = document.getElementById('view-S3');
  const viewS4 = document.getElementById('view-S4');

  const s4PanePoly = document.getElementById('s4PanePoly');
  const s4PanePadlet2 = document.getElementById('s4PanePadlet2');
  const s4ActiveTitle = document.getElementById('s4ActiveTitle');
  const s4ActiveSubtitle = document.getElementById('s4ActiveSubtitle');
  const s4ExternalLink = document.getElementById('s4ExternalLink');
  const s4GameTabs = document.querySelectorAll('.game-tab[data-s4-game]');
  let currentS4Game = 'poly';

  const S4_GAME_META = {
    poly: {
      title: '多項式拆解工程師',
      subtitle: '透過「組商項 → 直接減法」拆解多項式護盾，支援分數係數、自訂題目與鍵盤操作。',
      url: 'https://arcade.padlet.com/game/5K5M3v8oKY',
      linkText: '原版 Padlet Arcade ↗'
    },
    padlet2: {
      title: '二次方程拆解師',
      subtitle: '6 大二次方程題型練習與綜合挑戰計分模式：先選策略，再配對步驟與做法（永久獨立內建版）。',
      url: 'https://arcade.padlet.com/game/gjDZ6oEXKD?link_shared=1',
      linkText: '原版 Padlet Arcade ↗'
    }
  };

  function setS4Game(gameKey) {
    currentS4Game = gameKey === 'padlet2' ? 'padlet2' : 'poly';
    const meta = S4_GAME_META[currentS4Game];

    s4GameTabs.forEach((tab) => {
      const isActive = tab.dataset.s4Game === currentS4Game;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });

    if (s4PanePoly) s4PanePoly.classList.toggle('active', currentS4Game === 'poly');
    if (s4PanePadlet2) s4PanePadlet2.classList.toggle('active', currentS4Game === 'padlet2');

    if (s4ActiveTitle) s4ActiveTitle.textContent = meta.title;
    if (s4ActiveSubtitle) s4ActiveSubtitle.textContent = meta.subtitle;
    if (s4ExternalLink) {
      s4ExternalLink.href = meta.url;
      s4ExternalLink.textContent = meta.linkText;
    }

    if (currentS4Game === 'padlet2' && !s4QuadInstance && window.QuadraticDecoderGame) {
      s4QuadInstance = window.QuadraticDecoderGame.mount(
        document.getElementById('s4Padlet2Shell')
      );
    }

    if (s4GameInstance && typeof s4GameInstance.setActive === 'function') {
      s4GameInstance.setActive(currentView === 'S4' && currentS4Game === 'poly');
    }
    if (s4QuadInstance && typeof s4QuadInstance.setActive === 'function') {
      s4QuadInstance.setActive(currentView === 'S4' && currentS4Game === 'padlet2');
    }
  }

  const phKicker = document.getElementById('phKicker');
  const phTitle = document.getElementById('phTitle');
  const phDesc = document.getElementById('phDesc');
  const phCardTitle = document.getElementById('phCardTitle');
  const phCardDesc = document.getElementById('phCardDesc');
  const phTopics = document.getElementById('phTopics');

  function setView(viewName, pushHash = true) {
    const validViews = ['home', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
    const target = validViews.includes(viewName) ? viewName : 'home';
    currentView = target;

    navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === target);
    });

    viewHome.classList.remove('active');
    viewPlaceholder.classList.remove('active');
    if (viewS1) viewS1.classList.remove('active');
    if (viewS3) viewS3.classList.remove('active');
    viewS4.classList.remove('active');

    if (target === 'home') {
      viewHome.classList.add('active');
    } else if (target === 'S1') {
      if (viewS1) viewS1.classList.add('active');
      if (!s1GameInstance && window.PercentageChallengeGame) {
        s1GameInstance = window.PercentageChallengeGame.mount(
          document.getElementById('s1GameShell')
        );
      }
    } else if (target === 'S3') {
      if (viewS3) viewS3.classList.add('active');
      if (!s3GameInstance && window.GeometryCentreGame) {
        s3GameInstance = window.GeometryCentreGame.mount(
          document.getElementById('s3GameShell')
        );
      }
    } else if (target === 'S4') {
      viewS4.classList.add('active');
      if (!s4GameInstance && window.PolynomialDemolitionGame) {
        s4GameInstance = window.PolynomialDemolitionGame.mount(
          document.getElementById('s4GameShell')
        );
      }
      if (currentS4Game === 'padlet2' && !s4QuadInstance && window.QuadraticDecoderGame) {
        s4QuadInstance = window.QuadraticDecoderGame.mount(
          document.getElementById('s4Padlet2Shell')
        );
      }
    } else {
      const meta = GRADE_META[target];
      phKicker.textContent = meta.kicker;
      phTitle.textContent = meta.title;
      phDesc.textContent = meta.desc;
      phCardTitle.textContent = meta.cardTitle;
      phCardDesc.textContent = meta.cardDesc;
      phTopics.innerHTML = meta.topics
        .map((t) => `<span class="topic-pill">${t}</span>`)
        .join('');
      viewPlaceholder.classList.add('active');
    }

    if (s1GameInstance && typeof s1GameInstance.setActive === 'function') {
      s1GameInstance.setActive(target === 'S1');
    }
    if (s4GameInstance && typeof s4GameInstance.setActive === 'function') {
      s4GameInstance.setActive(target === 'S4' && currentS4Game === 'poly');
    }
    if (s4QuadInstance && typeof s4QuadInstance.setActive === 'function') {
      s4QuadInstance.setActive(target === 'S4' && currentS4Game === 'padlet2');
    }

    if (pushHash) {
      const newHash = target === 'home' ? '#home' : `#${target}`;
      if (window.location.hash !== newHash) {
        window.history.replaceState(null, '', newHash);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Click delegation for any [data-view] element
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-view]');
    if (!trigger) return;
    setView(trigger.dataset.view);
  });

  const brandHomeBtn = document.getElementById('brandHomeBtn');
  if (brandHomeBtn) {
    brandHomeBtn.addEventListener('click', () => setView('home'));
  }

  const heroJumpS4Btn = document.getElementById('heroJumpS4Btn');
  if (heroJumpS4Btn) {
    heroJumpS4Btn.addEventListener('click', () => setView('S4'));
  }

  // Fullscreen toggle for S3 & S4 games
  function bindFullscreen(btnId, getShell) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const shell = typeof getShell === 'function' ? getShell() : document.getElementById(getShell);
      if (!shell) return;
      try {
        if (!document.fullscreenElement) {
          await shell.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch (_) {
        // Ignore if fullscreen is blocked
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const shell = typeof getShell === 'function' ? getShell() : document.getElementById(getShell);
      const isThisFs = shell && document.fullscreenElement === shell;
      btn.textContent = isThisFs ? '✕ 退出全螢幕' : '⛶ 全螢幕遊玩';
    });
  }

  bindFullscreen('toggleS1FullscreenBtn', 's1GameShell');
  bindFullscreen('toggleS3FullscreenBtn', 's3GameShell');
  bindFullscreen('toggleFullscreenBtn', () =>
    document.getElementById(currentS4Game === 'padlet2' ? 's4Padlet2Shell' : 's4GameShell')
  );

  s4GameTabs.forEach((tab) => {
    tab.addEventListener('click', () => setS4Game(tab.dataset.s4Game));
  });

  // Hash navigation support
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '');
    setView(hash || 'home', false);
  });

  // Footer year
  const yearEl = document.getElementById('footerYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Initial route
  const initialHash = window.location.hash.replace('#', '');
  setView(initialHash || 'home', false);
})();
