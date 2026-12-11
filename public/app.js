const PAGES = ['home', 'about', 'blog', 'contact'];
const TITLES = {
  home: 'Embracing the Promise of Marriage',
  about: 'About the Author',
  blog: 'Blog',
  contact: 'Contact',
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = (cents) => `R${(cents / 100).toLocaleString('en-ZA')}`;

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  let data = {};
  try {
    data = await response.json();
  } catch {
    /* empty body */
  }
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

/* ---------- routing ---------- */
const nav = $('#nav');
const mnav = $('#mnav');

function closeMenu() {
  nav?.classList.remove('open');
  mnav?.setAttribute('aria-expanded', 'false');
}

function show(page) {
  PAGES.forEach((name) => {
    document.getElementById('p-' + name).hidden = name !== page;
  });
  $$('nav a[data-p]').forEach((link) => link.classList.toggle('on', link.dataset.p === page));
  document.title = TITLES[page];
}

function route() {
  const hash = location.hash.slice(1);
  closeMenu();

  if (hash === 'order') {
    show('home');
    requestAnimationFrame(() => $('#order')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return;
  }

  const page = PAGES.includes(hash) ? hash : 'home';
  show(page);
  window.scrollTo(0, 0);
}

addEventListener('hashchange', route);
route();

mnav?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  mnav.setAttribute('aria-expanded', String(open));
});

nav?.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});

/* ---------- book contents & reflections ---------- */
(async () => {
  try {
    const [chapters, posts] = await Promise.all([api('/api/chapters'), api('/api/posts')]);
    $('#toc').innerHTML = chapters
      .map(
        (chapter) =>
          `<a href="#contact"><i>${String(chapter.position).padStart(2, '0')}</i><span>${esc(chapter.title)}</span><b>p. ${chapter.page}</b></a>`,
      )
      .join('');
    $('#posts').innerHTML = posts
      .map(
        (post) => `<article class="post"><div class="th" style="--c1:${esc(post.colorFrom)};--c2:${esc(post.colorTo)}">${post.chapter}</div><div><small>From Chapter ${post.chapter}</small><h3>${esc(post.title)}</h3><p>${esc(post.excerpt)}</p></div></article>`,
      )
      .join('');
  } catch {
    $('#toc').innerHTML = '<p class="load-err">The contents could not load. Please refresh the page.</p>';
    $('#posts').innerHTML = '<p class="load-err">The reflections could not load. Please refresh the page.</p>';
  }
})();

/* ---------- order & cart ---------- */
const formatsBox = $('#formats');
let selected = formatsBox?.querySelector('.fmt')?.dataset.code || null;
let quantity = 1;
let touched = false;

function priceOf(code) {
  return Number($(`.fmt[data-code="${code}"]`)?.dataset.price || 0);
}

function nameOf(code) {
  return $(`.fmt[data-code="${code}"] span`)?.textContent.trim() || '';
}

function updateTotals() {
  const total = priceOf(selected) * quantity;
  const totalEl = $('#ototal');
  if (totalEl) totalEl.textContent = money(total);
  const qtyEl = $('#qval');
  if (qtyEl) qtyEl.textContent = quantity;

  const badge = $('#cartCount');
  if (badge) {
    badge.textContent = quantity;
    badge.hidden = !touched;
  }

  const buyPrice = $('#buyPrice');
  if (buyPrice) buyPrice.textContent = `${money(priceOf(selected))} · ${nameOf(selected)}`;

  const place = $('#place');
  if (place && !place.disabled) place.textContent = `Place order · ${money(total)}`;
}

function renderFormats(formats) {
  formatsBox.innerHTML = formats
    .map(
      (format, index) =>
        `<button type="button" class="fmt" data-code="${esc(format.code)}" data-price="${format.priceCents}" aria-pressed="${index === 0}"><span>${esc(format.name)}</span><b>${money(format.priceCents)}</b><small>${esc(format.note)}</small></button>`,
    )
    .join('');
  selected = formats[0]?.code || selected;
  updateTotals();
}

formatsBox?.addEventListener('click', (event) => {
  const button = event.target.closest('.fmt');
  if (!button) return;
  selected = button.dataset.code;
  $$('.fmt').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  touched = true;
  updateTotals();
});

$('#qminus')?.addEventListener('click', () => {
  quantity = Math.max(1, quantity - 1);
  touched = true;
  updateTotals();
});

$('#qplus')?.addEventListener('click', () => {
  quantity = Math.min(20, quantity + 1);
  touched = true;
  updateTotals();
});

updateTotals();

(async () => {
  try {
    const formats = await api('/api/formats');
    if (formats.length) renderFormats(formats);
  } catch {
    /* the static format buttons stay in place */
  }
})();

$('#orderForm')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const status = $('#orderOk');
  const place = $('#place');
  const data = new FormData(form);

  status.textContent = '';
  status.classList.remove('err');
  place.disabled = true;
  place.textContent = 'Placing order…';

  try {
    const order = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        name: data.get('name'),
        email: data.get('email'),
        note: data.get('note'),
        format: selected,
        quantity,
      }),
    });
    status.textContent = `Order ${order.orderNumber} confirmed — ${money(order.totalCents)} for ${order.formatName}. We will email you within two working days.`;
    form.reset();
    quantity = 1;
    touched = false;
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('err');
  } finally {
    place.disabled = false;
    updateTotals();
  }
});

/* ---------- contact & newsletter ---------- */
$('#f')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const status = $('#ok');
  const button = form.querySelector('button');
  const data = new FormData(form);

  status.textContent = '';
  status.classList.remove('err');
  button.disabled = true;

  try {
    await api('/api/contact', {
      method: 'POST',
      body: JSON.stringify({
        name: data.get('n'),
        email: data.get('e'),
        subject: data.get('s'),
        message: data.get('m'),
      }),
    });
    status.textContent = 'Thank you — your message has been sent. We reply within two working days.';
    form.reset();
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('err');
  } finally {
    button.disabled = false;
  }
});

$('#nl')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await api('/api/newsletter', { method: 'POST', body: JSON.stringify({ email: form.querySelector('input').value }) });
    form.innerHTML = '<span class="ok">Thank you. You are on the list.</span>';
  } catch (error) {
    button.disabled = false;
    let status = form.querySelector('.ok');
    if (!status) {
      status = document.createElement('span');
      status.className = 'ok';
      form.appendChild(status);
    }
    status.textContent = error.message;
    status.classList.add('err');
  }
});

/* ---------- author contact badge ---------- */
(function drawQrBadge() {
  const qr = document.getElementById('qr');
  if (!qr) return;
  let seed = 7;
  let rects = '';
  const inFinder = (x, y) => [[0, 0], [14, 0], [0, 14]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      let on;
      if (inFinder(x, y)) {
        const ix = x < 7 ? x : x - 14;
        const iy = y < 7 ? y : y - 14;
        on = ix === 0 || ix === 6 || iy === 0 || iy === 6 || (ix > 1 && ix < 5 && iy > 1 && iy < 5);
      } else {
        seed = (seed * 73 + x * 31 + y * 17) % 101;
        on = seed % 2 === 0;
      }
      if (on) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
  }
  qr.innerHTML = rects;
})();

/* ---------- mobile quick-buy bar ---------- */
const orderSection = $('#order');
const buybar = $('#buybar');
if (orderSection && buybar && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    buybar.hidden = entry.isIntersecting;
  }, { threshold: 0.2 }).observe(orderSection);
}
