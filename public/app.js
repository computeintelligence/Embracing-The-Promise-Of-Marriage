const PAGES = ['home', 'about', 'blog', 'order', 'contact'];
const BOOK_TITLE = 'Embracing the Promise of Marriage';
const TITLES = {
  home: BOOK_TITLE,
  about: 'About the Author',
  blog: 'Blog',
  order: 'Order the Book',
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

/* ---------- premium motion: reveals, parallax, counters ---------- */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const REVEAL = [
  ['h1'], ['h2'], ['.eyebrow'], ['.sub'],
  ['.hero .eb'], ['.hero p'], ['.hero .row'], ['.hero .stats'], ['.hero .stage'],
  ['.aud .w > div'],
  ['.learn .card'], ['.learn .frame'],
  ['.quote blockquote'], ['.quote cite'],
  ['.toc a'],
  ['.order-art'], ['.order-card'],
  ['.about .frame'], ['.about > div > p'], ['.nums'], ['.ct'],
  ['.post'],
  ['.cgrid form'], ['.cgrid .info > *'],
  ['footer .w > div'],
  ['.ph h1'], ['.ph p'],
];
const motionSeen = new WeakSet();
let motionObserver = null;

function motionTypeFor(el) {
  if (el.classList.contains('order-art') || el.matches('.cgrid form')) return 'left';
  if (el.classList.contains('order-card') || el.matches('.cgrid .info > *')) return 'right';
  if (el.classList.contains('stage') || el.classList.contains('frame') || el.matches('.quote blockquote')) return 'scale';
  if (el.classList.contains('eyebrow') || el.classList.contains('eb') || el.tagName === 'CITE') return 'fade';
  return 'up';
}

function initMotion(root = document) {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  if (!motionObserver) {
    motionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          motionObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
    );
  }
  REVEAL.forEach(([selector]) => {
    [...root.querySelectorAll(selector)].forEach((el, index) => {
      if (!motionSeen.has(el)) {
        motionSeen.add(el);
        el.setAttribute('data-motion', motionTypeFor(el));
        el.style.setProperty('--d', `${Math.min(index, 8) * 70}ms`);
      }
      if (!el.classList.contains('in')) motionObserver.observe(el);
    });
  });
}

function initCounters() {
  if (reduceMotion) return;
  document.querySelectorAll('.stats b, .nums b').forEach((el) => {
    if (el.dataset.counted) return;
    const raw = el.textContent.trim();
    const value = parseInt(raw, 10);
    if (!Number.isFinite(value) || value > 300) return;
    el.dataset.counted = '1';
    const pad = raw.length;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 1100);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(value * eased)).padStart(pad, '0');
      if (progress < 1) requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
  });
}

function initBookParallax() {
  const book = document.querySelector('.stage .book');
  const stage = book?.closest('.stage');
  if (!book || !stage || reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;
  stage.addEventListener('pointermove', (event) => {
    const rect = stage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    book.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
    book.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
  });
  stage.addEventListener('pointerleave', () => {
    book.style.setProperty('--ry', '0deg');
    book.style.setProperty('--rx', '0deg');
  });
}

/* ---------- slideshows ---------- */
function initSliders() {
  $$('[data-slider]').forEach((slider) => {
    const slides = $$('[data-slide]', slider);
    const groups = $$('[data-dots]', slider);
    if (slides.length < 2 || slider.dataset.ready) return;
    slider.dataset.ready = '1';
    const delay = Number(slider.dataset.delay) || 7000;
    let index = 0;
    let timer = 0;
    const buttons = slides.map((_, i) =>
      groups.map((dots) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `Show slide ${i + 1}`);
        button.addEventListener('click', () => {
          go(i);
          start();
        });
        dots.append(button);
        return button;
      }),
    );
    function go(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('on', i === index));
      buttons.forEach((group, i) =>
        group.forEach((button) => {
          button.classList.toggle('on', i === index);
          if (i === index) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        }),
      );
    }
    function stop() {
      clearInterval(timer);
      timer = 0;
    }
    function start() {
      stop();
      if (reduceMotion) return;
      timer = setInterval(() => go(index + 1), delay);
    }
    go(0);
    start();
    slider.addEventListener('pointerenter', stop);
    slider.addEventListener('pointerleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', (event) => {
      if (!slider.contains(event.relatedTarget)) start();
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  });
}

/* ---------- routing ---------- */
const nav = $('#nav');
const mnav = $('#mnav');

function closeMenu() {
  nav?.classList.remove('open');
  mnav?.setAttribute('aria-expanded', 'false');
  mnav?.setAttribute('aria-label', 'Open menu');
  document.body.classList.remove('menu-open');
}

let currentPage = null;

function show(page) {
  PAGES.forEach((name) => {
    document.getElementById('p-' + name).hidden = name !== page;
  });
  $$('nav a[data-p]').forEach((link) => link.classList.toggle('on', link.dataset.p === page));
  document.title = page === 'home' ? BOOK_TITLE : `${TITLES[page]} — ${BOOK_TITLE}`;

  const main = document.getElementById('p-' + page);
  if (currentPage !== page) {
    main.querySelectorAll('[data-motion]').forEach((el) => el.classList.remove('in'));
    main.classList.remove('page-in');
    void main.offsetWidth;
    main.classList.add('page-in');
    currentPage = page;
  }
  initMotion();
}

function route() {
  const hash = location.hash.slice(1);
  closeMenu();

  const page = PAGES.includes(hash) ? hash : 'home';
  show(page);
  window.scrollTo(0, 0);
}

addEventListener('hashchange', route);
route();
initSliders();

mnav?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  mnav.setAttribute('aria-expanded', String(open));
  mnav.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.classList.toggle('menu-open', open);
});

nav?.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});

/* ---------- book contents & reflections ---------- */
(async () => {
  const [chapters, posts] = await Promise.allSettled([api('/api/chapters'), api('/api/posts')]);

  // contents come from the database, reflections from the blog content files —
  // one failing must not take the other down with it
  $('#toc').innerHTML =
    chapters.status === 'fulfilled'
      ? chapters.value
          .map(
            (chapter) =>
              `<a href="#contact"><i>${String(chapter.position).padStart(2, '0')}</i><span>${esc(chapter.title)}</span><b>p. ${chapter.page}</b></a>`,
          )
          .join('')
      : '<p class="load-err">The contents could not load. Please refresh the page.</p>';

  $('#posts').innerHTML =
    posts.status === 'fulfilled'
      ? posts.value
          .map(
            (post) => `<a class="post" href="/blog/${esc(post.slug)}"><div class="th" style="--c1:${esc(post.colorFrom)};--c2:${esc(post.colorTo)}">${post.chapter}</div><div><small>From Chapter ${post.chapter} · ${post.readMinutes} min read</small><h3>${esc(post.title)}</h3><p>${esc(post.excerpt)}</p><span class="more">Read the article →</span></div></a>`,
          )
          .join('')
      : '<p class="load-err">The reflections could not load. Please refresh the page.</p>';

  initMotion();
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

initCounters();
initBookParallax();

/* replay reveals when the browser restores this page from its back/forward cache */
addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  $$('[data-motion]').forEach((el) => el.classList.remove('in'));
  initMotion();
});
