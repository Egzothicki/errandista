// the board: browse open errands, claim via modal
(function () {
  const cards = document.getElementById('cards');
  const modal = document.getElementById('claimModal');
  let claiming = null;

  function statusChip(s) {
    return `<span class="status-chip st-${s}">${s}</span>`;
  }

  async function load() {
    const city = document.getElementById('cityFilter').value.trim();
    const q = new URLSearchParams({ status: 'open' });
    if (city) q.set('city', city);
    const { errands } = await E.api('/api/errands?' + q);
    document.getElementById('empty').style.display = errands.length ? 'none' : '';
    cards.innerHTML = errands.map((e) => {
      const preview = e.items.slice(0, 4).map((it) => `<li><b>${E.esc(it.qty)}×</b> ${E.esc(it.name)}</li>`).join('');
      const more = e.items.length > 4 ? `<li>… +${e.items.length - 4} more</li>` : '';
      const earn = (e.fees.delivery + e.fees.service * 0.6).toFixed(2);
      return `
      <article class="card">
        <div class="top"><span class="code">${e.code}</span>${statusChip(e.status)}</div>
        <div class="where">${E.esc(e.city)}, ${E.esc(e.country)}</div>
        <ul>${preview}${more}</ul>
        <div class="pay"><span>Items ~${E.fmt(e.budget)}</span><strong>You earn ~$${earn}</strong></div>
        <button class="btn small tomato" data-claim="${e.code}" type="button">Claim this errand</button>
      </article>`;
    }).join('');
    cards.querySelectorAll('[data-claim]').forEach((b) => (b.onclick = () => openModal(b.dataset.claim)));
  }

  function openModal(code) { claiming = code; modal.classList.add('open'); document.getElementById('cName').focus(); }
  function closeModal() { claiming = null; modal.classList.remove('open'); }
  modal.querySelectorAll('[data-close]').forEach((el) => (el.onclick = closeModal));

  document.getElementById('cGo').onclick = async () => {
    const name = document.getElementById('cName').value.trim();
    const contact = document.getElementById('cContact').value.trim();
    if (!name || !contact) return E.flash('Name and contact are required to claim.', true);
    try {
      const res = await E.api(`/api/errands/${claiming}/claim`, { method: 'POST', body: JSON.stringify({ name, contact }) });
      E.claims.set(claiming, res.claimToken);
      const code = claiming;
      closeModal();
      window.location.href = '/e/' + code;
    } catch (err) {
      E.flash(err.message, true);
      closeModal();
      load();
    }
  };

  document.getElementById('refresh').onclick = load;
  let t; document.getElementById('cityFilter').addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 350); });
  load().catch((e) => E.flash(e.message, true));
})();
