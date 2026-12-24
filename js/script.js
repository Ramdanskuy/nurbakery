// PENGATURAN
// Nomor WhatsApp penerima pesanan dan pesan dari formulir kontak, format internasional tanpa + (0822... menjadi 62822...)
const WHATSAPP_NUMBER = '6282291587485';
// Jam buka toko (WIB)
const OPEN_HOUR = 6;
const CLOSE_HOUR = 21;
const CART_KEY = 'binur-cart';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const rupiah = (number) => 'Rp ' + number.toLocaleString('id-ID');
const whatsappLink = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

// Animasi dimatikan jika pengunjung memilih "kurangi gerakan" di perangkatnya
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// NAVIGASI
const siteNav = $('#site-nav');
const menuBtn = $('#menu-btn');

function toggleNav(open) {
  siteNav.classList.toggle('active', open);
  menuBtn.setAttribute('aria-expanded', open);
  menuBtn.setAttribute('aria-label', open ? 'Tutup navigasi' : 'Buka navigasi');
  menuBtn.innerHTML = icon(open ? 'x' : 'menu');
}

menuBtn.onclick = () => toggleNav(!siteNav.classList.contains('active'));

document.addEventListener('click', (e) => {
  // composedPath: ikon di dalam tombol sudah diganti saat klik sampai di sini
  const insideMenuBtn = e.composedPath().includes(menuBtn);
  if (!insideMenuBtn && (!siteNav.contains(e.target) || e.target.closest('a'))) toggleNav(false);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && siteNav.classList.contains('active')) {
    toggleNav(false);
    menuBtn.focus();
  }
});

// Tandai menu navigasi sesuai bagian yang sedang dilihat
const navLinks = [...siteNav.querySelectorAll('a')];

function markCurrentSection() {
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  const current = atBottom
    ? navLinks[navLinks.length - 1]
    : navLinks.filter((link) => $(link.hash).getBoundingClientRect().top <= window.innerHeight * 0.4).pop();
  navLinks.forEach((link) => {
    if (link === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}

window.addEventListener('scroll', markCurrentSection, { passive: true });
window.addEventListener('resize', markCurrentSection);
markCurrentSection();

// STATUS BUKA / TUTUP
function showOpenStatus() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(new Date()));
  const isOpen = hour >= OPEN_HOUR && hour < CLOSE_HOUR;
  $$('.open-status').forEach((status) => {
    status.textContent = isOpen ? 'Sedang buka' : 'Sedang tutup';
    status.classList.toggle('closed', !isOpen);
    status.hidden = false;
  });
}

showOpenStatus();
setInterval(showOpenStatus, 60000);

$$('.wa-chat').forEach((link) => {
  link.href = whatsappLink('Halo BiNur Bakery, saya mau bertanya.');
  link.target = '_blank';
  link.rel = 'noopener';
});

$('#year').textContent = new Date().getFullYear();

// KERANJANG BELANJA
const stepper = (name, qty) => `
  <div class="stepper">
    <button type="button" data-amount="-1" aria-label="Kurangi ${name}">${icon('minus')}</button>
    <span>${qty}</span>
    <button type="button" data-amount="1" aria-label="Tambah ${name}">${icon('plus')}</button>
  </div>`;

// Produk dibaca dari kartu di index.html. data-price kosong = harga perlu ditanyakan
const products = {};
$$('.card').forEach((card) => {
  const { id, name, price } = card.dataset;
  products[id] = { name, price: Number(price) || null, image: card.querySelector('img').src, card };
});

const cartDialog = $('.cart');
const cartItems = $('.cart-items');
const cartCount = $('.cart-count');
const orderNote = $('#order-note');

// Isi keranjang: { idProduk: jumlah }
const cart = loadCart();

function loadCart() {
  const result = {};
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY)) || {};
    Object.keys(products).forEach((id) => {
      if (Number.isInteger(saved[id]) && saved[id] > 0) result[id] = saved[id];
    });
  } catch (err) {
    // Penyimpanan browser tidak tersedia: mulai dari keranjang kosong
  }
  return result;
}

function changeQty(id, amount) {
  cart[id] = (cart[id] || 0) + amount;
  if (cart[id] <= 0) delete cart[id];
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (err) {
    // Keranjang tetap jalan, hanya tidak tersimpan
  }
  renderCart();

  cartCount.classList.remove('bump');
  void cartCount.offsetWidth; // ulangi animasi dari awal
  cartCount.classList.add('bump');
  $('#cart-live').textContent = cart[id]
    ? `${products[id].name}: ${cart[id]} di keranjang`
    : `${products[id].name} dihapus dari keranjang`;
}

function renderCart() {
  const ids = Object.keys(cart);

  // Tombol di kartu produk: "Tambah", atau pengatur jumlah jika sudah di keranjang
  Object.entries(products).forEach(([id, { name, card }]) => {
    card.querySelector('.card-action').innerHTML = cart[id]
      ? stepper(name, cart[id])
      : `<button type="button" class="add-to-cart" data-amount="1" aria-label="Tambah ${name} ke keranjang">${icon('plus')}Tambah</button>`;
  });

  cartItems.innerHTML = ids.map((id) => {
    const { name, price, image } = products[id];
    return `
      <li class="cart-item" data-id="${id}">
        <img src="${image}" alt="">
        <div>
          <h3>${name}</h3>
          <p class="price">${price ? rupiah(price * cart[id]) : 'Tanya harga'}</p>
          ${stepper(name, cart[id])}
        </div>
        <button type="button" class="icon-btn remove-item" data-amount="${-cart[id]}" aria-label="Hapus ${name}">${icon('trash')}</button>
      </li>`;
  }).join('');

  const count = ids.reduce((sum, id) => sum + cart[id], 0);
  const total = ids.reduce((sum, id) => sum + (products[id].price || 0) * cart[id], 0);
  const hasUnpriced = ids.some((id) => !products[id].price);
  const totalText = total ? rupiah(total) : 'Tanya harga';

  cartCount.textContent = count;
  cartCount.hidden = count === 0;
  $('.cart-bar').hidden = count === 0;
  $('.cart-bar-count').textContent = `Lihat keranjang (${count})`;
  $('.cart-bar-total').textContent = totalText;
  $('.cart-empty').hidden = count > 0;
  $('.cart-scroll').hidden = count === 0;
  $('.cart-footer').hidden = count === 0;
  $('.cart-note').hidden = !(hasUnpriced && total);
  $('.cart-total strong').textContent = totalText;
  updateCheckoutLink(ids, total, hasUnpriced);
}

function updateCheckoutLink(ids, total, hasUnpriced) {
  const lines = ids.map((id) => {
    const { name, price } = products[id];
    return `- ${name} x${cart[id]}: ${price ? rupiah(price * cart[id]) : 'mohon info harga'}`;
  });
  const message = ['Halo BiNur Bakery, saya mau pesan:', ...lines];
  if (total) message.push(`Total${hasUnpriced ? ' sementara' : ''}: ${rupiah(total)}`);
  if (orderNote.value.trim()) message.push('', `Catatan: ${orderNote.value.trim()}`);
  $('.checkout-btn').href = whatsappLink(message.join('\n'));
}

// Satu penangan klik untuk semua tombol jumlah, di kartu produk maupun di keranjang
document.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-amount]');
  if (!button) return;
  const { id } = button.closest('[data-id]').dataset;
  const area = button.closest('.cart') ? cartItems : $('.product-grid');
  const amount = Number(button.dataset.amount);
  changeQty(id, amount);
  if (amount > 0 && !button.closest('.cart')) flyToCart(id);

  // Tombol lama sudah diganti, jadi kembalikan fokus ke tombol penggantinya
  const item = area.querySelector(`[data-id="${id}"]`);
  const next = item
    ? item.querySelector(`[data-amount="${amount}"]`) || item.querySelector('[data-amount]')
    : $('.cart-head .close-cart');
  next.focus({ preventScroll: true });
});

// Foto produk terbang ke ikon keranjang
function flyToCart(id) {
  if (reducedMotion.matches) return;
  const photo = products[id].card.querySelector('img');
  const from = photo.getBoundingClientRect();
  const to = $('header .open-cart').getBoundingClientRect();
  const size = 110;
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const moveX = to.left + to.width / 2 - size / 2 - startX;
  const moveY = to.top + to.height / 2 - size / 2 - startY;

  const copy = document.createElement('img');
  copy.className = 'flying-photo';
  copy.src = photo.src;
  copy.alt = '';
  copy.style.cssText = `left:${startX}px;top:${startY}px;width:${size}px;height:${size}px`;
  document.body.append(copy);
  copy.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${moveX * 0.5}px, ${moveY * 0.5 - 60}px) scale(.7)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${moveX}px, ${moveY}px) scale(.15)`, opacity: 0.4 },
  ], { duration: 650, easing: 'ease-in-out' }).onfinish = () => copy.remove();
}

orderNote.addEventListener('input', renderCart);

$$('.open-cart').forEach((button) => {
  button.onclick = () => cartDialog.showModal();
});

$$('.close-cart').forEach((button) => {
  button.addEventListener('click', () => cartDialog.close());
});

// Klik di luar panel menutup keranjang
cartDialog.addEventListener('click', (e) => {
  if (e.target === cartDialog) cartDialog.close();
});

renderCart();

// PENCARIAN PRODUK
// Kata yang dicocokkan ada di data-keywords tiap kartu produk di index.html
const searchBox = $('#search-box');
const searchStatus = $('.search-status');

function searchProducts() {
  const query = searchBox.value.trim();
  const words = query.toLowerCase().split(/\s+/);
  let found = 0;

  $$('.card').forEach((card) => {
    const match = words.every((word) => card.dataset.keywords.includes(word));
    card.hidden = !match;
    if (match) found += 1;
  });

  $('.product-grid').classList.toggle('searching', query !== '');
  searchStatus.hidden = query === '';
  searchStatus.querySelector('span').textContent = found
    ? `${found} produk cocok dengan "${query}".`
    : `Tidak ada produk yang cocok dengan "${query}".`;
  $('#search-ask').hidden = found > 0;
  $('#search-ask').href = whatsappLink(`Halo BiNur Bakery, apakah ada ${query}?`);
}

searchBox.addEventListener('input', searchProducts);

// Enter menutup keyboard di HP supaya hasilnya terlihat
searchBox.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') searchBox.blur();
});

$('#search-btn').onclick = () => {
  $('#products').scrollIntoView();
  searchBox.focus({ preventScroll: true });
};

$('#search-reset').onclick = () => {
  searchBox.value = '';
  searchProducts();
  searchBox.focus({ preventScroll: true });
};

// FORMULIR KONTAK
// Tidak ada server, jadi pesan dibuka di WhatsApp dan dikirim oleh pengunjung
$('.contact-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const field = (name) => data.get(name).trim();

  const lines = [`Halo BiNur Bakery, saya ${field('name')}.`, '', field('message')];
  if (field('phone') || field('email')) lines.push('');
  if (field('phone')) lines.push(`Telepon: ${field('phone')}`);
  if (field('email')) lines.push(`Email: ${field('email')}`);

  const link = whatsappLink(lines.join('\n'));
  window.open(link, '_blank', 'noopener');
  $('.form-status').hidden = false;
  $('.form-status a').href = link;
});

// ANIMASI
// Parutan kelapa di beranda. Ubah FLAKES untuk menambah atau mengurangi jumlahnya
const FLAKES = 16;

if (!reducedMotion.matches) {
  $('.flakes').innerHTML = Array.from({ length: FLAKES }, (_, i) => {
    const left = ((i + Math.random()) / FLAKES) * 100;
    const height = 12 + Math.random() * 14;
    const duration = 8 + Math.random() * 7;
    // Jeda negatif: parutan sudah tersebar sejak halaman dibuka
    const delay = -Math.random() * duration;
    return `<i style="left:${left}%;height:${height}px;animation-duration:${duration}s;animation-delay:${delay}s"></i>`;
  }).join('');
}

// Bagian halaman muncul saat digulir
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('shown');
      observer.unobserve(target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  const groups = [
    '.products-head > *',
    '.card',
    '.steps h2, .steps li',
    '.about-text > *',
    '.contact-info h2, .contact-info li',
    '.contact-form',
    '.footer-main > *',
  ];
  groups.forEach((group) => {
    $$(group).forEach((element, i) => {
      element.classList.add('reveal');
      element.style.setProperty('--delay', `${i * 0.09}s`);
      observer.observe(element);
    });
  });
}
