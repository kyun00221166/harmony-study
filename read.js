'use strict';
/* 악보 읽기 트랙 R1~R6: 낮은음자리표 오선 그리기, 리듬 탭, 클래식 곡.
   음은 "적힌 음"으로 쓴다. 베이스는 적힌 음보다 한 옥타브 낮게 소리 나므로 소리 = 적힌 음 - 12.
   길이 단위는 16분음표 = 1 (온음표 16, 점2분 12, 2분 8, 점4분 6, 4분 4, 점8분 3, 8분 2, 16분 1). */

/* ───────── 음 이름 ───────── */
function parseN(n) {
  const m = /^([A-G])([♯♭♮]*)(\d)$/.exec(n); if (!m) throw new Error('음 이름: ' + n);
  const acc = [...m[2]].reduce((a, c) => a + (c === '♯' ? 1 : c === '♭' ? -1 : 0), 0), li = LETTERS.indexOf(m[1]), oct = +m[3];
  return { L: m[1], acc, oct, li, midi: 12 * (oct + 1) + NATPC[li] + acc, p: li + 7 * oct - 18 }; // p: 맨 아래 줄 G2 = 0, 한 칸 = 1
}
const soundOf = n => parseN(n).midi - 12;
const noOct = n => n.replace(/\d$/, '');
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'], FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const SIG_P = { '♯': { F: 6, C: 3, G: 7, D: 4, A: 1, E: 5, B: 2 }, '♭': { B: 2, E: 5, A: 1, D: 4, G: 0, C: 3, F: -1 } };
const sigOf = K => (KEYS.find(k => k[0] === K) || ['C', 0])[1];
const keyAccOf = K => { const n = sigOf(K), o = {}; (n > 0 ? SHARP_ORDER.slice(0, n) : FLAT_ORDER.slice(0, -n)).forEach(l => o[l] = n > 0 ? 1 : -1); return o; };
// 그 키에서 이 글자+옥타브의 음 (조표 반영)
const inKey = (L, oct, K) => L + ({ 1: '♯', '-1': '♭' }[keyAccOf(K)[L]] || '') + oct;
// 소리 높이 → 1포지션 근처 TAB 자리 (적힌 음 기준)
function posFor(n, lo = 0, hi = 5) {
  const m = soundOf(n), c = [0, 1, 2, 3].map(s => [s, m - STR[s].m]).filter(([, f]) => f >= lo && f <= hi).sort((a, b) => a[1] - b[1]);
  if (c.length) return c[0]; // 범위 안에서 가장 낮은 프렛 (개방현 우선)
  for (const s of [3, 2, 1, 0]) { const f = m - STR[s].m; if (f >= 0 && f <= 12) return [s, f]; }
  return null;
}

/* ───────── 오선 그리기 ─────────
   sc = { key, time: [4,4], bars: [[{n:'G2', d:4, s, f}, {r:1, d:4}], ...], chords: ['G', ...], tab, names, hl: 음 번호, perRow, maxEv } */
const DOTTED = [12, 6, 3];
function staffSvg(sc) {
  const time = sc.time || [4, 4], keyAcc = keyAccOf(sc.key || 'C'), sig = sigOf(sc.key || 'C');
  const accs = (sig > 0 ? SHARP_ORDER.slice(0, sig) : FLAT_ORDER.slice(0, -sig)).map(l => [sig > 0 ? '♯' : '♭', l]);
  const rows = []; let cur = [], ev = 0;
  sc.bars.forEach((b, i) => { if (cur.length && (cur.length >= (sc.perRow || 4) || ev + b.length > (sc.maxEv || 16))) { rows.push(cur); cur = []; ev = 0; } cur.push(i); ev += b.length; });
  rows.push(cur);
  const W = 680, B = 118, Y = p => B - p * 6, nameY = 158, tabY = sc.names ? 182 : 162;
  const H = (sc.tab ? tabY + 66 : sc.names ? 172 : 150);
  let idx = 0, out = '';
  rows.forEach((row, ri) => {
    let g = '';
    for (let k = 0; k < 5; k++) g += `<line x1="6" y1="${Y(k * 2)}" x2="${W - 6}" y2="${Y(k * 2)}" class="st-l"/>`;
    const yF = Y(6); // 낮은음자리표: F 줄을 감싸는 모양 + 점 두 개
    g += `<circle cx="14" cy="${yF}" r="4.6" class="st-fill"/><path d="M12 ${yF} C12 ${yF - 17} 36 ${yF - 17} 36 ${yF + 1} C36 ${yF + 18} 24 ${yF + 30} 10 ${yF + 37}" class="st-clef"/><circle cx="43" cy="${yF - 6}" r="2.6" class="st-fill"/><circle cx="43" cy="${yF + 6}" r="2.6" class="st-fill"/>`;
    let x = 56;
    accs.forEach(([a, l]) => { g += `<text x="${x}" y="${Y(SIG_P[a][l]) + 7}" class="st-acc">${a}</text>`; x += 13; });
    if (accs.length) x += 6;
    if (ri === 0 && sc.showTime !== false) { g += `<text x="${x + 10}" y="${Y(6) + 9}" class="st-time">${time[0]}</text><text x="${x + 10}" y="${Y(2) + 9}" class="st-time">${time[1]}</text>`; x += 30; }
    x += 6;
    const wOf = b => sc.bars[b].reduce((s, e) => s + 1 + e.d * 0.09, 0) + 0.5, avail = W - 6 - x, tot = row.reduce((s, b) => s + wOf(b), 0);
    row.forEach(bi => {
      const bar = sc.bars[bi], bw = avail * wOf(bi) / tot, x0 = x, state = {};
      if (sc.chords && sc.chords[bi]) g += `<text x="${x0 + 6}" y="16" class="st-ch">${sc.chords[bi]}</text>`;
      let w = 0.4, pos = 0; const info = [];
      bar.forEach(e => {
        const ex = x0 + 10 + (w + 0.5) / wOf(bi) * (bw - 10); w += 1 + e.d * 0.09;
        const it = { e, x: ex, pos, i: idx++ }; pos += e.d; info.push(it);
        if (e.r) return;
        const P = parseN(e.n); it.p = P.p; it.y = Y(P.p);
        const k = P.L + P.oct, now = k in state ? state[k] : (keyAcc[P.L] || 0);
        if (P.acc !== now) { it.acc = { 1: '♯', '-1': '♭', 0: '♮' }[P.acc]; state[k] = P.acc; }
      });
      // 빔 묶음: 같은 박 안의 8분·16분음표
      const groups = []; let gcur = [];
      info.forEach(it => {
        const ok = !it.e.r && it.e.d < 4, beat = Math.floor(it.pos / 4);
        if (ok && gcur.length && Math.floor(gcur[0].pos / 4) === beat) gcur.push(it);
        else { if (gcur.length) groups.push(gcur); gcur = ok ? [it] : []; }
      });
      if (gcur.length) groups.push(gcur);
      groups.forEach(gr => {
        const up = gr.reduce((s, it) => s + it.p, 0) / gr.length < 4;
        gr.forEach(it => { it.up = up; it.grp = gr; });
        if (gr.length < 2) return;
        const by = up ? Math.min(...gr.map(it => it.y)) - 32 : Math.max(...gr.map(it => it.y)) + 32;
        gr.forEach(it => { it.by = by; });
        const sx = it => it.x + (up ? 6.6 : -6.6);
        g += `<line x1="${sx(gr[0])}" y1="${by}" x2="${sx(gr[gr.length - 1])}" y2="${by}" class="st-beam"/>`;
        const y2 = by + (up ? 8 : -8);
        gr.forEach((it, j) => {
          if (it.e.d !== 1) return;
          const nx = gr[j + 1], pv = gr[j - 1];
          if (nx && nx.e.d === 1) g += `<line x1="${sx(it)}" y1="${y2}" x2="${sx(nx)}" y2="${y2}" class="st-beam"/>`;
          else if (!(pv && pv.e.d === 1)) { const to = pv ? sx(it) - 11 : sx(it) + 11; g += `<line x1="${sx(it)}" y1="${y2}" x2="${to}" y2="${y2}" class="st-beam"/>`; }
        });
      });
      info.forEach(it => {
        const e = it.e, hl = sc.hl === it.i ? ' hl' : '';
        let n = `<g class="nt${hl}" data-i="${it.i}">`;
        if (e.r) {
          const yr = Y(4);
          if (e.d >= 16) n += `<rect x="${it.x - 7}" y="${Y(6)}" width="14" height="6" class="st-fill"/>`;
          else if (e.d >= 8) n += `<rect x="${it.x - 7}" y="${yr - 6}" width="14" height="6" class="st-fill"/>`;
          else if (e.d >= 4) n += `<path d="M${it.x - 3} ${yr - 16} l7 9 l-6 7 l7 9 c-6 -3 -10 1 -5 6" class="st-rest"/>`;
          else n += `<circle cx="${it.x - 2}" cy="${Y(5)}" r="2.8" class="st-fill"/><line x1="${it.x + 3}" y1="${Y(5) - 1}" x2="${it.x - 1}" y2="${Y(1)}" class="st-rest"/>${e.d === 1 ? `<circle cx="${it.x - 4}" cy="${Y(3)}" r="2.8" class="st-fill"/>` : ''}`;
          if (DOTTED.includes(e.d)) n += `<circle cx="${it.x + 11}" cy="${Y(5)}" r="2.2" class="st-fill"/>`;
          g += n + '</g>'; return;
        }
        for (let q = -2; q >= it.p; q -= 2) n += `<line x1="${it.x - 12}" y1="${Y(q)}" x2="${it.x + 12}" y2="${Y(q)}" class="st-l"/>`;
        for (let q = 10; q <= it.p; q += 2) n += `<line x1="${it.x - 12}" y1="${Y(q)}" x2="${it.x + 12}" y2="${Y(q)}" class="st-l"/>`;
        if (it.acc) n += `<text x="${it.x - 15}" y="${it.y + 7}" class="st-acc sm">${it.acc}</text>`;
        const open = e.d >= 8;
        n += `<ellipse cx="${it.x}" cy="${it.y}" rx="7.4" ry="5.4" transform="rotate(-20 ${it.x} ${it.y})" class="${open ? 'st-open' : 'st-head'}"/>`;
        if (DOTTED.includes(e.d)) n += `<circle cx="${it.x + 13}" cy="${it.y - (it.p % 2 === 0 ? 3 : 0)}" r="2.3" class="st-fill"/>`;
        if (e.d < 16) {
          const up = it.up ?? it.p < 4, sx = it.x + (up ? 6.6 : -6.6), ey = it.by ?? (it.y + (up ? -34 : 34));
          n += `<line x1="${sx}" y1="${it.y + (up ? -1 : 1)}" x2="${sx}" y2="${ey}" class="st-stem"/>`;
          if (e.d < 4 && !(it.grp && it.grp.length > 1)) {
            const dy = up ? 1 : -1, flag = o => `<path d="M${sx} ${ey + o * dy} q10 ${8 * dy} 8 ${22 * dy}" class="st-flag"/>`;
            n += flag(0) + (e.d === 1 ? flag(8) : '');
          }
        }
        if (sc.names) n += `<text x="${it.x}" y="${nameY}" class="st-name">${noOct(e.n)}</text>`;
        if (sc.tab && e.s != null) n += `<rect x="${it.x - 9}" y="${tabY + (3 - e.s) * 16 - 9}" width="18" height="18" class="tb-bg"/><text x="${it.x}" y="${tabY + (3 - e.s) * 16 + 6}" class="st-tabf">${e.f}</text>`;
        g += n + '</g>';
      });
      x += bw;
      g += `<line x1="${x}" y1="${Y(8)}" x2="${x}" y2="${Y(0)}" class="st-bar"/>`;
    });
    if (sc.tab) { let t = ''; [3, 2, 1, 0].forEach((s, i) => { t += `<line x1="34" y1="${tabY + i * 16}" x2="${x}" y2="${tabY + i * 16}" class="tb-l"/><text x="12" y="${tabY + i * 16 + 5}" class="st-sn">${STR[s].n}</text>`; }); g = t + g; }
    out += `<svg class="staff" viewBox="0 0 ${W} ${H}" role="img" aria-label="악보">${g}</svg>`;
  });
  return out;
}
// 악보 재생 (하이라이트 따라가기)
function playScore(sc, rate = 1, box) {
  stopAll();
  const e16 = 60 / ((sc.bpm || 80) * rate) / 4; let t = 0, i = 0;
  sc.bars.forEach((bar, bi) => {
    if (sc.chords && sc.chords[bi] && sc.comp) { const c = sc.comp[bi]; if (c) comp(parsePc(c[0]), c[1], t, bar.reduce((s, e) => s + e.d, 0) * e16 * 0.95, 0.06); }
    bar.forEach(e => {
      const k = i++;
      if (!e.r) pluck(soundOf(e.n), t, e.d * e16 * 0.95, 0.5);
      if (box) later(() => { $$('.nt.on', box).forEach(x => x.classList.remove('on')); const el = box.querySelector(`.nt[data-i="${k}"]`); if (el) el.classList.add('on'); }, t * 1000 + 30);
      t += e.d * e16;
    });
  });
  if (box) later(() => $$('.nt.on', box).forEach(x => x.classList.remove('on')), t * 1000 + 400);
}
// 악보 데이터 검사 (check.js에서 사용)
function validateScore(sc, name) {
  const P = [], len = (sc.time || [4, 4])[0] * 16 / (sc.time || [4, 4])[1];
  sc.bars.forEach((b, i) => {
    const sum = b.reduce((s, e) => s + e.d, 0); if (sum !== len) P.push([name, 'bar', i + 1, 'sum', sum]);
    b.forEach(e => {
      if (![16, 12, 8, 6, 4, 3, 2, 1].includes(e.d)) P.push([name, 'dur', e.d]);
      if (e.r) return;
      parseN(e.n);
      if (sc.tab) { if (e.s == null || midiAt(e.s, e.f) !== soundOf(e.n)) P.push([name, 'tab', i + 1, e.n, e.s, e.f]); if (e.f < 0 || e.f > 12) P.push([name, 'fret', e.f]); }
      if (soundOf(e.n) < 28) P.push([name, 'below low E', e.n]);
    });
  });
  if (/NaN|undefined/.test(staffSvg(sc))) P.push([name, 'svg']);
  return P;
}

/* ───────── 짧은 표기로 악보 만들기 ─────────
   'G2:4 D3:2 r:4' → 음표 목록, TAB 자리는 posFor로 자동 (직접 줄 땐 'G2:4@0.3') */
function bar(str, lo, hi) {
  return str.trim().split(/\s+/).map(t => {
    const [a, at] = t.split('@'), [n, d] = a.split(':');
    if (n === 'r') return { r: 1, d: +d };
    const e = { n, d: +d }, sf = at ? at.split('.').map(Number) : posFor(n, lo, hi);
    if (sf) { e.s = sf[0]; e.f = sf[1]; }
    return e;
  });
}
const sv = (o) => ({ bpm: 80, ...o });

/* ───────── 리듬 탭 ───────── */
const RHY = [
  ['4 4 4 4', '8 4 4', '4 4 8', '8 8', '16', '4 r4 4 4', '12 4', '4 4 r4 4', '2 2 4 4 4', '4 2 2 4 4', '2 2 2 2 4 4', '6 2 4 4', '4 6 2 4', 'r2 2 4 4 4'],
  ['1 1 1 1 4 4 4', '2 1 1 4 4 4', '1 1 2 4 4 4', '3 1 4 4 4', '3 1 3 1 4 4', '1 1 1 1 1 1 1 1 4 4', '2 4 2 4 4', '4 3 1 2 2 4', '2 1 1 2 1 1 4 4'],
];
const rhyBar = str => str.split(' ').map(x => x[0] === 'r' ? { r: 1, d: +x.slice(1) } : { n: 'D3', d: +x });
function tapQuiz(stage, title, lvl, p, bpm) {
  return {
    stage, title, items: () => RHY[lvl].map((_, i) => `${p}:${i}`),
    make(key) {
      const pat = rhyBar(RHY[lvl][+key.split(':')[1]]), sc = { key: 'C', bars: [pat], maxEv: 20 }, beat = 60 / bpm;
      const onsets = []; let t = 0; pat.forEach(e => { if (!e.r) onsets.push(t); t += e.d / 4 * beat; });
      let got = null;
      return {
        prompt: `악보의 리듬대로 <b>탭</b>하세요 <small>(♩ = ${bpm})</small>`, html: staffSvg(sc),
        custom(box, done) {
          box.innerHTML = staffSvg(sc) + `<div class="beats">${'<i></i>'.repeat(4)}</div><button class="tappad" id="tp">▶ 시작 (예비박 4번 후 탭)</button><p class="note">이어폰 소리가 늦게 들려도 괜찮아요. 처음 탭에 맞춰 보정해요.</p>`;
          const pad = $('#tp', box); let state = 'idle', t0 = 0; const taps = [];
          const flash = k => { $$('.beats i', box).forEach((x, j) => x.classList.toggle('on', j === k % 4)); };
          pad.onpointerdown = ev => {
            ev.preventDefault();
            if (state === 'idle') {
              state = 'count'; pad.textContent = '준비…'; const c = audio(); master(c); const lead = 0.25;
              for (let k = 0; k < 8; k++) { drum('h', lead + k * beat); later(() => flash(k), (lead + k * beat) * 1000); }
              t0 = performance.now() + (lead + 4 * beat) * 1000;
              later(() => { state = 'rec'; pad.textContent = '탭!'; pad.classList.add('rec'); }, (lead + 4 * beat) * 1000 - 120);
              later(() => { state = 'done'; pad.classList.remove('rec'); flash(-1); got = judge(taps); done(got.ok); }, (lead + 9 * beat) * 1000);
            } else if (state === 'rec') { taps.push((performance.now() - t0) / 1000); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 80); }
          };
        },
        reveal(v, ok) {
          const bw = 640, sx = s => 20 + s / (4 * beat) * bw;
          let g = `<line x1="20" y1="30" x2="${20 + bw}" y2="30" class="tb-l"/>`;
          for (let k = 0; k <= 4; k++) g += `<line x1="${sx(k * beat)}" y1="22" x2="${sx(k * beat)}" y2="38" class="tb-b"/>`;
          onsets.forEach(o => { g += `<circle cx="${sx(o)}" cy="20" r="7" class="rt-exp"/>`; });
          (got ? got.shifted : []).forEach(tp => { if (tp > -beat && tp < 4.5 * beat) g += `<circle cx="${sx(tp)}" cy="42" r="6" class="rt-tap"/>`; });
          $('.boardwrap').innerHTML = staffSvg(sc) + `<svg class="staff" viewBox="0 0 680 60">${g}</svg><p class="cap">위 = 악보 · 아래 = 내 탭</p>`;
        },
        correct: v => v === true,
        explain: '', play: () => { stopAll(); pat.reduce((t, e) => { if (!e.r) pluck(soundOf('D3'), t, e.d / 4 * beat * 0.9, 0.5); return t + e.d / 4 * beat; }, 0.1); },
        wait: 3000,
        get explain2() { return got ? got.msg : ''; },
      };
      function judge(taps) {
        if (!taps.length) return { ok: false, shifted: [], msg: '탭이 없었어요.' };
        const near = o => taps.reduce((b, t) => Math.abs(t - o) < Math.abs(b - o) ? t : b);
        // 먼저 첫 탭을 첫 음에 맞추고(이어폰 지연), 그 근처에서 전체 중간값으로 다듬는다
        const off0 = Math.max(-0.15, Math.min(0.4, taps[0] - onsets[0]));
        const d = onsets.map(o => near(o + off0) - o).sort((a, b) => a - b), off = Math.max(-0.15, Math.min(0.4, d[Math.floor(d.length / 2)]));
        const shifted = taps.map(t => t - off), gaps = onsets.slice(1).map((o, i) => o - onsets[i]);
        const tol = Math.max(0.06, Math.min(0.13, 0.45 * Math.min(beat, ...gaps)));
        const used = new Set(); let hit = 0;
        onsets.forEach(o => { const j = shifted.findIndex((t, k) => !used.has(k) && Math.abs(t - o) <= tol); if (j >= 0) { used.add(j); hit++; } });
        const extra = taps.length - used.size, ok = hit === onsets.length && extra === 0;
        return { ok, shifted, msg: ok ? '리듬이 맞아요.' : `${onsets.length}개 중 ${hit}개 맞음${extra ? `, 남는 탭 ${extra}개` : ''}. 아래 그림에서 어긋난 곳을 보고 ▶로 들어보세요.` };
      }
    },
  };
}

/* ───────── 퀴즈 ───────── */
const IN_STAFF = ['G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3'], LEDGER = ['E2', 'F2', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4'];
const letterChoices = () => LETTERS.map(l => ({ v: l, label: l }));
function nameQuiz(stage, title, list, p) {
  return {
    stage, title, items: () => list.map(n => `${p}:${n}`),
    make(key) {
      const n = key.split(':')[1], P = parseN(n), pos = posFor(n, 0, 12), sc = { key: 'C', bars: [[{ n, d: 16 }]], showTime: false };
      return {
        prompt: '이 음의 이름은?', html: staffSvg(sc), afterHtml: staffSvg({ ...sc, names: true }),
        choices: letterChoices(), correct: v => v === P.L,
        explain: `<b>${P.L}</b> (${P.p % 2 === 0 ? '줄' : '칸'}). ${P.p >= 0 && P.p <= 8 ? `가운데 줄은 D, 위에서 둘째 줄이 F예요.` : P.p < 0 ? '덧줄: 오선 아래로 줄·칸을 이어서 세요. 첫 덧줄 = E (베이스 개방 E현).' : '덧줄: 맨 윗줄 A 위로 이어서 세요. 첫 덧줄 = C.'} 지판: ${STR[pos[0]].n}현 ${pos[1]}프렛.`,
        play: () => pluck(soundOf(n)),
      };
    },
  };
}
const POS_LIST = ['E2', 'F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4', 'F♯2', 'B♭2', 'C♯3', 'E♭3', 'F♯3', 'G♯2', 'B♭3', 'D4'];
const KEY_LIST = ['G', 'D', 'A', 'F', 'B♭', 'E♭'];
const ACC_TYPES = ['carry', 'nat', 'bar', 'oct'];
const VALUES = [[16, '온음표', '4박'], [12, '점2분음표', '3박'], [8, '2분음표', '2박'], [6, '점4분음표', '1박 반'], [4, '4분음표', '1박'], [3, '점8분음표', '4분의 3박'], [2, '8분음표', '반 박'], [1, '16분음표', '4분의 1박']];
const RESTS = [[16, '온쉼표', '4박'], [8, '2분쉼표', '2박'], [4, '4분쉼표', '1박'], [2, '8분쉼표', '반 박']];
// 키 안의 음 목록 (낮은 음부터, 적힌 음)
function keyNotes(K, lo, hi) {
  const out = [];
  for (let oct = 1; oct <= 4; oct++) LETTERS.forEach(L => { const n = inKey(L, oct, K), m = parseN(n).midi; if (m >= parseN(lo).midi && m <= parseN(hi).midi) out.push(n); });
  return out.sort((a, b) => parseN(a).midi - parseN(b).midi);
}
function melody(K, lo, hi, len, leap) {
  const ns = keyNotes(K, lo, hi); let i = 1 + rnd(ns.length - 2); const out = [i];
  while (out.length < len) { const st = (rnd(2) ? 1 : -1) * (1 + rnd(leap ? 3 : 2)), j = i + st; if (j >= 0 && j < ns.length && j !== i) { out.push(j); i = j; } }
  return { ns, idx: out };
}
const READ_QUIZ = {
  rdName: { ...nameQuiz(101, '오선 안의 음 이름', IN_STAFF, 'sn') },
  rdLedger: { ...nameQuiz(101, '덧줄 음 이름', LEDGER, 'sl') },
  rdPos: {
    stage: 102, title: '악보 보고 지판 짚기 (옥타브까지)',
    items: () => POS_LIST.map(n => `sp:${n}`),
    make(key) {
      const n = key.split(':')[1], m = soundOf(n), all = [];
      for (let s = 0; s < 4; s++) { const f = m - STR[s].m; if (f >= 0 && f <= 12) all.push({ s, f, t: noOct(n), c: 'ok' }); }
      return {
        prompt: '이 음을 지판에서 짚어보세요 <small>(같은 높이로)</small>', html: staffSvg({ key: 'C', bars: [[{ n, d: 16 }]], showTime: false }),
        board: { tap: true }, tap: true, after: { marks: all },
        correct: v => midiAt(v.s, v.f) === m,
        explain: `<b>${noOct(n)}</b>: ${all.map(x => `${STR[x.s].n}현 ${x.f}프렛`).join(', ')}. 같은 이름이라도 옥타브가 다르면 틀린 자리예요.`,
        play: () => pluck(m),
      };
    },
  },
  rdKey: {
    stage: 103, title: '조표 붙은 음 읽기',
    items() { const k = []; KEY_LIST.forEach(K => LETTERS.forEach(L => k.push(`sk:${K}:${L}`))); return k; },
    make(key) {
      const [, K, L] = key.split(':'), oct = ['C', 'D', 'E'].includes(L) ? 3 : pick([2, 3]); // E♭2는 4현 베이스보다 낮아서 E는 위 옥타브만
      const n = inKey(L, oct, K), sc = { key: K, bars: [[{ n, d: 16 }]], showTime: false };
      return {
        prompt: `조표를 보고, 이 음은?`, html: staffSvg(sc), afterHtml: staffSvg({ ...sc, names: true }),
        choices: noteChoices(), correct: v => v === parsePc(noOct(n)),
        explain: `<b>${noOct(n)}</b>. ${K} 메이저 조표 = ${sigText(sigOf(K))}${sigOf(K) ? ` (${sigNotes(sigOf(K)).join(' ')})` : ''}. ${keyAccOf(K)[L] ? '조표가 이 음에 붙어요.' : '조표에 없는 음이라 그대로예요.'}`,
        play: () => pluck(soundOf(n)),
      };
    },
  },
  rdAcc: {
    stage: 103, title: '임시표 규칙',
    items: () => ACC_TYPES.map(t => `sa:${t}`),
    make(key) {
      const t = key.split(':')[1], L = pick(['F', 'C', 'G']), up = { F: 'G', C: 'D', G: 'A' }[L];
      let sc, ans, why, hl;
      if (t === 'carry') { sc = { key: 'C', bars: [[{ n: `${L}♯3`, d: 4 }, { n: `${up}3`, d: 4 }, { n: `${L}♯3`, d: 4 }, { n: `${up}3`, d: 4 }]] }; hl = 2; ans = `${L}♯`; why = '임시표는 그 마디 끝까지 같은 높이의 음에 계속 적용돼요.'; }
      if (t === 'nat') { sc = { key: 'D', bars: [[{ n: 'D3', d: 4 }, { n: `${L}3`, d: 4 }, { n: 'E3', d: 4 }, { n: 'D3', d: 4 }]] }; hl = 1; ans = L === 'G' ? 'G' : L; why = L === 'G' ? 'D 메이저 조표에 G는 없어서 원래 G예요.' : `♮(제자리표)가 조표의 ♯을 취소해요.`; }
      if (t === 'bar') { sc = { key: 'C', bars: [[{ n: `${L}♯3`, d: 8 }, { n: `${up}3`, d: 8 }], [{ n: `${L}3`, d: 8 }, { n: `${up}3`, d: 8 }]] }; hl = 2; ans = L; why = '마디줄을 넘으면 임시표는 사라져요.'; }
      if (t === 'oct') { sc = { key: 'C', bars: [[{ n: `${L}♯2`, d: 4 }, { n: `${up}2`, d: 4 }, { n: `${L}3`, d: 8 }]] }; hl = 2; ans = L; why = '임시표는 같은 높이(옥타브)에만 적용돼요. 다른 옥타브는 원래 음이에요.'; }
      return {
        prompt: '<b>색칠된 음</b>의 이름은?', html: staffSvg({ ...sc, hl }), afterHtml: staffSvg({ ...sc, hl, names: true }),
        choices: noteChoices(), correct: v => v === parsePc(ans),
        explain: `<b>${ans}</b>. ${why}`, play: () => playScore(sc, 1),
      };
    },
  },
  rdVal: {
    stage: 104, title: '음표·쉼표 길이',
    items: () => [...VALUES.map(v => `sv:n:${v[0]}`), ...RESTS.map(v => `sv:r:${v[0]}`)],
    make(key) {
      const [, t, ds] = key.split(':'), d = +ds, list = t === 'n' ? VALUES : RESTS, it = list.find(v => v[0] === d);
      return {
        prompt: `이 ${t === 'n' ? '음표' : '쉼표'}는 몇 박? <small>(4분음표 = 1박)</small>`, html: staffSvg({ key: 'C', bars: [[t === 'n' ? { n: 'D3', d } : { r: 1, d }]], showTime: false }),
        choices: VALUES.map(v => ({ v: v[2], label: v[2] })), correct: v => v === it[2],
        explain: `<b>${it[1]} = ${it[2]}</b>. ${DOTTED.includes(d) ? '점은 원래 길이의 반을 더해요.' : ''}`,
        play: () => { if (t === 'n') pluck(soundOf('D3'), 0, d * 0.19); },
      };
    },
  },
  rdTapA: tapQuiz(104, '리듬 탭 (4분·8분)', 0, 'st', 72),
  rdTapB: tapQuiz(104, '리듬 탭 (16분·점음표)', 1, 'su', 60),
  rdSeq: {
    stage: 105, title: '네 음 한 번에 읽기',
    items() { const k = []; ['C', 'G', 'F', 'D', 'B♭'].forEach(K => [0, 1].forEach(l => k.push(`sq:${K}:${l}`))); return k; },
    make(key) {
      const [, K, ls] = key.split(':'), l = +ls, { ns, idx } = melody(K, l ? 'E2' : 'G2', l ? 'D4' : 'A3', 4, l === 1);
      const nm = ix => ix.map(i => noOct(ns[i])).join(' '), ans = nm(idx), wrong = [];
      if (idx.every(i => i + 1 < ns.length)) wrong.push(nm(idx.map(i => i + 1)));
      if (idx.every(i => i > 0)) wrong.push(nm(idx.map(i => i - 1)));
      for (let k = 0; k < 6; k++) { const j = rnd(4), c = idx.slice(), d = c[j] + (rnd(2) ? 1 : -1); if (d >= 0 && d < ns.length) { c[j] = d; wrong.push(nm(c)); } }
      const sc = { key: K, bars: [idx.map(i => ({ n: ns[i], d: 4 }))] };
      return {
        prompt: `<b>${K} 메이저</b>. 네 음을 순서대로 읽으면?`, html: staffSvg(sc), afterHtml: staffSvg({ ...sc, names: true }),
        choices: opts(ans, wrong.filter(w => w !== ans)), correct: v => v === ans,
        explain: `<b>${ans}</b>. 첫 음만 정확히 읽고, 나머지는 위로/아래로 몇 칸 움직였는지로 읽어요.`, play: () => playScore({ ...sc, bpm: 90 }),
      };
    },
  },
  rdPlay: {
    stage: 105, title: '🎸 보고 치기 (스스로 채점)', home: true,
    items() { const k = []; ['C', 'G', 'F', 'D'].forEach(K => [0, 1].forEach(l => k.push(`sx:${K}:${l}`))); return k; },
    make(key) {
      const [, K, ls] = key.split(':'), l = +ls, bars = [];
      for (let b = 0; b < 2; b++) {
        const pat = rhyBar(pick(RHY[0].slice(0, l ? 14 : 8)).replace(/r\d+/g, m => m)).map(e => e);
        const { ns, idx } = melody(K, 'E2', 'G3', pat.filter(e => !e.r).length + 1, l === 1); let j = 0;
        bars.push(pat.map(e => e.r ? e : (() => { const n = ns[idx[j++]], [s, f] = posFor(n, 0, 5); return { n, d: e.d, s, f }; })()));
      }
      const sc = { key: K, bars, bpm: 70 };
      return {
        prompt: `<b>${K} 메이저</b>. 베이스로 쳐 보고 답을 확인하세요`, html: staffSvg(sc),
        custom(box, done) {
          box.innerHTML = staffSvg(sc) + '<button class="primary" id="rv" style="width:100%">답 보기 (TAB · 소리)</button>';
          $('#rv', box).onclick = () => {
            box.innerHTML = staffSvg({ ...sc, tab: true, names: true }) + '<div class="btnrow"><button class="snd" id="pl">▶ 듣기</button><button class="snd" id="sl">🐢 느리게</button></div><div class="btnrow" style="margin-top:8px"><button class="choice" id="ok">맞게 쳤어요</button><button class="choice" id="ng">틀렸어요</button></div>';
            playScore(sc, 1, box);
            $('#pl', box).onclick = () => playScore(sc, 1, box); $('#sl', box).onclick = () => playScore(sc, 0.6, box);
            $('#ok', box).onclick = () => done(true); $('#ng', box).onclick = () => done(false);
          };
        },
        correct: v => v === true, explain: '틀린 곳은 느리게 다시 쳐 보세요. 박을 멈추지 않는 게 우선이에요.', play: () => {}, wait: 1200,
      };
    },
  },
};
// 리듬 탭 퀴즈는 판정 결과를 설명으로 보여준다
['rdTapA', 'rdTapB'].forEach(id => { const mk = READ_QUIZ[id].make; READ_QUIZ[id].make = key => { const q = mk(key); Object.defineProperty(q, 'explain', { get: () => q.explain2 }); return q; }; });

/* ───────── 곡 (저작권이 끝난 클래식) ───────── */
const SONGS = {
  canon: sv({ t: '파헬벨: 캐논 베이스 라인 (D 메이저)', key: 'D', bpm: 60, tab: true, chords: ['D · A', 'Bm · F♯m', 'G · D', 'G · A'],
    bars: [bar('D3:8 A2:8'), bar('B2:8 F♯2:8'), bar('G2:8 D3:8'), bar('G2:8 A2:8')] }),
  ode: sv({ t: '베토벤: 환희의 송가 (G 메이저, 덧줄 연습)', key: 'G', bpm: 90, tab: true,
    bars: [bar('B3:4 B3:4 C4:4 D4:4', 2, 7), bar('D4:4 C4:4 B3:4 A3:4', 2, 7), bar('G3:4@2.5 G3:4@2.5 A3:4 B3:4', 2, 7), bar('B3:6 A3:2 A3:8', 2, 7)] }),
  minuet: sv({ t: '바흐(페촐트): 미뉴에트 G장조 앞 8마디 (3/4박자)', key: 'G', time: [3, 4], bpm: 100, tab: true, perRow: 2, maxEv: 10,
    bars: [bar('D3:4 G2:2 A2:2 B2:2 C3:2'), bar('D3:4 G2:4 G2:4'), bar('E3:4 C3:2 D3:2 E3:2 F♯3:2'), bar('G3:4@2.5 G2:4 G2:4'),
      bar('C3:4 D3:2 C3:2 B2:2 A2:2'), bar('B2:4 C3:2 B2:2 A2:2 G2:2'), bar('F♯2:4 G2:2 A2:2 B2:2 G2:2'), bar('A2:12')] }),
  prelude: sv({ t: '바흐: 무반주 첼로 모음곡 1번 전주곡, 1~4마디', key: 'G', bpm: 66, tab: true, perRow: 1, maxEv: 16, chords: ['G', 'C/G', 'D7/G', 'G'],
    bars: ['G2:1 D3:1 B3:1 A3:1 B3:1 D3:1 B3:1 D3:1', 'G2:1 E3:1 C4:1 B3:1 C4:1 E3:1 C4:1 E3:1', 'G2:1 F♯3:1 C4:1 B3:1 C4:1 F♯3:1 C4:1 F♯3:1', 'G2:1 G3:1@2.5 B3:1 A3:1 B3:1 G3:1@2.5 B3:1 G3:1@2.5']
      .map(s => bar(`${s} ${s}`)) }),
};
const ex = (key, bars, o = {}) => ({ key, bars, ...o });

/* ───────── 레슨 ───────── */
const R = (id, stage, label, title, quizzes, cards) => ({ id, stage, label, track: 'read', title, quizzes, cards });
LESSONS.push(
  R('r1', 101, 'R1', '오선과 낮은음자리표', ['rdName', 'rdLedger'], [
    { h: '악보는 지판의 지도', b: `<p>악보는 <b>위아래 = 음 높이</b>, <b>왼쪽에서 오른쪽 = 시간</b>이에요. 줄 5개(오선)와 그 사이 칸 4개에 음표를 놓아요.</p><p><b>줄 → 칸 → 줄 → 칸</b> 순서로 한 칸 오를 때마다 알파벳이 하나씩 올라가요. 줄에서 바로 위 칸으로 가면 2도, 줄에서 다음 줄로 가면 3도예요.</p>`,
      staffs: [ex('C', [bar('G2:4 A2:4 B2:4 C3:4'), bar('D3:4 E3:4 F3:4 G3:4'), bar('A3:16')], { names: true, showTime: false })] },
    { h: '낮은음자리표 = F를 알려주는 기호', b: `<p>앞에 붙은 기호의 <b>두 점 사이에 있는 줄이 F</b>예요(위에서 둘째 줄). 그래서 "F 음자리표"라고도 해요.</p><p>모르는 음이 나오면 이 F에서 위아래로 세면 돼요. 하지만 <b>매번 세면 느려요</b>. 아래 두 문장으로 한 번에 외우세요.</p>
      <p class="big">줄 (아래부터): G B D F A<br>칸 (아래부터): A C E G</p><p class="note">영어권 암기법: 줄 "Good Boys Do Fine Always", 칸 "All Cows Eat Grass".</p>`,
      staffs: [ex('C', [bar('G2:4 B2:4 D3:4 F3:4'), bar('A3:4 A2:4 C3:4 E3:4'), bar('G3:16')], { names: true, showTime: false })] },
    { h: '덧줄: 오선 밖의 음', b: `<p>오선보다 낮거나 높은 음은 짧은 <b>덧줄</b>을 그어 이어서 세요.</p><p><b>아래 첫 덧줄 = E</b>. 베이스의 개방 E현이에요. 그래서 베이스 악보에서 제일 자주 보는 덧줄이에요.</p><p><b>위 첫 덧줄 = C</b> (가운데 C). 첼로 곡에는 위쪽 덧줄이 많이 나와요.</p>`,
      staffs: [ex('C', [bar('E2:4 F2:4 G2:8'), bar('A3:4 B3:4 C4:4 D4:4'), bar('E4:4 F4:4 G4:8')], { names: true, showTime: false })] },
    { h: '베이스는 한 옥타브 낮게 소리 나요', b: `<p>베이스 악보는 읽기 편하게 <b>실제 소리보다 한 옥타브 높게</b> 적는 약속이 있어요. 그래서 악보의 덧줄 E가 개방 E현이에요.</p><p>첼로 악보는 적힌 대로 소리 나요. 그러니 첼로 악보를 베이스로 <b>적힌 그대로</b> 치면 첼로보다 한 옥타브 낮게 울려요. 음악은 똑같고 더 묵직할 뿐이라, 대부분 그렇게 쳐요.</p>` },
    { h: '읽는 연습은 이렇게', b: `<ol class="songs"><li>음표를 보고 <b>세지 말고 바로</b> 이름을 말하기. 목표는 1초</li><li>오선 안 9개가 바로 나오면 덧줄로</li><li>틀리면 기준음에서 세지 말고, 그 음을 한 번 더 보고 외우기</li></ol><p>퀴즈는 속도를 재요. 맞혀도 느리면 "느림"으로 남아서 다시 나와요.</p>` },
  ]),
  R('r2', 102, 'R2', '악보 → 지판', ['rdPos'], [
    { h: '같은 음, 여러 자리', b: `<p>지판에는 같은 높이의 음이 여러 자리에 있어요. 악보의 D(가운데 줄)는 <b>D현 개방, A현 5프렛, E현 10프렛</b> 세 곳이에요.</p><p>악보는 높이만 알려 줄 뿐, <b>어디서 칠지는 연주자가 정해요</b>.</p>`,
      staffs: [ex('C', [[{ n: 'D3', d: 16, s: 2, f: 0 }]], { tab: true, showTime: false })], board: { marks: [{ s: 2, f: 0, t: 'D', c: 'ok' }, { s: 1, f: 5, t: 'D', c: 'ok' }, { s: 0, f: 10, t: 'D', c: 'ok' }] } },
    { h: '1포지션 지도', b: `<p>0~4프렛(개방현 포함)이 <b>1포지션</b>이에요. 초견은 대부분 여기서 시작해요. 악보와 TAB을 같이 보면서 줄마다 어느 음이 있는지 외우세요.</p>`,
      scores: [sv({ t: '1포지션의 자연음', key: 'C', bpm: 90, tab: true, names: true, showTime: false, bars: [bar('E2:4 F2:4 G2:4 A2:4'), bar('B2:4 C3:4 D3:4 E3:4'), bar('F3:4 G3:4 A3:4 B3:4'), bar('C4:16@3.5')] })] },
    { h: '자리를 고르는 기준', b: `<ol class="songs"><li><b>손을 덜 옮기는 쪽</b>: 다음 몇 음까지 보고 한 포지션에 담기는 자리</li><li><b>개방현</b>: 손을 옮길 시간을 벌어 주지만, 계속 울리니 끊어 줘야 해요</li><li><b>음색</b>: 같은 음도 굵은 줄 높은 프렛은 더 두툼해요</li></ol><p>처음엔 1포지션 고정 → 익숙해지면 5포지션(5~8프렛)도.</p>` },
    { h: '악보의 간격 = 지판의 모양', b: `<p>2단계에서 배운 음정 모양이 악보 읽기를 빠르게 해 줘요.</p>${table(['악보에서', '음정', '지판 모양'], [['줄 → 바로 위 칸', '2도', '같은 줄 1~2프렛'], ['줄 → 다음 줄', '3도', `한 줄 ${UP}, 1~2프렛 왼쪽`], ['줄 → 칸 둘 건너', '4도', `한 줄 ${UP}, 같은 프렛`], ['줄 → 두 줄 위', '5도', `한 줄 ${UP}, 2프렛 오른쪽`]])}<p>음 하나하나 이름을 읽기보다 <b>"3도 위"를 보고 손 모양으로 바로</b> 가는 게 초견의 핵심이에요.</p>` },
  ]),
  R('r3', 103, 'R3', '조표와 임시표', ['rdKey', 'rdAcc'], [
    { h: '조표 = 곡 전체의 약속', b: `<p>음자리표 바로 뒤의 ♯·♭이 <b>조표</b>예요. 그 줄이나 칸의 음은 <b>곡 전체에서, 모든 옥타브에서</b> 반음 올리거나 내려 쳐요.</p><p>아래는 G 메이저(F♯ 하나). F에 ♯이 따로 안 붙어 있어도 F♯으로 쳐요.</p>`,
      scores: [sv({ t: 'G 메이저 스케일', key: 'G', bpm: 90, tab: true, names: true, bars: [bar('G2:4 A2:4 B2:4 C3:4'), bar('D3:4 E3:4 F♯3:4 G3:4')] })] },
    { h: '조표 순서는 3단계와 같아요', b: `<p class="big">♯: F C G D A E<br>♭: B E A D G</p><p>♯ 1개 = G, 2개 = D, 3개 = A … ♭ 1개 = F, 2개 = B♭, 3개 = E♭. 3단계 퀴즈 "조표"와 연결돼요.</p><p><b>요령</b>: 마지막 ♯의 반음 위가 그 키. 마지막에서 둘째 ♭이 그 키.</p>`,
      staffs: [ex('E♭', [[{ r: 1, d: 16 }]], { showTime: false }), ex('A', [[{ r: 1, d: 16 }]], { showTime: false })] },
    { h: '임시표: 그 마디, 그 높이만', b: `<p>음표 바로 앞에 붙은 ♯ ♭ ♮을 <b>임시표</b>라고 해요.</p><ul class="songs"><li>그 <b>마디 끝까지</b> 같은 높이의 음에 계속 적용</li><li><b>다른 옥타브</b>에는 적용 안 됨</li><li>마디줄을 넘으면 사라짐</li><li><b>♮ 제자리표</b>: 조표나 앞의 임시표를 취소</li></ul>`,
      scores: [sv({ t: 'C 메이저에서: F♯ → (계속 F♯) → 다음 마디는 F', key: 'C', bpm: 80, tab: true, names: true, bars: [bar('F♯3:4 G3:4 F♯3:4 E3:4'), bar('F3:4 E3:4 D3:8')] })] },
    { h: '읽기 전에 3초', b: `<p>치기 전에 <b>조표 → 박자표 → 가장 높은 음과 낮은 음</b>을 먼저 봐요. "이 곡은 F를 F♯으로, 3박자, 덧줄은 C까지"라고 정하고 들어가면 틀릴 일이 확 줄어요.</p><p>키를 알면 <b>3단계 포지션 운지</b>를 그대로 쓸 수 있어서, 조표 자체가 손 모양 힌트예요.</p>` },
  ]),
  R('r4', 104, 'R4', '리듬 읽기', ['rdVal', 'rdTapA', 'rdTapB'], [
    { h: '음표의 길이', b: `<p>4분음표를 <b>1박</b>으로 놓고, 반씩 쪼개져요. 머리가 비면 길고, 꼬리(깃발)가 많을수록 짧아요.</p>${table(['음표', '박'], VALUES.filter(v => !DOTTED.includes(v[0])).map(v => [v[1], v[2]]))}`,
      scores: [sv({ t: '온 → 2분 → 4분 → 8분 → 16분', key: 'C', bpm: 80, bars: [rhyBar('16'), rhyBar('8 8'), rhyBar('4 4 4 4'), rhyBar('2 2 2 2 2 2 2 2'), rhyBar('1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1')], perRow: 2, maxEv: 16 })] },
    { h: '쉼표와 점', b: `<p><b>쉼표</b>는 같은 길이만큼 소리를 내지 않는 것. 베이스에서 쉼표는 <b>줄을 손으로 막아서</b> 소리를 끊어야 해요.</p><p><b>점</b>은 원래 길이의 반을 더해요. 점4분 = 1박 반, 점8분 = 4분의 3박. 점8분 + 16분은 "따~단" 하는 튀는 리듬이에요.</p>`,
      scores: [sv({ t: '쉼표와 점음표', key: 'C', bpm: 80, bars: [rhyBar('4 r4 4 r4'), rhyBar('6 2 6 2'), rhyBar('3 1 3 1 4 4')] })] },
    { h: '박자표: 한 마디에 몇 박', b: `<p><b>4/4</b>: 4분음표 4박이 한 마디. 대부분의 곡.<br><b>3/4</b>: 3박이 한 마디. 미뉴에트, 왈츠.<br><b>6/8</b>: 8분음표 6개, 크게 두 박으로 느껴요.</p><p>위 숫자 = 한 마디의 박 수, 아래 숫자 = 무슨 음표를 1박으로 볼지.</p>` },
    { h: '박 단위로 묶어 읽기', b: `<p>8분·16분음표는 <b>한 박씩 막대(빔)로 묶어서</b> 적어요. 그러니 음표를 하나씩 세지 말고 <b>묶음 하나 = 1박</b>으로 보세요.</p><p>세는 법: 4분 "<b>1 2 3 4</b>", 8분 "<b>1 앤 2 앤</b>", 16분 "<b>1 이 앤 아</b>"(1-e-&-a).</p>`,
      scores: [sv({ t: '한 박 안의 여러 모양', key: 'C', bpm: 70, bars: [rhyBar('4 2 2 1 1 1 1 3 1'), rhyBar('2 1 1 1 1 2 4 4')] })] },
    { h: '리듬 탭 퀴즈 사용법', b: `<p>▶을 누르면 예비박 4번 뒤에 <b>화면을 두드려</b> 악보의 리듬을 쳐요. 끝나면 악보(위)와 내 탭(아래)을 겹쳐 보여줘요.</p><p>블루투스 이어폰은 소리가 늦게 들리는데, <b>처음 몇 탭에 맞춰 자동으로 보정</b>하니 들리는 박에 맞춰 치면 돼요.</p><p class="note">🎸 집에서는 탭 대신 베이스 개방 D현으로 같은 리듬을 쳐 보세요.</p>` },
  ]),
  R('r5', 105, 'R5', '보면서 치기 (초견)', ['rdSeq', 'rdPlay'], [
    { h: '한 음씩이 아니라 모양으로', b: `<p>초견이 빠른 사람은 음 이름을 하나씩 읽지 않아요. <b>첫 음 하나만 정확히</b> 읽고, 나머지는 모양으로 읽어요.</p><ul class="songs"><li><b>계단</b>: 줄·칸이 붙어서 올라감 → 스케일</li><li><b>줄→줄 / 칸→칸</b>: 3도씩 → 아르페지오(코드)</li><li><b>같은 자리 반복</b> → 페달음</li></ul>`,
      scores: [sv({ t: '계단 · 3도 쌓기 · 페달', key: 'G', bpm: 80, tab: true, bars: [bar('G2:2 A2:2 B2:2 C3:2 D3:2 E3:2 F♯3:2 G3:2@2.5'), bar('G2:2 B2:2 D3:2 F♯3:2 G3:2@2.5 D3:2 B2:2 G2:2'), bar('G2:2 D3:2 G2:2 E3:2 G2:2 F♯3:2 G2:2 G3:2@2.5')] })] },
    { h: '눈은 한 박 앞에', b: `<p>지금 치는 음이 아니라 <b>다음 음, 다음 마디</b>를 보고 있어야 손이 미리 움직여요. 처음엔 어색하지만, 느린 템포에서 일부러 연습하면 늘어요.</p><p><b>틀려도 멈추지 않기.</b> 앙상블에서는 틀린 음보다 박을 놓치는 게 훨씬 커요. 틀린 곳은 끝나고 따로 연습해요.</p>` },
    { h: '매일 하는 초견 루틴', b: `<ol class="songs"><li>📱 "네 음 한 번에 읽기" 10문제 (출퇴근)</li><li>🎸 "보고 치기" 3문제: 처음 보는 2마디를 <b>멈추지 않고</b> 한 번에</li><li>🎸 새 악보 8마디를 메트로놈 60에서 한 번 치기</li></ol><p>같은 악보를 반복하면 외우게 되니, 초견은 <b>매번 새 악보</b>가 중요해요. "보고 치기" 퀴즈는 매번 새로 만들어져요.</p>` },
  ]),
  R('r6', 106, 'R6', '곡으로: 클래식을 베이스로', [], [
    { h: '파헬벨: 캐논 (베이스 라인)', b: `<p>원곡의 베이스 라인 8음이 곡 내내 반복돼요. 이렇게 같은 베이스가 계속 도는 걸 <b>그라운드 베이스</b>라고 해요.</p>`,
      scores: [SONGS.canon], b2: `<p><b>분석</b>: Ⅰ – Ⅴ – ⅵ – ⅲ – Ⅳ – Ⅰ – Ⅳ – Ⅴ. 팝의 수많은 곡이 이 진행을 빌려 썼어요.</p><p class="note">원곡은 여섯째 음(D)이 한 옥타브 아래지만, 4현 베이스로는 안 내려가서 위의 D로 바꿨어요.</p>` },
    { h: '베토벤: 환희의 송가', b: `<p>멜로디를 베이스로. 오선 위 <b>덧줄 C, D</b>가 계속 나와서 위쪽 덧줄 연습에 좋아요. G현 2~7프렛에서 다 쳐요.</p>`,
      scores: [SONGS.ode], b2: `<p>마지막 마디의 <b>점4분 + 8분</b> 리듬을 정확히. "B~ A A—"</p>` },
    { h: '바흐(페촐트): 미뉴에트 G장조', b: `<p>3/4박자, 원곡보다 두 옥타브 내려 1포지션에 맞췄어요. 오른손 멜로디의 첫 8마디예요.</p>`,
      scores: [SONGS.minuet], b2: `<p><b>모양으로 읽기</b>: 1마디는 G에서 계단 올라가기, 3마디는 C부터 계단, 5~6마디는 계단 내려오기, 7마디는 F♯(이끎음)에서 G로. 이 F♯ → G가 3단계에서 배운 7 → 1이에요.</p><p class="note">이 곡은 예전엔 바흐 작품으로 알려졌지만 지금은 크리스티안 페촐트의 곡으로 봐요.</p>` },
    { h: '바흐: 첼로 모음곡 1번 전주곡 (시작)', b: `<p>처음 보신 그 곡이에요. 마디마다 <b>코드 하나를 16분음표 8개로 펼치고 두 번 반복</b>해요.</p>`,
      scores: [SONGS.prelude], b2: `<p><b>분석</b>: 맨 아래 G가 계속 울리고(페달), 위의 코드만 G → C/G → D7/G → G로 바뀌어요. 3마디의 B는 지나가는 음이에요.</p><p><b>치는 요령</b></p><ul class="songs"><li>E현 3프렛 G를 치고 <b>손을 떼지 말고</b> 위 음들과 같이 울리게</li><li>오른손은 검지·중지 번갈아. 줄을 건널 때 손가락 순서를 미리 정해 두기</li><li>🐢로 66의 60%부터. 4마디가 고르게 되면 템포 올리기</li></ul>` },
    { h: '전곡으로 가려면', b: `<p>이 곡들은 저작권이 끝나서 <b>IMSLP</b>(악보 공유 사이트)에서 원본 악보를 무료로 받을 수 있어요. 첼로 모음곡은 원래 낮은음자리표라 R1~R3만 되면 그대로 읽혀요.</p><p><b>순서 추천</b>: 캐논 베이스 → 미뉴에트 → 전주곡 앞 4마디 → 전주곡 전체(42마디) → 첼로 모음곡 1번 미뉴에트, 3번 부레.</p><p>전주곡 뒷부분에는 높은 음(테너음자리표로 적힌 판본도 있음)과 긴 포지션 이동이 나와요. 거기까지 가면 그때 카드를 더 만들어요.</p><p class="note">💬 막히는 마디가 있으면 악보 사진을 Claude 프로젝트에 보내 "이 마디 화성 분석과 운지"를 물어보세요.</p>` },
  ]),
);
Object.assign(QUIZ, READ_QUIZ);
