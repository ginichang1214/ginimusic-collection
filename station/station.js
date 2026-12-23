// 各車站頁面共用的程式。頁面在 <body data-line="…"> 標明是哪一站，
// 這裡負責：分頁標籤、主視覺背景、本站時刻表（翻牌看板）、到站廣播、曲目清單、頁尾。
// 網址加 ?og 會切成 1200 × 630 的分享預覽圖模式（og/render.sh 用）。
(() => {
  'use strict';

  const G = window.Groove;
  const { h } = G;
  const lineId = document.body.dataset.line;
  const line = G.lineById[lineId];
  const next = G.nextLine(lineId);
  const tracks = G.TRACKS.filter((t) => t.line === lineId);
  const isOg = new URLSearchParams(location.search).has('og');

  // 每站卡片唱片標籤的配色
  const PALETTES = {
    tokyo: ['#ff6fa8', '#5fe3e8', '#ffa36b', '#b6a5ff', '#ffd97a', '#7ef0b5'],
    taipei: ['#4fd8e6', '#ff8fb1', '#ffd97a', '#9be7c4', '#b6a5ff'],
    neworleans: ['#ffa36b', '#ffd23f', '#f0715a', '#5fc9b8', '#f3dcc0'],
    atlanta: ['#a98bff', '#ff6fd8', '#5fe3e8', '#ffd23f', '#7ef0b5'],
    newyork: ['#ff5a5f', '#e9c46a', '#8ecae6', '#f4a261', '#c9b6ff'],
    london: ['#7cf06a', '#ff4fd8', '#41e1ff', '#ffe14d', '#b18cff'],
    seoul: ['#7ba4ff', '#ff9ad5', '#ffd98a', '#7ee8c8', '#b79bff'],
  };
  const palette = PALETTES[lineId] || PALETTES.tokyo;
  const genres = [...new Set(tracks.map((t) => t.genre))];
  const genreColor = (g) => palette[genres.indexOf(g) % palette.length];

  // ================================================================
  //  背景
  // ================================================================

  // 城市天際線：遠景一排、近景一排加窗戶（東京站的畫法，其他站換參數）
  function skyline(rand, { W = 1200, H = 230, far = [90, 120], near = [50, 150], antenna = 150 } = {}) {
    const parts = [];
    for (let x = 0; x < W;) {
      const w = 50 + rand() * 80;
      const hgt = far[0] + rand() * far[1];
      parts.push(`<rect class="bld far" x="${x.toFixed(1)}" y="${(H - hgt).toFixed(1)}" width="${w.toFixed(1)}" height="${hgt.toFixed(1)}"/>`);
      x += w + rand() * 10;
    }
    for (let x = -10; x < W;) {
      const w = 40 + rand() * 70;
      const hgt = near[0] + rand() * near[1];
      const y = H - hgt;
      parts.push(`<rect class="bld" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${hgt.toFixed(1)}"/>`);
      if (hgt > antenna && rand() > 0.4) {
        parts.push(`<rect class="bld" x="${(x + w / 2 - 1).toFixed(1)}" y="${(y - 22).toFixed(1)}" width="2" height="22"/>`);
      }
      for (let wy = y + 12; wy < H - 10; wy += 15) {
        for (let wx = x + 8; wx < x + w - 10; wx += 11) {
          if (rand() > 0.64) {
            parts.push(`<rect class="win${rand() > 0.7 ? ' c' : ''}" x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="4" height="6"/>`);
          }
        }
      }
      x += w + 2 + rand() * 6;
    }
    return parts.join('');
  }

  // 台北 101：八節往上開的「竹節」，每節頂端的燈會慢慢換顏色
  function taipei101() {
    let segs = '';
    for (let i = 0; i < 8; i++) {
      const y = 220 + i * 58;
      segs += `<polygon class="seg" points="41,${y} 159,${y} 146,${y + 58} 54,${y + 58}"/>`;
      segs += `<rect class="lit" x="41" y="${y}" width="118" height="3.5" style="animation-delay:-${(i * 0.6).toFixed(1)}s"/>`;
      segs += `<rect class="glass" x="62" y="${y + 12}" width="76" height="2"/><rect class="glass" x="64" y="${y + 30}" width="72" height="2"/>`;
    }
    return `
      <svg class="t101" viewBox="0 0 200 1000" aria-hidden="true">
        <defs>
          <linearGradient id="t101-seg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#29436f"/><stop offset="1" stop-color="#14254a"/></linearGradient>
          <linearGradient id="t101-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3360"/><stop offset="1" stop-color="#0d1a36"/></linearGradient>
          <filter id="t101-glow" x="-0.2" y="-3" width="1.4" height="7"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <rect class="spire" x="98.5" y="0" width="3" height="112"/>
        <rect class="crown" x="92" y="110" width="16" height="32"/>
        <rect class="crown" x="86" y="140" width="28" height="40"/>
        <polygon class="crown" points="78,180 122,180 118,220 82,220"/>
        <rect class="lit" x="78" y="178" width="44" height="3" />
        ${segs}
        <circle class="lit" cx="100" cy="700" r="9"/>
        <polygon fill="url(#t101-base)" points="58,684 142,684 162,1000 38,1000"/>
        <rect class="glass" x="70" y="740" width="60" height="2"/><rect class="glass" x="66" y="800" width="68" height="2"/><rect class="glass" x="62" y="860" width="76" height="2"/>
      </svg>`;
  }

  // 亞特蘭大：黃金時刻的街景。遠方是亞特蘭大天際線（Bank of America Plaza 的尖塔），
  // 近處是棕櫚樹和電線桿的剪影
  function goldenHourScene() {
    const r1 = (n) => n.toFixed(1);
    const leaf = (tx, ty, ang, len) => {
      const a = (ang * Math.PI) / 180;
      const ex = tx + Math.cos(a) * len;
      const ey = ty + Math.sin(a) * len + len * 0.35; // 葉尖往下垂
      const mx = (tx + ex) / 2;
      const my = (ty + ey) / 2 - len * 0.22;
      const nx = -Math.sin(a) * 10;
      const ny = Math.cos(a) * 10;
      return `<path d="M${r1(tx)} ${r1(ty)} Q${r1(mx + nx)} ${r1(my + ny)} ${r1(ex)} ${r1(ey)} Q${r1(mx - nx)} ${r1(my - ny)} ${r1(tx)} ${r1(ty)}Z"/>`;
    };
    const palm = (x, hgt, lean, i) => {
      const tx = x + lean;
      const ty = 760 - hgt;
      const len = 70 + hgt * 0.12;
      const leaves = [-168, -140, -112, -80, -52, -24, 4, 176].map((a) => leaf(tx, ty, a, len * (0.85 + ((a + 200) % 3) * 0.08))).join('');
      return `
        <path d="M${x - 9} 760 Q${r1(x - 4 + lean * 0.35)} ${r1(760 - hgt / 2)} ${r1(tx - 4)} ${ty} L${r1(tx + 4)} ${ty} Q${r1(x + 4 + lean * 0.35)} ${r1(760 - hgt / 2)} ${x + 9} 760 Z"/>
        <g class="fronds" style="animation-delay:-${(i * 0.9).toFixed(1)}s">${leaves}<circle cx="${tx}" cy="${ty}" r="9"/></g>`;
    };
    const palms = [[110, 520, -30], [235, 420, 22], [395, 340, -14], [1020, 380, 24], [1185, 540, -22], [1330, 430, 30], [1490, 520, -26]]
      .map(([x, hgt, lean], i) => palm(x, hgt, lean, i)).join('');
    // 手機只看得到畫面中間，另外補兩棵只在手機上出現的棕櫚樹
    const mobilePalms = [[612, 470, -16], [992, 420, 18]].map(([x, hgt, lean], i) => palm(x, hgt, lean, i + 7)).join('');
    // 電線桿和垂下來的電線
    const pole = (x, top) => `
      <rect x="${x - 5}" y="${top}" width="10" height="${760 - top}"/>
      <rect x="${x - 60}" y="${top + 26}" width="120" height="7"/>
      <rect x="${x - 44}" y="${top + 56}" width="88" height="6"/>`;
    const wires = [0, 1, 2].map((k) => {
      const y1 = 286 + k * 10;
      const y2 = 362 + k * 10;
      return `<path d="M-20 ${y2 + 30} Q140 ${y2 + 60} 300 ${y2}"/><path d="M300 ${y2} Q780 ${y2 + 90} 1250 ${y1}"/><path d="M1250 ${y1} Q1440 ${y1 + 50} 1620 ${y1 + 20}"/>`;
    }).join('');
    // 遠方的亞特蘭大天際線（霧霧的）
    const skyline = `
      <rect x="470" y="690" width="60" height="70"/><rect x="540" y="660" width="48" height="100"/>
      <rect x="612" y="606" width="34" height="154" rx="4"/><rect x="608" y="620" width="42" height="8" rx="3"/>
      <rect x="660" y="672" width="56" height="88"/>
      <rect x="738" y="566" width="44" height="194"/><polygon points="738,566 782,566 770,532 750,532"/><rect x="759" y="494" width="2.5" height="40"/>
      <rect x="796" y="640" width="52" height="120"/>
      <rect x="862" y="604" width="36" height="156"/><polygon points="862,604 898,604 880,578"/>
      <rect x="912" y="680" width="70" height="80"/><rect x="990" y="700" width="50" height="60"/>`;
    return `
      <svg class="gh-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="gh-road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4630"/><stop offset="0.18" stop-color="#3a271e"/><stop offset="1" stop-color="#15100e"/></linearGradient>
        </defs>
        <g class="gh-city">${skyline}</g>
        <rect x="0" y="758" width="1600" height="142" fill="url(#gh-road)"/>
        <g class="gh-wires">${wires}</g>
        <g class="gh-silhouette">${pole(300, 330)}${pole(1250, 250)}${palms}<g class="palms-mobile">${mobilePalms}</g></g>
      </svg>`;
  }

  // 前景的 lowrider（跳跳車）：前輪一直彈起來，像街頭車展的油壓表演
  function lowrider() {
    const wheel = (cx) => {
      let spokes = '';
      for (let a = 0; a < 180; a += 12) {
        const rad = (a * Math.PI) / 180;
        spokes += `<line x1="${(cx + Math.cos(rad) * 22).toFixed(1)}" y1="${(150 + Math.sin(rad) * 22).toFixed(1)}" x2="${(cx - Math.cos(rad) * 22).toFixed(1)}" y2="${(150 - Math.sin(rad) * 22).toFixed(1)}"/>`;
      }
      return `<circle cx="${cx}" cy="150" r="34" fill="#0d0b0b"/><circle cx="${cx}" cy="150" r="24" fill="#dfe3ea"/>
        <g stroke="#8d93a3" stroke-width="1.2">${spokes}</g><circle cx="${cx}" cy="150" r="7" fill="#f6f8fb" stroke="#8d93a3"/>`;
    };
    return `
      <svg class="lowrider" viewBox="0 0 600 200" aria-hidden="true">
        <defs>
          <linearGradient id="lr-paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a8cff"/><stop offset="0.32" stop-color="#4c48e6"/><stop offset="1" stop-color="#1d1872"/></linearGradient>
          <linearGradient id="lr-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd690"/><stop offset="1" stop-color="#4b2f63"/></linearGradient>
        </defs>
        <ellipse class="lr-shadow" cx="310" cy="186" rx="280" ry="10"/>
        <g class="lr-body">
          <path fill="url(#lr-paint)" d="M18 152 L18 114 Q20 101 38 99 L160 92 L206 52 Q216 41 236 41 L352 41 Q370 41 384 53 L432 92 L562 101 Q582 103 584 118 L584 152 Z"/>
          <path fill="url(#lr-glass)" d="M214 54 L292 54 L292 89 L176 91 Z"/>
          <path fill="url(#lr-glass)" d="M300 54 L356 54 Q368 54 376 62 L404 89 L300 89 Z"/>
          <path d="M32 121 H572" stroke="#f1f3f8" stroke-width="3"/>
          <path d="M236 44 H350" stroke="#c9c3ff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
          <rect x="8" y="130" width="24" height="14" rx="4" fill="#e9ecf2"/>
          <rect x="572" y="128" width="24" height="16" rx="4" fill="#e9ecf2"/>
          <rect x="575" y="107" width="12" height="11" rx="2" fill="#fff3b8"/>
          <rect x="19" y="105" width="10" height="9" rx="2" fill="#ff5a4a"/>
          <path d="M108 152 A42 42 0 0 1 192 152 Z" fill="#120c22"/>
          <path d="M428 152 A42 42 0 0 1 512 152 Z" fill="#120c22"/>
          ${wheel(150)}${wheel(470)}
        </g>
      </svg>`;
  }

  // 紐約：曼哈頓天際線，帝國大廈（階梯式退縮加天線）和克萊斯勒大廈（拱形皇冠）
  function manhattanSkyline() {
    const rand = G.seeded(52);
    const W = 1600;
    const H = 520;
    let far = '';
    let near = '';
    let wins = '';
    for (let x = 0; x < W;) {
      const w = 50 + rand() * 80;
      const hgt = 140 + rand() * 160;
      far += `<rect x="${x.toFixed(0)}" y="${(H - hgt).toFixed(0)}" width="${w.toFixed(0)}" height="${hgt.toFixed(0)}"/>`;
      x += w + 4 + rand() * 8;
    }
    for (let x = -10; x < W;) {
      const w = 46 + rand() * 70;
      const hgt = 80 + rand() * 130;
      const y = H - hgt;
      near += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${hgt.toFixed(0)}"/>`;
      for (let wy = y + 12; wy < H - 10; wy += 14) {
        for (let wx = x + 7; wx < x + w - 9; wx += 10) {
          if (rand() > 0.68) wins += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="4" height="6"/>`;
        }
      }
      x += w + 3 + rand() * 6;
    }
    // 帝國大廈：三段退縮的塔身、頂上的觀景台和天線
    const empire = `
      <rect x="470" y="190" width="120" height="330"/>
      <rect x="488" y="130" width="84" height="70"/>
      <rect x="506" y="90" width="48" height="50"/>
      <rect x="518" y="62" width="24" height="32"/>
      <rect x="526" y="24" width="8" height="40"/>
      <rect x="529" y="0" width="2.5" height="26"/>
      <rect class="lit-top" x="506" y="90" width="48" height="6"/>`;
    // 克萊斯勒大廈：層層的拱形皇冠和三角窗
    let arcs = '';
    for (let i = 0; i < 5; i++) {
      const r = 34 - i * 6;
      const cy = 150 - i * 20;
      arcs += `<path class="deco" d="M${1080 - r} ${cy} A${r} ${r} 0 0 1 ${1080 + r} ${cy}" />`;
    }
    const chrysler = `
      <rect x="1044" y="150" width="72" height="370"/>
      <path d="M1046 150 Q1046 80 1080 40 Q1114 80 1114 150 Z"/>
      <rect x="1078.5" y="0" width="3" height="44"/>
      <g class="chrysler-crown">${arcs}</g>`;
    return `
      <svg class="ny-city" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs><filter id="ny-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <g class="far">${far}</g>
        <g class="towers">${empire}${chrysler}</g>
        <g class="near">${near}</g>
        <g class="wins">${wins}</g>
      </svg>`;
  }

  // 紐約：可以彈的小鋼琴（兩個八度）。點琴鍵會亮起來並發出聲音，沒人彈時偶爾自己亮一下
  function pianoKeyboard() {
    const NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
    const BLACK = [1, 3, 6, 8, 10];
    const piano = h('div', { class: 'piano', role: 'group', 'aria-label': '小鋼琴：點琴鍵試彈' });
    const whites = h('div', { class: 'piano-whites' });
    const blacks = h('div', { class: 'piano-blacks', 'aria-hidden': 'true' });
    let ctx = null;
    const play = (midi) => {
      try {
        if (!ctx) {
          if (navigator.audioSession) navigator.audioSession.type = 'playback';
          ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        ctx.resume();
        const t = ctx.currentTime;
        const f = 440 * 2 ** ((midi - 69) / 12);
        const out = ctx.createGain();
        out.gain.setValueAtTime(0.0001, t);
        out.gain.exponentialRampToValueAtTime(0.22, t + 0.01);
        out.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2600;
        out.connect(lp).connect(ctx.destination);
        [[f, 'triangle', 1], [f * 2, 'sine', 0.35], [f * 3, 'sine', 0.12]].forEach(([freq, type, g]) => {
          const o = ctx.createOscillator();
          const og = ctx.createGain();
          o.type = type;
          o.frequency.value = freq;
          og.gain.value = g;
          o.connect(og).connect(out);
          o.start(t);
          o.stop(t + 1.7);
        });
      } catch {
        // 不支援 Web Audio 的瀏覽器就只亮燈不出聲
      }
    };
    const flash = (el) => {
      el.classList.add('is-down');
      setTimeout(() => el.classList.remove('is-down'), 260);
    };
    const keys = [];
    let whiteIndex = 0;
    for (let midi = 60; midi < 84; midi++) {
      const n = midi % 12;
      const octave = Math.floor(midi / 12) - 1;
      const isBlack = BLACK.includes(n);
      const key = h('button', {
        type: 'button',
        class: isBlack ? 'key black' : 'key white',
        'aria-label': `${NAMES[n]}（第 ${octave} 個八度）`,
        style: isBlack ? `--i:${whiteIndex}` : null,
        tabindex: isBlack ? '-1' : null,
      });
      key.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        play(midi);
        flash(key);
      });
      key.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          play(midi);
          flash(key);
        }
      });
      (isBlack ? blacks : whites).append(key);
      keys.push(key);
      if (!isBlack) whiteIndex++;
    }
    piano.style.setProperty('--whites', whiteIndex);
    piano.append(whites, blacks, h('span', { class: 'piano-hint', 'aria-hidden': 'true' }, '點琴鍵試彈 ♪'));
    // 沒人彈的時候，琴鍵偶爾自己亮一下，像自動演奏鋼琴
    if (!G.reduceMotion) {
      const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
      setInterval(() => {
        if (document.hidden) return;
        const k = keys[SCALE[Math.floor(Math.random() * SCALE.length)]];
        if (k) k.classList.add('is-ghost'), setTimeout(() => k.classList.remove('is-ghost'), 420);
      }, 1400);
    }
    return piano;
  }

  // 倫敦：泰晤士河畔的夜景。主角是打上金色燈光的大笨鐘和倫敦塔橋，
  // 旁邊是慢慢轉的倫敦眼和碎片大廈，河面上有地標的倒影
  function londonSkyline() {
    const rand = G.seeded(88);
    const W = 1600;
    const H = 520; // 0–440 是城市，440–520 是泰晤士河
    const r1 = (n) => n.toFixed(1);
    let far = '';
    let wins = '';
    for (let x = 0; x < W;) {
      const w = 50 + rand() * 90;
      const hgt = 50 + rand() * 100;
      far += `<rect x="${r1(x)}" y="${r1(440 - hgt)}" width="${r1(w)}" height="${r1(hgt)}"/>`;
      for (let wy = 440 - hgt + 12; wy < 430; wy += 15) {
        for (let wx = x + 8; wx < x + w - 10; wx += 12) {
          if (rand() > 0.76) wins += `<rect x="${r1(wx)}" y="${r1(wy)}" width="4" height="6"/>`;
        }
      }
      x += w + 6 + rand() * 10;
    }

    // 倫敦眼：輪框、輻條和 32 個座艙，整個輪子慢慢轉
    let spokes = '';
    let pods = '';
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const x = Math.cos(a) * 130;
      const y = Math.sin(a) * 130;
      if (i % 2 === 0) spokes += `<line x1="0" y1="0" x2="${r1(x)}" y2="${r1(y)}"/>`;
      pods += `<circle cx="${r1(x)}" cy="${r1(y)}" r="4.5"/>`;
    }
    const eye = `
      <g transform="translate(240 280)">
        <g class="eye-wheel">
          <circle r="130" fill="none" stroke-width="4"/>
          <circle r="121" fill="none" stroke-width="1.5"/>
          <g class="eye-spokes">${spokes}</g>
          <g class="eye-pods">${pods}</g>
        </g>
        <circle r="9" class="eye-hub"/>
        <path d="M-52 160 L0 0 L52 160" fill="none" stroke-width="7" class="eye-legs"/>
      </g>`;

    // 國會大廈：一排打上燈光的哥德式尖塔
    let palace = `<rect x="500" y="352" width="230" height="88"/>`;
    for (let x = 506; x < 726; x += 18) palace += `<polygon points="${x},352 ${x + 6},330 ${x + 12},352"/>`;
    let palaceWins = '';
    for (let x = 512; x < 724; x += 14) palaceWins += `<rect x="${x}" y="368" width="5" height="12"/><rect x="${x}" y="398" width="5" height="12"/>`;

    // 大笨鐘（伊莉莎白塔）：金色塔身、發光的鐘面、鐘樓、尖頂
    let bbLines = '';
    for (let x = 448; x <= 492; x += 8) bbLines += `<rect x="${x}" y="168" width="1.6" height="272"/>`;
    const bigBen = `
      <g class="bigben">
        <rect class="lit" x="440" y="154" width="60" height="286"/>
        <g class="detail">${bbLines}</g>
        <rect class="lit" x="430" y="92" width="80" height="66"/>
        <polygon class="lit-dark" points="430,92 436,74 442,92"/><polygon class="lit-dark" points="498,92 504,74 510,92"/>
        <circle class="clock-face" cx="470" cy="125" r="25"/>
        <circle cx="470" cy="125" r="20" fill="none" stroke="#7a5428" stroke-width="1.5"/>
        <path d="M470 125 L470 110 M470 125 L481 129" stroke="#3a2a14" stroke-width="2.4" stroke-linecap="round"/>
        <rect class="lit" x="440" y="60" width="60" height="34"/>
        <g class="detail"><rect x="448" y="66" width="7" height="22" rx="3.5"/><rect x="462" y="66" width="7" height="22" rx="3.5"/><rect x="476" y="66" width="7" height="22" rx="3.5"/><rect x="489" y="66" width="5" height="22" rx="2.5"/></g>
        <polygon class="lit-dark" points="436,60 504,60 470,8"/>
        <rect class="lit-dark" x="468.6" y="0" width="2.8" height="12"/>
      </g>`;

    // 倫敦塔橋：兩座哥德式塔樓、上方發藍光的玻璃走道、兩側的吊索和橋面
    const tower = (cx) => `
      <rect class="pier" x="${cx - 38}" y="330" width="76" height="110"/>
      <rect class="lit" x="${cx - 32}" y="196" width="64" height="244"/>
      <polygon class="lit-dark" points="${cx - 32},196 ${cx + 32},196 ${cx},146"/>
      <rect class="lit" x="${cx - 36}" y="176" width="12" height="28"/><polygon class="lit-dark" points="${cx - 36},176 ${cx - 30},158 ${cx - 24},176"/>
      <rect class="lit" x="${cx + 24}" y="176" width="12" height="28"/><polygon class="lit-dark" points="${cx + 24},176 ${cx + 30},158 ${cx + 36},176"/>
      <g class="detail"><rect x="${cx - 16}" y="232" width="10" height="26" rx="5"/><rect x="${cx + 6}" y="232" width="10" height="26" rx="5"/>
        <rect x="${cx - 16}" y="282" width="10" height="26" rx="5"/><rect x="${cx + 6}" y="282" width="10" height="26" rx="5"/></g>`;
    // 塔橋以河岸為基準縮小一點，塔頂才不會擋到主視覺的按鈕
    const bridge = `
      <g class="towerbridge" transform="translate(980 440) scale(0.86) translate(-980 -440)">
        <path class="chain" d="M846 214 Q790 300 690 336"/>
        <path class="chain" d="M1114 214 Q1170 300 1270 336"/>
        <rect class="deck" x="680" y="336" width="600" height="12"/>
        <rect class="walkway" x="902" y="210" width="156" height="9"/>
        <rect class="walkway" x="902" y="226" width="156" height="6"/>
        ${tower(870)}${tower(1090)}
        <g class="deck-lights">${'__DECK__'}</g>
      </g>`;
    let deckLights = '';
    for (let x = 692; x < 1276; x += 18) deckLights += `<circle cx="${x}" cy="342" r="2"/>`;
    const bridgeSvg = bridge.replace('__DECK__', deckLights);

    // 碎片大廈：細長的玻璃金字塔
    const shard = `
      <path d="M1350 440 L1402 60 L1412 86 L1452 440 Z"/>
      <path class="shard-glass" d="M1402 60 L1412 86 L1426 440 L1402 440 Z"/>`;

    // 泰晤士河：水面和地標的倒影（每一條會慢慢閃爍，像波光）
    let ripples = '';
    const ripple = (x0, x1, color, n) => {
      for (let i = 0; i < n; i++) {
        const y = 448 + i * 8;
        const shrink = i * 3;
        ripples += `<rect class="ripple" x="${x0 + shrink + rand() * 6}" y="${y}" width="${Math.max(6, x1 - x0 - shrink * 2)}" height="2.5" fill="${color}" style="animation-delay:-${(rand() * 3).toFixed(2)}s"/>`;
      }
    };
    ripple(440, 500, '#ffd98a', 9);
    ripple(858, 912, '#ffd98a', 9);
    ripple(1048, 1102, '#ffd98a', 9);
    ripple(914, 1046, '#8fd3ff', 6);
    ripple(200, 280, '#7cf06a', 6);
    ripple(1360, 1440, '#41e1ff', 5);

    return `
      <svg class="ldn-city" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="ldn-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="0.45" stop-color="#d9a75a"/><stop offset="1" stop-color="#6b4722"/></linearGradient>
          <linearGradient id="ldn-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1a1f"/><stop offset="1" stop-color="#06090a"/></linearGradient>
          <filter id="ldn-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <g class="far">${far}</g>
        <g class="wins">${wins}</g>
        <g class="shard">${shard}</g>
        ${eye}
        <g class="palace">${palace}<g class="palace-wins">${palaceWins}</g></g>
        ${bigBen}
        ${bridgeSvg}
        <rect x="0" y="440" width="${W}" height="${H - 440}" fill="url(#ldn-river)"/>
        <g class="ripples">${ripples}</g>
      </svg>`;
  }

  // 首爾：漢江夜景。左邊是南山上的首爾塔，右邊是樂天世界塔，
  // 前景是盤浦大橋，彩虹噴泉由 bridgeFountain() 畫在 canvas 上
  const SEOUL = { W: 1600, H: 560, deck: 418, river: 470 };
  function seoulSkyline() {
    const rand = G.seeded(82);
    const { W, H, deck, river } = SEOUL;
    const r1 = (n) => n.toFixed(1);
    const block = (x, w, hgt, cls, density, step) => {
      const y = river - hgt;
      let s = `<rect class="${cls}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(hgt)}"/>`;
      for (let wy = y + 12; wy < deck - 8; wy += 14) {
        for (let wx = x + 7; wx < x + w - 8; wx += step) {
          if (rand() < density) s += `<rect class="win${rand() > 0.82 ? ' c' : ''}" x="${r1(wx)}" y="${r1(wy)}" width="5" height="6"/>`;
        }
      }
      return s;
    };
    let far = '';
    for (let x = 0; x < W;) {
      const w = 40 + rand() * 70;
      far += block(x, w, 100 + rand() * 90, 'far', 0.12, 12);
      x += w + 4 + rand() * 12;
    }
    // 漢江邊一整排的公寓大樓，牆上漆著棟號
    let apts = '';
    let no = 101;
    for (let x = 440; x < 1180;) {
      const w = 62 + rand() * 26;
      const hgt = 120 + rand() * 46;
      apts += block(x, w, hgt, 'apt', 0.42, 11);
      apts += `<text class="apt-no" x="${r1(x + w / 2)}" y="${r1(river - hgt - 5)}">${no++}</text>`;
      x += w + 16 + rand() * 20;
    }
    // 南山和首爾塔：塔身會慢慢變色
    const tower = `
      <g class="namsan"><path class="hill" d="M0 470 L0 330 C 90 300, 150 250, 235 236 S 330 240, 400 300 S 540 390, 640 470 Z"/>
      <g class="ntower">
        <rect class="nt-body" x="252" y="112" width="16" height="130"/>
        <path class="nt-body" d="M236 242 L284 242 L276 226 L244 226 Z"/>
        <path class="nt-deck" d="M232 112 L288 112 L282 92 L238 92 Z"/>
        <rect class="nt-deck" x="236" y="116" width="48" height="8" rx="2"/>
        <rect class="nt-deck" x="240" y="80" width="40" height="9" rx="2"/>
        <rect class="nt-body" x="250" y="62" width="20" height="18"/>
        <rect class="nt-mast" x="257" y="4" width="6" height="58"/>
        <rect class="nt-red" x="257" y="16" width="6" height="10"/><rect class="nt-red" x="257" y="38" width="6" height="10"/>
        <circle class="nt-beacon" cx="260" cy="4" r="4"/>
      </g></g>`;
    // 樂天世界塔：往上收的弧線、頂端分成兩片
    let floors = '';
    for (let y = 70; y < deck; y += 12) floors += `<rect x="1296" y="${y}" width="108" height="1.4"/>`;
    const lotte = `
      <g class="lotte">
        <clipPath id="sel-lotte"><path d="M1296 470 C 1300 300, 1318 130, 1343 22 L1348 60 L1352 60 L1357 22 C 1382 130, 1400 300, 1404 470 Z"/></clipPath>
        <g clip-path="url(#sel-lotte)"><rect x="1290" y="0" width="120" height="470" fill="url(#sel-glass)"/><g class="lotte-floors">${floors}</g><rect class="lotte-seam" x="1348.5" y="40" width="3" height="430"/></g>
      </g>`;
    // 63 大樓：金色玻璃帷幕
    const gold = `<path d="M1196 470 L1204 214 L1252 214 L1260 470 Z" fill="url(#sel-gold)"/>`;
    // 霓虹招牌：노래방 = KTV，음악 = 音樂
    const sign = (x, y, chars, cls) => `
      <g class="hangul ${cls}"><rect x="${x}" y="${y}" width="38" height="${chars.length * 32 + 14}" rx="6"/>${[...chars].map((c, i) => `<text x="${x + 19}" y="${y + 32 + i * 32}">${c}</text>`).join('')}</g>`;
    // 盤浦大橋：上層車道、下層潛水橋、橋墩和路燈
    let piers = '';
    let lamps = '';
    for (let x = 50; x < W; x += 150) piers += `<path d="M${x - 16} ${deck + 10} L${x + 16} ${deck + 10} L${x + 10} ${river + 14} L${x - 10} ${river + 14} Z"/>`;
    for (let x = 20; x < W; x += 60) lamps += `<circle cx="${x}" cy="${deck - 16}" r="2.6"/><rect x="${x - 0.6}" y="${deck - 14}" width="1.2" height="14"/>`;
    let ripples = '';
    const ripple = (cx, half, color, n, cls = '') => {
      ripples += `<g class="${cls}">`;
      for (let i = 0; i < n; i++) {
        const w = Math.max(8, half * 2 - i * 5);
        ripples += `<rect class="ripple" x="${r1(cx - w / 2 + rand() * 8 - 4)}" y="${river + 16 + i * 9}" width="${r1(w)}" height="2.6" fill="${color}" style="animation-delay:-${(rand() * 3).toFixed(2)}s"/>`;
      }
      ripples += '</g>';
    };
    ripple(260, 26, '#8fd3ff', 8, 'namsan');
    ripple(1350, 34, '#9db7ff', 8, 'jamsil');
    ripple(1228, 24, '#ffd98a', 7);
    ripple(700, 40, '#ff9ad5', 5);
    ripple(980, 40, '#ffe9a8', 5);
    return `
      <svg class="sel-city" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="sel-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe9ff"/><stop offset="0.3" stop-color="#6f8fe0"/><stop offset="1" stop-color="#1a2350"/></linearGradient>
          <linearGradient id="sel-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset="0.5" stop-color="#a8742e"/><stop offset="1" stop-color="#3d2a1a"/></linearGradient>
          <linearGradient id="sel-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141b44"/><stop offset="1" stop-color="#070914"/></linearGradient>
        </defs>
        ${far}${tower}${gold}<g class="jamsil">${lotte}</g>${apts}
        <rect class="bank" x="0" y="${deck}" width="${W}" height="${river - deck}"/>
        ${sign(596, 272, '노래방', 'pink')}${sign(1080, 290, '음악', 'blue')}
        <rect x="0" y="${river}" width="${W}" height="${H - river}" fill="url(#sel-river)"/>
        <g class="ripples">${ripples}</g>
        <g class="banpo"><g class="piers">${piers}</g><rect class="deck-low" x="0" y="${river - 14}" width="${W}" height="6"/><rect class="deck" x="0" y="${deck}" width="${W}" height="12"/><g class="lamps">${lamps}</g></g>
      </svg>`;
  }

  // 盤浦大橋的彩虹噴泉：平常輕輕噴，點一下大橋就噴得又高又遠，再彈一個 R&B 和弦
  function bridgeFountain(art) {
    const hero = art.parentElement;
    const canvas = h('canvas', { class: 'fountain', 'aria-hidden': 'true' });
    art.append(canvas);
    const g = canvas.getContext('2d');
    const { W, H, deck, river } = SEOUL;
    const IDLE = 0.45;
    let power = isOg ? 1 : IDLE;
    let visible = true;
    let scale = 1;
    let ox = 0;
    let oy = 0;
    const resize = () => {
      const w = canvas.clientWidth;
      const hgt = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = hgt * dpr;
      scale = Math.max(w / W, hgt / H) * dpr; // 跟 SVG 的 slice 對齊
      ox = (w * dpr - W * scale) / 2;
      oy = hgt * dpr - H * scale;
    };
    const draw = (t) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(scale, 0, 0, scale, ox, oy);
      g.globalCompositeOperation = 'lighter';
      for (let x = 24, i = 0; x < W; x += 24, i++) {
        const p = power * (0.82 + 0.18 * Math.sin(t * 1.7 + i * 0.45));
        const sway = Math.sin(t * 0.9 + i * 0.22) * 46 * p;
        const cx = x + sway * 0.4;
        const cy = deck - 150 * p;
        const ex = x + sway;
        const ey = river + 14 + 34 * p;
        const hue = (x / W) * 320 + t * 26;
        g.strokeStyle = `hsla(${hue}, 95%, 66%, ${0.26 + 0.24 * p})`;
        g.lineWidth = 2 + 3.4 * p;
        g.beginPath();
        g.moveTo(x, deck + 6);
        g.quadraticCurveTo(cx, cy, ex, ey);
        g.stroke();
        g.fillStyle = `hsla(${hue}, 100%, 84%, ${0.35 + 0.45 * p})`;
        for (let k = 0; k < 9; k++) {
          const u = (k / 9 + t * 0.55 + i * 0.13) % 1;
          const v = 1 - u;
          const px = v * v * x + 2 * v * u * cx + u * u * ex + Math.sin(i * 7 + k * 3) * 3 * u;
          const py = v * v * (deck + 6) + 2 * v * u * cy + u * u * ey;
          g.fillRect(px, py, 2.2, 2.2);
        }
      }
    };
    let last = 0;
    const loop = (ms) => {
      if (visible && !document.hidden) {
        const dt = Math.min(0.05, (ms - last) / 1000);
        if (!isOg) power += (IDLE - power) * dt * 0.55; // 慢慢降回平常的高度
        draw(ms / 1000);
      }
      last = ms;
      requestAnimationFrame(loop);
    };
    new ResizeObserver(() => { resize(); draw(2); }).observe(canvas);
    if (!G.reduceMotion) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
      requestAnimationFrame(loop);
    }

    // 每點一次換下一個和弦：Fmaj9 → Em7 → Dm9 → Cmaj9
    const CHORDS = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 64], [36, 52, 55, 59, 62]];
    let step = 0;
    let ctx = null;
    const chord = () => {
      try {
        if (!ctx) {
          if (navigator.audioSession) navigator.audioSession.type = 'playback';
          ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        ctx.resume();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        lp.connect(ctx.destination);
        CHORDS[step++ % CHORDS.length].forEach((midi, i) => {
          const t = ctx.currentTime + i * 0.035;
          const out = ctx.createGain();
          out.gain.setValueAtTime(0.0001, t);
          out.gain.exponentialRampToValueAtTime(i ? 0.075 : 0.13, t + 0.015);
          out.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
          out.connect(lp);
          [[1, 1], [2, 0.3], [4, 0.08]].forEach(([mul, vol]) => {
            const o = ctx.createOscillator();
            const og = ctx.createGain();
            o.frequency.value = 440 * 2 ** ((midi - 69) / 12) * mul;
            og.gain.value = vol;
            o.connect(og).connect(out);
            o.start(t);
            o.stop(t + 2.7);
          });
        });
      } catch {
        // 不支援 Web Audio 的瀏覽器就只噴水不出聲
      }
    };
    const btn = h('button', { type: 'button', class: 'fountain-btn', 'aria-label': '點一下盤浦大橋，噴出彩虹噴泉' },
      h('span', { 'aria-hidden': 'true' }, '點大橋噴彩虹 ♪'));
    btn.addEventListener('click', () => {
      power = 1;
      chord();
      if (G.reduceMotion) draw(2);
    });
    hero.append(btn);
  }

  const ART = {
    // 東京：黃昏的海灣、條紋夕陽和天際線
    tokyo(art) {
      art.append(h('div', { class: 'stars' }), h('div', { class: 'glow' }), h('div', { class: 'sun' }));
      art.insertAdjacentHTML('beforeend',
        `<svg class="skyline" viewBox="0 0 1200 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${skyline(G.seeded(11))}</svg>`);
      art.append(h('div', { class: 'water' }));
    },

    // 台北：藍色時刻的天空、遠山、101 和開過高架的捷運
    taipei(art) {
      art.append(h('div', { class: 'stars' }));
      art.insertAdjacentHTML('beforeend', `
        <svg class="tp-hills" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
          <path class="far" d="M0 300 L0 170 C 120 120, 220 110, 320 150 S 520 90, 640 140 S 860 70, 980 130 S 1130 120, 1200 140 L1200 300 Z"/>
          <path class="near" d="M0 300 L0 225 C 160 185, 300 200, 420 215 S 700 172, 820 200 S 1060 180, 1200 208 L1200 300 Z"/>
        </svg>`);
      art.insertAdjacentHTML('beforeend', taipei101());
      art.insertAdjacentHTML('beforeend',
        `<svg class="tp-city" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${skyline(G.seeded(31), { H: 200, far: [60, 90], near: [40, 110], antenna: 120 })}</svg>`);
      art.append(h('div', { class: 'mrt' }, h('div', { class: 'mrt-train' })));
    },

    // 紐奧良：70 年代放克海報的圓點直條，慢慢上下滑動；底下是法國區的鐵欄杆陽台
    neworleans(art) {
      const COLORS = ['#6e1d36', '#a8323a', '#d95f2e', '#eea23f', '#f4dcb4'];
      const cols = h('div', { class: 'funk-cols' });
      for (let c = 0; c < 24; c++) {
        const col = h('div', { class: c % 2 ? 'funk-col up' : 'funk-col' });
        for (let i = 0; i < 22; i++) col.append(h('i', { style: `background:${COLORS[(i + c) % COLORS.length]}` }));
        cols.append(col);
      }
      art.append(cols, h('div', { class: 'funk-shade' }));
      art.insertAdjacentHTML('beforeend', `
        <svg class="nola-balcony" aria-hidden="true">
          <defs>
            <pattern id="rail" width="64" height="96" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="64" height="9"/>
              <rect x="0" y="62" width="64" height="5"/>
              <rect x="0" y="86" width="64" height="10"/>
              <rect x="0" y="0" width="7" height="96"/>
              <rect x="20" y="9" width="3" height="80"/><rect x="41" y="9" width="3" height="80"/>
              <circle cx="32" cy="36" r="10" fill="none" stroke-width="3"/>
              <circle cx="32" cy="36" r="3"/>
              <path d="M10 62 Q 21 44 32 62 Q 43 44 54 62" fill="none" stroke-width="3"/>
            </pattern>
          </defs>
          <rect width="100%" height="96" fill="url(#rail)"/>
        </svg>`);
    },

    // 亞特蘭大：黃金時刻的街頭，棕櫚樹、電線桿、遠方天際線，加上一台一直跳的 lowrider
    atlanta(art) {
      art.insertAdjacentHTML('beforeend', goldenHourScene());
      art.insertAdjacentHTML('beforeend', lowrider());
    },

    // 紐約：裝飾藝術風的金色放射光、曼哈頓夜景、紅色霓虹招牌，底下是可以彈的鋼琴
    newyork(art) {
      art.append(h('div', { class: 'stars' }), h('div', { class: 'deco-rays' }));
      art.insertAdjacentHTML('beforeend', manhattanSkyline());
      art.insertAdjacentHTML('beforeend', `
        <svg class="neon-sign" viewBox="0 0 70 260" aria-hidden="true">
          <rect x="4" y="4" width="62" height="252" rx="10" fill="#120a10" stroke="#3a1a22" stroke-width="3"/>
          <g class="neon-letters">
            <text x="35" y="62">J</text><text x="35" y="122">A</text><text x="35" y="182">Z</text><text x="35" y="242">Z</text>
          </g>
        </svg>`);
      art.parentElement.append(pianoKeyboard());
    },

    // 倫敦：泰晤士河夜景、會轉的倫敦眼，雷射光跟著 124 BPM 掃過天空（滑鼠移動時會跟著轉向）
    london(art) {
      const hero = art.parentElement;
      const lasers = h('div', { class: 'lasers' });
      const COLORS = ['#7cf06a', '#ff4fd8', '#41e1ff', '#7cf06a', '#ff4fd8', '#41e1ff'];
      COLORS.forEach((c, i) => {
        lasers.append(h('div', { class: 'laser', style: `--c:${c};--x:${8 + i * 17}%;--base:${-34 + i * 13}deg;--d:${(3.2 + (i % 3) * 0.9).toFixed(1)}s` },
          h('i')));
      });
      art.append(h('div', { class: 'stars' }), lasers, h('div', { class: 'beat-glow' }));
      art.insertAdjacentHTML('beforeend', londonSkyline());
      // 滑鼠在主視覺上移動時，雷射往滑鼠的方向偏
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = hero.getBoundingClientRect();
        const aim = ((e.clientX - r.left) / r.width - 0.5) * 50;
        hero.style.setProperty('--aim', `${aim.toFixed(1)}deg`);
      });
      hero.addEventListener('pointerleave', () => hero.style.setProperty('--aim', '0deg'));
    },

    // 首爾：漢江夜景、會變色的南山塔，盤浦大橋的彩虹噴泉點一下就噴高
    seoul(art) {
      art.append(h('div', { class: 'stars' }), h('div', { class: 'moon' }));
      art.insertAdjacentHTML('beforeend', seoulSkyline());
      bridgeFountain(art);
    },
  };

  // ================================================================
  //  組裝頁面
  // ================================================================
  if (isOg) document.body.classList.add('og');
  else G.addStamp(lineId); // 集章：到過這站了

  document.querySelector('.hero').prepend(G.stationTabs(lineId, '../'));
  ART[lineId]?.(document.getElementById('hero-art'));

  let catalog;
  const board = G.createBoard({
    title: `${line.station} ${line.city} · 出發時刻表`,
    rows: [1, 2, 3].map((n) => ({ platform: n, pool: tracks })),
    tagLabel: '曲風',
    tagOf: (t) => t.genre,
    colorOf: (t) => genreColor(t.genre),
    onSelect: (t) => catalog.spotlight(t),
    interval: 6000,
  });

  // 到站廣播：跑馬燈
  const announce = `歡迎搭乘 ${line.name}　本站是 ${line.station} ${line.city}　共有 ${tracks.length} 首歌在月台等你，點時刻表上的歌就會帶你過去　下一站：${next.station} ${next.city}　請在月台黃線後候車 ♪`;
  const marquee = h('div', { class: 'marquee', 'aria-hidden': 'true' },
    h('div', { class: 'marquee-track' }, h('span', {}, announce), h('span', {}, announce)));

  const nextStop = h('a', { class: 'next-stop', href: `../${next.path}`, style: `--c:${next.color}` },
    h('span', { class: 'next-label' }, '下一站'),
    h('b', {}, next.tab),
    h('span', { 'aria-hidden': 'true' }, '→'));

  const timetable = document.getElementById('timetable');
  timetable.append(h('div', { class: 'timetable-inner' }, marquee, board.el, nextStop));
  board.start();

  catalog = G.createCatalog({
    tracks,
    groups: ['genre', 'mood', 'decade'],
    accentOf: (t, i) => palette[i % palette.length],
    onPick: (t) => board.show(t),
  });

  document.getElementById('footer').append(
    G.footerStations(lineId, '../'),
    h('p', {}, '回到 ', h('a', { href: '../' }, 'GROOVE STATION 首頁'), '，看所有路線的介紹。'),
  );
})();
