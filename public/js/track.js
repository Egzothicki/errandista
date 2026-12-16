// tracking page: timeline + private bits + errandista advance controls
(function () {
  const code = decodeURIComponent(location.pathname.split('/').pop() || '').toUpperCase();
  const token = E.claims.get()[code] || '';
  document.getElementById('code').textContent = code;

  const STEPS = [
    ['open', 'Posted', 'Waiting for an errandista to claim it.'],
    ['claimed', 'Claimed', 'An errandista picked up your list.'],
    ['shopping', 'Shopping', 'Working through the aisles right now.'],
    ['delivering', 'On the way', 'Bags packed — headed to your door.'],
    ['delivered', 'Delivered', 'Handed over. Enjoy!'],
  ];

  const NAMES = { open: 'Posted', claimed: 'Claimed', shopping: 'Shopping', delivering: 'On the way', delivered: 'Delivered' };

  let timer;
  async function load() {
    let res;
    try {
      res = await E.api(`/api/errands/${code}` + (token ? `?token=${token}` : ''));
    } catch (err) {
      const wrap = document.querySelector('.track-wrap');
      if (/no errand/i.test(err.message) || /not found/i.test(err.message)) {
        clearInterval(timer);
        wrap.classList.add('missing');
        document.getElementById('whereTitle').innerHTML = 'No errand <em>with that code.</em>';
        document.getElementById('sub').textContent = `We couldn't find ${code || 'that code'}. Check the link you were sent, or start a new list.`;
        if (!document.querySelector('.track-missing')) {
          document.getElementById('sub').insertAdjacentHTML('afterend',
            '<div class="track-missing"><a class="btn tomato" href="/request">Write a new list</a><a class="btn ghost" href="/board">See open errands</a></div>');
        }
      } else {
        document.getElementById('sub').textContent = err.message;
      }
      return;
    }
    const e = res.errand;
    const idx = STEPS.findIndex(([s]) => s === e.status);

    document.getElementById('whereTitle').innerHTML = `To <em>${E.esc(e.city)}</em>`;
    document.getElementById('sub').textContent =
      e.status === 'open'
        ? `Posted by ${e.requesterName}. Waiting for a local hero in ${e.city}.`
        : e.status === 'delivered'
        ? `Delivered by ${e.shopperName}. That's the whole magic trick.`
        : `${e.shopperName} is on it — status: ${NAMES[e.status]}.`;

    const at = Object.fromEntries(e.timeline.map((t) => [t.status, t.at]));
    document.getElementById('timeline').innerHTML = STEPS.map(([s, label, desc], i) => {
      const cls = i < idx ? 'done' : i === idx ? (s === 'delivered' ? 'done' : 'now') : '';
      const when = at[s] ? new Date(at[s]).toLocaleString() : '';
      return `<li class="${cls}"><h4>${label}</h4>${when ? `<span class="at">${when}</span>` : ''}<p>${desc}</p></li>`;
    }).join('');

    document.getElementById('rItems').innerHTML = e.items
      .map((it) => `<div class="rline"><span>${E.esc(it.name)}${it.note ? ` <em>(${E.esc(it.note)})</em>` : ''}</span><span>× ${E.esc(it.qty)}</span></div>`)
      .join('');
    document.getElementById('rBudget').textContent = E.fmt(e.budget);
    document.getElementById('rFees').textContent = E.fmt(e.fees.service + e.fees.delivery);
    document.getElementById('rTotal').textContent = E.fmt(e.fees.total);

    // private info for the claiming errandista
    const priv = document.getElementById('privateBits');
    if (e.address) {
      priv.innerHTML = `
        <div class="dots"></div>
        <div class="rline"><span>Deliver to</span><span style="text-align:right;max-width:60%">${E.esc(e.address)}</span></div>
        ${e.dropNote ? `<div class="rline muted"><span>Note</span><span style="text-align:right;max-width:60%">${E.esc(e.dropNote)}</span></div>` : ''}
        <div class="rline"><span>Requester</span><span>${E.esc(e.requesterContact)}</span></div>`;
    }

    // advance button for the errandista
    const wrap = document.getElementById('advanceWrap');
    const NEXT = { claimed: 'Start shopping', shopping: 'Head to delivery', delivering: 'Mark delivered' };
    if (token && NEXT[e.status]) {
      wrap.innerHTML = `<button class="btn tomato" id="adv" style="width:100%;margin-top:1.2rem">${NEXT[e.status]} →</button>`;
      document.getElementById('adv').onclick = async () => {
        try {
          await E.api(`/api/errands/${code}/advance`, { method: 'POST', body: JSON.stringify({ token }) });
          load();
        } catch (err) { E.flash(err.message, true); }
      };
    } else wrap.innerHTML = '';
  }

  load();
  timer = setInterval(load, 15000); // poll for live-ish tracking
})();
