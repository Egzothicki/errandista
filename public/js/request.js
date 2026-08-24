// the list builder + live receipt + submit
(function () {
  const itemsEl = document.getElementById('items');
  const SERVICE_RATE = 0.12, SERVICE_MIN = 2, DELIVERY = 4.99;

  function row(name = '', qty = '') {
    const div = document.createElement('div');
    div.className = 'item-row';
    div.innerHTML = `
      <input class="i-name" placeholder="e.g. Ripe mangoes" value="${E.esc(name)}" maxlength="80">
      <input class="i-qty" placeholder="qty" value="${E.esc(qty)}" maxlength="20">
      <button class="rm" type="button" title="remove">×</button>`;
    div.querySelector('.rm').onclick = () => { div.remove(); renderReceipt(); };
    div.querySelector('.i-name').addEventListener('input', renderReceipt);
    div.querySelector('.i-qty').addEventListener('input', renderReceipt);
    itemsEl.appendChild(div);
  }

  function items() {
    return [...itemsEl.querySelectorAll('.item-row')]
      .map((r) => ({ name: r.querySelector('.i-name').value.trim(), qty: r.querySelector('.i-qty').value.trim() || '1' }))
      .filter((it) => it.name);
  }

  function renderReceipt() {
    const list = items();
    const budget = Math.max(0, Number(document.getElementById('budget').value) || 0);
    const service = budget ? Math.max(SERVICE_MIN, +(budget * SERVICE_RATE).toFixed(2)) : SERVICE_MIN;
    document.getElementById('rItems').innerHTML = list.length
      ? list.map((it) => `<div class="rline"><span>${E.esc(it.name)}</span><span>× ${E.esc(it.qty)}</span></div>`).join('')
      : '<div class="rline muted"><span>Your list is empty…</span><span></span></div>';
    document.getElementById('rBudget').textContent = E.fmt(budget);
    document.getElementById('rService').textContent = E.fmt(service);
    document.getElementById('rDelivery').textContent = E.fmt(DELIVERY);
    document.getElementById('rTotal').textContent = E.fmt(budget + service + DELIVERY);
  }

  document.getElementById('add').onclick = () => { row(); itemsEl.lastElementChild.querySelector('.i-name').focus(); };
  row('', ''); row('', ''); row('', '');
  renderReceipt();
  document.getElementById('budget').addEventListener('input', renderReceipt);

  document.getElementById('submit').onclick = async () => {
    const btn = document.getElementById('submit');
    btn.disabled = true; btn.textContent = 'Posting…';
    try {
      const body = {
        items: items(),
        city: document.getElementById('city').value,
        country: document.getElementById('country').value,
        address: document.getElementById('address').value,
        dropNote: document.getElementById('dropNote').value,
        requesterName: document.getElementById('reqName').value,
        contact: document.getElementById('contact').value,
        budget: Number(document.getElementById('budget').value),
      };
      const res = await E.api('/api/errands', { method: 'POST', body: JSON.stringify(body) });
      E.mine.add(res.code);
      document.getElementById('form-view').style.display = 'none';
      const done = document.getElementById('done-view');
      done.style.display = '';
      document.getElementById('dCode').textContent = res.code;
      document.getElementById('dTotal').textContent = E.fmt(res.fees.total);
      document.getElementById('dLink').href = '/e/' + res.code;
      window.scrollTo({ top: 0 });
    } catch (err) {
      E.flash(err.message, true);
      btn.disabled = false; btn.textContent = 'Post my errand';
    }
  };
})();
