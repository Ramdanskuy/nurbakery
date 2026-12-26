// PENGATURAN
// Nomor WhatsApp penerima pesanan dan pesan dari formulir kontak, format internasional tanpa + (0822... menjadi 62822...)
const WHATSAPP_NUMBER = '6282291587485';
// Jam buka toko (WIB)
const OPEN_HOUR = 6;
const CLOSE_HOUR = 21;
// Jumlah terbanyak untuk satu jenis kue
const MAX_QTY = 9999;
// Minimal total untuk pesanan acara. Jika diubah, ganti juga teksnya di index.html
const MIN_EVENT_ORDER = 50000;
// Pesanan acara harus masuk paling lambat sekian hari sebelumnya. Teksnya juga ada di index.html
const EVENT_NOTICE_DAYS = 1;
// Pilihan "Cara terima" seperti yang tertulis di pesan WhatsApp
const METHODS = {
  antar: 'Diantar (Desa Seresam)',
  'ambil-seresam': 'Ambil sendiri di Desa Seresam',
  'ambil-warung': 'Ambil di Warung Buk Ndut (DK 1)',
};
const CART_KEY = 'binur-cart';
const ORDER_KEY = 'binur-order';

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

// Header mulai melayang setelah halaman digulir sedikit
const siteHeader = $('.site-header');
const floatHeader = () => siteHeader.classList.toggle('scrolled', window.scrollY > 40);
const showHeader = () => siteHeader.classList.remove('tucked');

// Navbar menghilang ke atas saat digulir ke bawah, dan muncul lagi saat digulir ke atas
let lastScroll = window.scrollY;

function tuckHeader() {
  // Dibatasi supaya pantulan gulir di ujung halaman (iPhone) tidak dianggap berganti arah
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const scroll = Math.min(Math.max(window.scrollY, 0), maxScroll);
  // Geseran kecil diabaikan supaya navbar tidak berkedip
  if (Math.abs(scroll - lastScroll) < 6 && scroll > 40) return;
  // Tetap terlihat saat menu terbuka atau saat dipakai dengan keyboard
  const inUse = siteNav.classList.contains('active') || siteHeader.querySelector(':focus-visible');
  siteHeader.classList.toggle('tucked', scroll > lastScroll && scroll > 120 && !inUse);
  lastScroll = scroll;
}

window.addEventListener('scroll', () => {
  floatHeader();
  tuckHeader();
}, { passive: true });
siteHeader.addEventListener('focusin', showHeader);
floatHeader();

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
  link.href = whatsappLink('Halo Kue BiNur, saya mau bertanya.');
  link.target = '_blank';
  link.rel = 'noopener';
});

$('.wa-event').href = whatsappLink('Halo Kue BiNur, saya mau pesan kue untuk acara.\nTanggal acara: \nJumlah tamu: \nKue yang dimau: ');
$('.wa-event').target = '_blank';
$('.wa-event').rel = 'noopener';

$('#year').textContent = new Date().getFullYear();

// KERANJANG BELANJA
const stepper = (name, qty) => `
  <div class="stepper">
    <button type="button" data-amount="-1" aria-label="Kurangi ${name}">${icon('minus')}</button>
    <input type="number" class="qty" min="1" max="${MAX_QTY}" inputmode="numeric" value="${qty}" aria-label="Jumlah ${name}">
    <button type="button" data-amount="1" aria-label="Tambah ${name}">${icon('plus')}</button>
  </div>`;

// Produk dibaca dari kartu di index.html. data-price kosong = harga perlu ditanyakan
const products = {};
$$('.card').forEach((card) => {
  const { id, name, price } = card.dataset;
  products[id] = { name, price: Number(price) || null, image: card.querySelector('img')?.src, card };
});

const cartDialog = $('.cart');
const cartItems = $('.cart-items');
const cartCount = $('.cart-count');

// Isi keranjang: { idProduk: jumlah }
const cart = loadCart();

function loadCart() {
  const result = {};
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY)) || {};
    Object.keys(products).forEach((id) => {
      if (Number.isInteger(saved[id]) && saved[id] > 0) result[id] = Math.min(saved[id], MAX_QTY);
    });
  } catch (err) {
    // Penyimpanan browser tidak tersedia: mulai dari keranjang kosong
  }
  return result;
}

function changeQty(id, amount) {
  cart[id] = Math.min((cart[id] || 0) + amount, MAX_QTY);
  if (cart[id] <= 0) delete cart[id];
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (err) {
    // Keranjang tetap jalan, hanya tidak tersimpan
  }
  renderCart();
  showFieldError('event');
  showHeader(); // supaya jumlah di ikon keranjang terlihat berubah

  cartCount.classList.remove('bump');
  void cartCount.offsetWidth; // ulangi animasi dari awal
  cartCount.classList.add('bump');
  $('#cart-live').textContent = cart[id]
    ? `${products[id].name}: ${cart[id]} di keranjang`
    : `${products[id].name} dihapus dari keranjang`;
}

function renderCart() {
  const ids = Object.keys(cart);

  // Hanya bagian yang berubah yang dibuat ulang. Kalau semua tombol diganti saat jumlah
  // selesai diketik, klik pada tombol berikutnya ikut hilang.
  // Tombol di kartu produk: "Tambah", atau pengatur jumlah jika sudah di keranjang
  Object.entries(products).forEach(([id, { name, card }]) => {
    const action = card.querySelector('.card-action');
    const qty = action.querySelector('.qty');
    if (qty && cart[id]) {
      qty.value = cart[id];
    } else if (cart[id]) {
      action.innerHTML = stepper(name, cart[id]);
    } else if (qty || !action.firstElementChild) {
      action.innerHTML = `<button type="button" class="add-to-cart" data-amount="1" aria-label="Tambah ${name} ke keranjang">${icon('plus')}Tambah</button>`;
    }
  });

  const priceText = (id) => (products[id].price ? rupiah(products[id].price * cart[id]) : 'Tanya harga');
  const rows = [...cartItems.children];
  if (rows.map((row) => row.dataset.id).join() === ids.join()) {
    rows.forEach((row) => {
      const { id } = row.dataset;
      row.querySelector('.qty').value = cart[id];
      row.querySelector('.price').textContent = priceText(id);
      row.querySelector('.remove-item').dataset.amount = -cart[id];
    });
  } else {
    cartItems.innerHTML = ids.map((id) => {
      const { name, image } = products[id];
      return `
      <li class="cart-item" data-id="${id}">
        ${image ? `<img src="${image}" alt="">` : ''}
        <div>
          <h3>${name}</h3>
          <p class="price">${priceText(id)}</p>
          ${stepper(name, cart[id])}
        </div>
        <button type="button" class="icon-btn remove-item" data-amount="${-cart[id]}" aria-label="Hapus ${name}">${icon('trash')}</button>
      </li>`;
    }).join('');
  }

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
  updateCheckoutLink();
}

function updateCheckoutLink() {
  const ids = Object.keys(cart);
  const total = ids.reduce((sum, id) => sum + (products[id].price || 0) * cart[id], 0);
  const hasUnpriced = ids.some((id) => !products[id].price);
  const lines = ids.map((id) => {
    const { name, price } = products[id];
    return `- ${name} x${cart[id]}: ${price ? rupiah(price * cart[id]) : 'mohon info harga'}`;
  });
  const message = ['Halo Kue BiNur, saya mau pesan:', ...lines];
  if (total) message.push(`Total${hasUnpriced ? ' sementara' : ''}: ${rupiah(total)}`);

  const order = orderDetails();
  const delivery = order.method === 'antar';
  message.push('');
  if (order.name) message.push(`Nama: ${order.name}`);
  message.push(`Cara terima: ${METHODS[order.method]}`);
  if (delivery && order.address) message.push(`Alamat: ${order.address}`);
  if (order.date) message.push(`Tanggal: ${longDate(order.date)}`);
  if (order.time) message.push(`Jam: ${order.time} WIB`);
  if (order.event) message.push('Untuk acara: ya');
  if (order.note) message.push(`Catatan: ${order.note}`);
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

// Jumlah juga bisa diketik langsung, supaya pesanan banyak tidak perlu menekan tombol berkali-kali
document.addEventListener('change', (e) => {
  if (!e.target.matches('.qty')) return;
  const { id } = e.target.closest('[data-id]').dataset;
  const qty = Math.floor(Number(e.target.value));
  // Isian kosong atau tidak sah kembali ke jumlah sebelumnya
  if (qty > 0) changeQty(id, qty - cart[id]);
  else e.target.value = cart[id];
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.qty')) e.target.blur();
});

// Foto produk terbang ke ikon keranjang
function flyToCart(id) {
  const photo = products[id].card.querySelector('img');
  if (reducedMotion.matches || !photo) return;
  const from = photo.getBoundingClientRect();
  const to = $('header .open-cart').getBoundingClientRect();
  const size = 110;
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const moveX = to.left + to.width / 2 - size / 2 - startX;
  // Dihitung dari posisi navbar saat tampil, karena navbar bisa sedang bergerak turun
  const moveY = to.top - siteHeader.getBoundingClientRect().top + to.height / 2 - size / 2 - startY;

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

// DETAIL PESANAN
const orderForm = $('.order-form');
const orderFields = orderForm.elements;

function orderDetails() {
  return Object.fromEntries([...new FormData(orderForm)].map(([name, value]) => [name, value.trim()]));
}

// Tanggal dan jam sekarang di toko (WIB), misalnya { date: '2026-12-25', time: '14.05' }
function storeNow() {
  const options = { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Jakarta' };
  const [date, time] = new Intl.DateTimeFormat('sv-SE', options).format(new Date()).split(' ');
  return { date, time: time.replace(':', '.') };
}

// Tanggal terdekat yang bisa dipilih: hari ini, atau beberapa hari lagi untuk pesanan acara
function earliestDate() {
  const date = new Date(`${storeNow().date}T00:00:00Z`);
  if (orderFields.event.checked) date.setUTCDate(date.getUTCDate() + EVENT_NOTICE_DAYS);
  return date.toISOString().slice(0, 10);
}

// '2026-12-26' menjadi 'Sabtu, 26 Desember 2026'
function longDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

// Pilihan jam setiap 30 menit selama toko buka
const orderTimes = [];
for (let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour += 1) {
  const hh = String(hour).padStart(2, '0');
  orderTimes.push(`${hh}.00`, `${hh}.30`);
}
orderFields.time.innerHTML = '<option value="">Pilih jam</option>'
  + orderTimes.map((time) => `<option>${time}</option>`).join('');

// Sesuaikan formulir: alamat hanya untuk pesanan diantar, jam yang sudah lewat tidak bisa dipilih
function refreshOrderForm() {
  const now = storeNow();
  orderFields.date.min = earliestDate();
  [...orderFields.time.options].forEach((option) => {
    option.disabled = option.value !== '' && orderFields.date.value === now.date && option.value <= now.time;
  });
  if (orderFields.time.selectedOptions[0]?.disabled) orderFields.time.value = '';
  $('#order-address-field').hidden = orderFields.method.value !== 'antar';
}

function orderErrors() {
  const { name, method, address, date, time, event } = orderDetails();
  const now = storeNow();
  const errors = {};
  if (!name) errors.name = 'Isi nama pemesan.';
  if (method === 'antar' && !address) errors.address = 'Isi alamat pengantaran.';
  if (!date) errors.date = 'Pilih tanggal.';
  else if (date < now.date) errors.date = 'Tanggal ini sudah lewat.';
  else if (date < earliestDate()) errors.date = `Pesanan acara paling cepat untuk ${longDate(earliestDate())}.`;
  else if (date === now.date && orderTimes[orderTimes.length - 1] <= now.time) errors.date = 'Hari ini sudah tidak bisa, pilih besok.';
  if (!time) errors.time = 'Pilih jam.';
  // Kue yang harganya masih ditanyakan tidak bisa dihitung, jadi minimalnya tidak diperiksa
  const ids = Object.keys(cart);
  const total = ids.reduce((sum, id) => sum + (products[id].price || 0) * cart[id], 0);
  if (event && ids.every((id) => products[id].price) && total < MIN_EVENT_ORDER) {
    errors.event = `Minimal pesanan acara ${rupiah(MIN_EVENT_ORDER)}. Tambah ${rupiah(MIN_EVENT_ORDER - total)} lagi.`;
  }
  return errors;
}

function showFieldError(name, text = '') {
  const error = $(`#order-${name}-error`);
  if (!error) return;
  error.textContent = text;
  error.hidden = !text;
  orderFields[name].setAttribute('aria-invalid', Boolean(text));
}

// Detail disimpan selama tab terbuka, jadi tidak hilang saat halaman dimuat ulang
function loadOrder() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ORDER_KEY)) || {};
    Object.entries(saved).forEach(([name, value]) => {
      if (orderFields[name]?.type === 'checkbox') orderFields[name].checked = true;
      else if (orderFields[name]) orderFields[name].value = value;
    });
  } catch (err) {
    // Penyimpanan browser tidak tersedia: mulai dari formulir kosong
  }
}

orderForm.addEventListener('input', (e) => {
  refreshOrderForm();
  showFieldError(e.target.name);
  // Tanggal yang sudah dipilih bisa jadi terlalu dekat setelah "Pesanan untuk acara" dicentang
  if (e.target.name === 'event') showFieldError('date', orderFields.date.value ? orderErrors().date : '');
  try {
    sessionStorage.setItem(ORDER_KEY, JSON.stringify(orderDetails()));
  } catch (err) {
    // Formulir tetap jalan, hanya tidak tersimpan
  }
  updateCheckoutLink();
});

// Enter di kolom isian tidak memuat ulang halaman
orderForm.addEventListener('submit', (e) => e.preventDefault());

// WhatsApp baru dibuka jika detail pesanan sudah lengkap
$('.checkout-btn').addEventListener('click', (e) => {
  refreshOrderForm();
  updateCheckoutLink();
  const errors = orderErrors();
  ['name', 'address', 'date', 'time', 'event'].forEach((name) => showFieldError(name, errors[name]));
  const firstError = orderForm.querySelector('[aria-invalid="true"]');
  if (!firstError) return;
  e.preventDefault();
  firstError.focus({ preventScroll: true });
  firstError.closest('.field').scrollIntoView({ block: 'center' });
});

loadOrder();
refreshOrderForm();

// PAKET ACARA
// Satu biji setiap jenis kue untuk setiap tamu, lalu dimasukkan ke keranjang sebagai pesanan acara
const packageForm = $('#paket');
const guestsInput = $('#guests');
let lastPackage = [];

$('.picks').innerHTML = Object.entries(products)
  .filter(([, { card }]) => !('noPackage' in card.dataset))
  .map(([id, { name }]) => `<label><input type="checkbox" value="${id}"><span>${name}</span></label>`)
  .join('');

function packageDetails() {
  const guests = Math.floor(Number(guestsInput.value));
  const ids = [...packageForm.querySelectorAll('.picks :checked')].map((input) => input.value);
  return {
    guests,
    ids,
    total: ids.reduce((sum, id) => sum + (products[id].price || 0) * guests, 0),
    hasUnpriced: ids.some((id) => !products[id].price),
  };
}

function packageError(name, text = '') {
  $(`#${name}-error`).textContent = text;
  $(`#${name}-error`).hidden = !text;
}

function renderPackage() {
  const { guests, ids, total, hasUnpriced } = packageDetails();
  const ready = guests > 0 && guests <= MAX_QTY && ids.length > 0;
  $('.package-total').hidden = !ready;
  if (!ready) return;
  $('.package-count').textContent = `${guests} tamu x ${ids.length} kue = ${(guests * ids.length).toLocaleString('id-ID')} biji`;
  $('.package-price').textContent = total ? rupiah(total) : 'Tanya harga';

  const short = hasUnpriced ? 0 : MIN_EVENT_ORDER - total;
  $('.package-note').hidden = !(short > 0 || (hasUnpriced && total));
  $('.package-note').textContent = short > 0
    ? `Kurang ${rupiah(short)} lagi untuk minimal pesanan acara.`
    : 'Belum termasuk kue yang harganya perlu ditanyakan.';
}

packageForm.addEventListener('input', (e) => {
  packageError(e.target === guestsInput ? 'guests' : 'picks');
  if (e.target === guestsInput) guestsInput.removeAttribute('aria-invalid');
  renderPackage();
});

packageForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const { guests, ids, total, hasUnpriced } = packageDetails();
  let guestsError = '';
  if (!(guests > 0)) guestsError = 'Isi jumlah tamu.';
  else if (guests > MAX_QTY) guestsError = `Paling banyak ${MAX_QTY.toLocaleString('id-ID')} tamu.`;
  packageError('guests', guestsError);
  guestsInput.setAttribute('aria-invalid', Boolean(guestsError));
  packageError('picks', ids.length ? '' : 'Pilih minimal satu kue.');
  if (guestsError) guestsInput.focus();
  else if (!ids.length) packageForm.querySelector('.picks input').focus();
  if (guestsError || !ids.length) return;
  if (!hasUnpriced && total < MIN_EVENT_ORDER) {
    packageError('picks', `Tambah tamu atau jenis kue. Minimal pesanan acara ${rupiah(MIN_EVENT_ORDER)}.`);
    return;
  }

  // Paket yang diubah menggantikan paket sebelumnya, tidak ditambahkan dua kali.
  // Kue yang jumlahnya sudah diubah sendiri di keranjang tidak ikut dihapus
  lastPackage.forEach(({ id, qty }) => {
    if (!ids.includes(id) && cart[id] === qty) changeQty(id, -qty);
  });
  ids.forEach((id) => changeQty(id, guests - (cart[id] || 0)));
  lastPackage = ids.map((id) => ({ id, qty: guests }));

  orderFields.event.checked = true;
  orderFields.event.dispatchEvent(new Event('input', { bubbles: true }));
  cartDialog.showModal();
  $('.cart-scroll').scrollTop = 0;
  $('#cart-live').textContent = `Paket untuk ${guests} tamu masuk ke keranjang`;
});

// Browser bisa mengisi kembali formulir saat halaman dimuat ulang
renderPackage();

$$('.open-cart').forEach((button) => {
  button.onclick = () => {
    refreshOrderForm();
    updateCheckoutLink();
    cartDialog.showModal();
  };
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

  $$('.menu-group').forEach((group) => {
    group.hidden = !group.querySelector('.card:not([hidden])');
  });
  searchStatus.hidden = query === '';
  searchStatus.querySelector('span').textContent = found
    ? `${found} pilihan cocok dengan "${query}".`
    : `Tidak ada kue yang cocok dengan "${query}".`;
  $('#search-ask').hidden = found > 0;
  $('#search-ask').href = whatsappLink(`Halo Kue BiNur, apakah ada ${query}?`);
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

  const lines = [`Halo Kue BiNur, saya ${field('name')}.`, '', field('message')];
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
    '.menu-group, .event-box',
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
