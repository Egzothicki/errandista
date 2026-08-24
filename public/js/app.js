// shared: header scroll state, ticker, reveal-on-scroll, helpers
(function () {
  const head = document.getElementById('head');
  if (head) {
    const onScroll = () => head.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const ticker = document.getElementById('ticker');
  if (ticker) {
    const feed = [
      ['🍅', 'Tomatoes in Rome', '14 min'],
      ['🥭', 'Mangoes in Bangkok', '22 min'],
      ['🥖', 'Baguette in Lyon', '9 min'],
      ['🫘', 'Coffee in Bogotá', '18 min'],
      ['🍜', 'Ramen kit in Osaka', '25 min'],
      ['🧀', 'Manchego in Madrid', '16 min'],
      ['🌶️', 'Bird chilies in Hanoi', '11 min'],
      ['🍫', 'Chocolate in Zürich', '13 min'],
      ['🥑', 'Avocados in Mexico City', '19 min'],
      ['🐟', 'Fresh catch in Lisbon', '27 min'],
      ['🍞', 'Sourdough in Melbourne', '15 min'],
      ['🫒', 'Olives in Athens', '12 min'],
    ];
    const html = feed.map(([e, t, m]) => `<span>${e} ${t} — <b>${m}</b></span>`).join('');
    ticker.innerHTML = html + html; // duplicate for seamless loop
  }

  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => en.isIntersecting && en.target.classList.add('in')),
    { threshold: 0.18 }
  );
  document.querySelectorAll('.reveal, .step').forEach((el) => io.observe(el));
})();

// tiny shared utils
window.E = {
  fmt(n) { return '$' + Number(n).toFixed(2); },
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  async api(path, opts) {
    const r = await fetch(path, opts ? { headers: { 'Content-Type': 'application/json' }, ...opts } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  },
  flash(msg, isErr) {
    const f = document.getElementById('flash');
    if (!f) return;
    f.textContent = msg;
    f.classList.toggle('err', !!isErr);
    f.classList.add('show');
    setTimeout(() => f.classList.remove('show'), 6000);
  },
  claims: {
    get() { try { return JSON.parse(localStorage.getItem('era_claims') || '{}'); } catch { return {}; } },
    set(code, token) { const c = E.claims.get(); c[code] = token; localStorage.setItem('era_claims', JSON.stringify(c)); },
  },
  mine: {
    get() { try { return JSON.parse(localStorage.getItem('era_mine') || '[]'); } catch { return []; } },
    add(code) { const m = E.mine.get(); if (!m.includes(code)) m.push(code); localStorage.setItem('era_mine', JSON.stringify(m)); },
  },
};
