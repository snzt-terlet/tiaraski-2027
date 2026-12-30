// Routezoeker over het netwerk van pistes en liften. Werkt in de browser en in Node (om te testen).
(function (g) {
const M = 111195, C = Math.cos(45.5 * Math.PI / 180);
const afst = (a, b) => Math.hypot((a[0] - b[0]) * M, (a[1] - b[1]) * M * C);
// gemiddelde snelheid over de piste in m/s (groen, blauw, rood, zwart), korte stops meegerekend, en loopsnelheid op skischoenen
const TEMPO = { technisch: { ski: [3.3, 4, 3.6, 2.5], loop: 0.9 }, snel: { ski: [6.5, 8.5, 8.5, 7], loop: 1.2 } };
const WACHT = { gondel: 300, kabelbaan: 360, kabelspoor: 600, stoeltjeslift: 240, sleeplift: 150, loopband: 60 };
function maak(N) {
  const uit = N.p.map(() => []), zet = (a, b, s, i, m) => uit[a].push({ b, s, i, m });
  N.pistes.forEach((p, i) => { const n = p[4];
    for (let j = 1; j < n.length; j++) { const a = n[j - 1], b = n[j], d = afst(N.p[a], N.p[b]);
      zet(a, b, 'p', i, d); if (p[3]) zet(b, a, 'p', i, d); } });
  N.liften.forEach((l, i) => { const n = l[4], a = n[0], b = n[n.length - 1];
    zet(a, b, 'l', i, 0); if (l[5]) zet(b, a, 't', i, 0); else if (l[1] === 'gondel' || l[1] === 'kabelbaan') zet(b, a, 'd', i, 0); });
  N.links.forEach(([a, b, d]) => zet(a, b, 'w', -1, d));
  N.uit = uit; return N;
}
const min = t => { const [u, m] = t.split(':'); return +u * 60 + +m; };
// opties: van [lat,lon], naar [lat,lon], kleur 0-3, status {id:[open,'09:00–16:30']}, nu (minuten sinds middernacht), alles (negeer open/dicht)
function zoek(N, o) {
  const { ski: SNEL, loop: LOOP } = TEMPO[o.groep] || TEMPO.technisch;
  const st = id => (o.status || {})[id], open = ids => o.alles || ids.every(i => st(i) && st(i)[0]);
  // Les Arcs-sleutels bevatten een |; staat een piste niet (meer) in de lijst, dan is de status onbekend
  const heeft = { a: false, p: false }; for (const k in o.status || {}) heeft[k.includes('|') ? 'a' : 'p'] = true;
  const kent = ids => ids.length && !ids.every(i => !st(i) && heeft[i.includes('|') ? 'a' : 'p']);
  // p[5]: de kaartnaam hoort bij meer pistes uit de lijst; een deel open is dan genoeg, met waarschuwing
  const Pk = N.pistes.map(p => p[1] <= o.kleur && (o.alles || (kent(p[2]) ? (p[5] ? p[2].some(i => st(i) && st(i)[0]) : open(p[2])) : p[3] || p[1] <= 1)));
  const Pv = N.pistes.map(p => o.alles ? 0 : !kent(p[2]) ? 1 : p[5] && !open(p[2]) ? 2 : 0);   // 1 = status onbekend, 2 = deels dicht
  const Lk = N.liften.map(l => open(l[2]));
  const sluit = N.liften.map(l => { if (o.alles) return 1e9; let t = 1e9; for (const i of l[2]) { const u = st(i) && st(i)[1]; const m = u && u.match(/(\d+:\d+)\D+(\d+:\d+)\s*$/); if (m) t = Math.min(t, min(m[2])); } return t; });
  const opent = N.liften.map(l => { if (o.alles) return 0; let t = 0; for (const i of l[2]) { const u = st(i) && st(i)[1]; const m = u && u.match(/^\s*(\d+:\d+)/); if (m) t = Math.max(t, min(m[1])); } return t; });
  const nn = N.p.length, T = new Float64Array(nn + 1).fill(Infinity), V = new Array(nn + 1), eind = nn, h = [];
  const duw = (k, n) => { let i = h.length; h.push([k, n]); while (i) { const q = (i - 1) >> 1; if (h[q][0] <= h[i][0]) break; [h[q], h[i]] = [h[i], h[q]]; i = q; } };
  const pak = () => { const r = h[0], x = h.pop(); if (h.length) { h[0] = x; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[i][0] <= h[c][0]) break; [h[c], h[i]] = [h[i], h[c]]; i = c; } } return r; };
  // huis: laatste stuk lopen, hoogstens 1,2 km vanaf het dichtstbijzijnde punt van het netwerk
  const bij = p0 => { const naar = new Map(); let hoogH = null, best = 1e9;
    N.p.forEach(p => { const d = afst(p, p0); if (d < best) { best = d; hoogH = p[2]; } });
    const loopMax = Math.max(500, Math.min(1500, best + 700));
    if (best <= 1500) N.p.forEach((p, i) => { const d = afst(p, p0); if (d <= loopMax && Math.abs(p[2] - hoogH) < 150) naar.set(i, d * 1.3 / LOOP + Math.max(0, hoogH - p[2]) * 6); });
    return { naar, hoogH, best }; };
  const { naar, hoogH, best } = o.doelen ? { naar: new Map(), hoogH: 0, best: 0 } : bij(o.naar);
  if (best > 1500) return { fout: 'huisver' };
  // start: de dichtstbijzijnde pistes en liftstations
  const S = N.p.map((p, i) => [afst(p, o.van), i]).filter(q => N.uit[q[1]].length || naar.has(q[1])).sort((a, b) => a[0] - b[0]);
  if (!S.length || S[0][0] > 1500) return { fout: 'startver', afstand: S.length ? S[0][0] : 1e9 };
  const lim = Math.max(60, S[0][0] + 60);
  for (const [d, i] of S) { if (d > lim) break; T[i] = d * 1.4 / LOOP * (d < 40 ? .3 : 1); V[i] = null; duw(T[i], i); }
  // directe wandeling als je al vlakbij bent
  const recht = o.doelen ? 1e9 : afst(o.van, o.naar); const klim = hoogH - N.p[S[0][1]][2]; if (recht < 600 && Math.abs(klim) < 150) { T[eind] = recht * 1.3 / LOOP + Math.max(0, klim) * 6; V[eind] = { van: -1 }; duw(T[eind], eind); }
  const klaar = new Uint8Array(nn + 1), nu = o.nu == null ? 0 : o.nu;
  while (h.length) { const [k, n] = pak(); if (klaar[n]) continue; klaar[n] = 1; if (n === eind) break;
    const w = (b, t, e) => { if (t < T[b]) { T[b] = t; V[b] = { van: n, e }; duw(t, b); } };
    if (naar.has(n)) w(eind, k + naar.get(n), { s: 'h' });
    for (const e of N.uit[n]) { if (klaar[e.b]) continue; let t;
      if (e.s === 'p') { if (!Pk[e.i]) continue; const p = N.pistes[e.i], op = N.p[e.b][2] - N.p[n][2];
        t = p[3] ? e.m / (op > 0 ? 1 : 3) : e.m / SNEL[p[1]]; if (op > 0) t += op * 3; if (Pv[e.i] && !p[3]) t *= 1.5;
        const q = V[n] && V[n].e; if (q && q.s === 'p' && q.i !== e.i && N.pistes[q.i][0] !== p[0]) t += 25; }   // niet voor een paar seconden van piste wisselen
      else if (e.s === 'w') t = e.m / 1.2 + 5;
      else { if (!Lk[e.i]) continue; const m = nu + k / 60, W = WACHT[N.liften[e.i][1]] || 240;
        if (!o.alles && (m > sluit[e.i] || m < opent[e.i] - 10)) continue; t = W + N.liften[e.i][3] + (e.s === 'd' ? 600 : 0); }
      w(e.b, k + t, e); } }
  // veel doelen tegelijk: per doel de reistijd in seconden en of er een lift of piste in zit
  if (o.doelen) { const mem = new Map(), hoe = n => { const pad = []; let q = n; while (V[q] && !mem.has(q)) { pad.push(q); q = V[q].van; }
      let w = mem.get(q) || 0; for (const x of pad.reverse()) { const s = V[x].e.s; w |= s === 'p' ? 1 : s === 'w' ? 0 : 2; mem.set(x, w); } return w; };
    return o.doelen.map(p0 => { const b = bij(p0), dh = b.hoogH - N.p[S[0][1]][2], rd = afst(o.van, p0); let t = Infinity, n = -1;
      if (rd < 600 && Math.abs(dh) < 150) t = rd * 1.3 / LOOP + Math.max(0, dh) * 6;
      for (const [i, w] of b.naar) if (T[i] + w < t) { t = T[i] + w; n = i; }
      return isFinite(t) ? { sec: t, hoe: n < 0 ? 0 : hoe(n) } : null; }); }
  if (!isFinite(T[eind])) return { fout: 'geen' };
  // terugvolgen en samenvatten per piste of lift
  let n = eind; const pad = []; while (V[n]) { pad.push([V[n].van, n, V[n].e, T[n] - (V[n].van < 0 ? 0 : T[V[n].van])]); n = V[n].van; if (n < 0) break; } pad.reverse();
  const stap = []; const begin = n < 0 ? null : n;
  if (begin !== null) { const d = afst(o.van, N.p[begin]); if (d > 40) stap.push({ soort: 'start', m: d, sec: T[begin], lijn: [o.van, N.p[begin]] }); }
  for (const [a, b, e, sec] of pad) { const L = stap[stap.length - 1];
    if (!e || e.s === 'h') { const A = a < 0 ? o.van : N.p[a]; stap.push({ soort: 'huis', m: afst(A, o.naar) * 1.3, sec, lijn: [A, o.naar] }); continue; }
    if (e.s === 'l' || e.s === 'd' || e.s === 't') { const l = N.liften[e.i], lijn = l[4].map(i => N.p[i]); if (e.s !== 'l') lijn.reverse();
      const kom = nu + (T[a]) / 60; stap.push({ soort: 'lift', naam: l[0], type: l[1], neer: e.s === 'd', laag: lijn[lijn.length - 1][2] < lijn[0][2] - 30, sec, lijn, sluit: sluit[e.i], marge: sluit[e.i] - kom, id: l[2] }); continue; }
    const p = e.s === 'p' ? N.pistes[e.i] : null, soort = p && !p[3] ? 'piste' : 'verbinding', naam = p ? p[0] : '', kl = p ? p[1] : 0;
    if (L && L.soort === soort && (soort === 'verbinding' || (L.naam === naam && L.kleur === kl && L.let === (p && !p[3] ? Pv[e.i] : 0)))) { L.m += e.m; L.sec += sec; L.lijn.push(N.p[b]); }
    else stap.push({ soort, naam, kleur: kl, id: p ? p[2] : [], let: p && !p[3] ? Pv[e.i] : 0, m: e.m, sec, lijn: [N.p[a], N.p[b]] }); }
  // korte naamloze stukjes en overstapjes horen bij de stap ervoor of erna
  const net = []; for (const s of stap) { const L = net[net.length - 1];
    if (s.soort === 'verbinding' && s.m < 60 || s.soort === 'piste' && (!s.naam || s.m < 50) && s.m < 150 && L && L.soort !== 'start') { if (L) { if (L.soort !== 'lift') { L.m += s.m; L.lijn.push(...s.lijn); } else (L.na = L.na || []).push(...s.lijn); L.sec += s.sec; continue; } }
    if (L && L.soort === 'piste' && s.soort === 'piste' && L.naam === s.naam && L.kleur === s.kleur && L.let === s.let) { L.m += s.m; L.sec += s.sec; L.lijn.push(...s.lijn); continue; }
    net.push(s); }
  return { sec: T[eind], stappen: net };
}
const api = { maak, zoek, afst }; if (typeof module !== 'undefined') module.exports = api; else g.Route = api;
})(typeof window !== 'undefined' ? window : globalThis);
