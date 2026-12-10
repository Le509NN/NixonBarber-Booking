// Paste the Apps Script web app link (ends in /exec) between the quotes.
const BOOKING_ENDPOINT = '';
// Days the shop is open (0 = Sunday ... 6 = Saturday) and the bookable times.
const OPEN_DAYS = [2, 3, 4, 5, 6];
const FIRST_SLOT = '09:00';
const LAST_SLOT = '18:30';
const SLOT_MINUTES = 30;

(function () {
  const form = document.getElementById('booking-form');
  const dateInput = document.getElementById('booking-date');
  const slotsEl = document.getElementById('booking-slots');
  const slotsNote = document.getElementById('booking-slots-note');
  const submitBtn = document.getElementById('booking-submit');
  const statusEl = document.getElementById('booking-status');
  if (!form || !dateInput || !slotsEl || !submitBtn || !statusEl) return;

  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const label = min => {
    const h = Math.floor(min / 60), m = min % 60;
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  };
  const SLOTS = [];
  for (let t = toMin(FIRST_SLOT); t <= toMin(LAST_SLOT); t += SLOT_MINUTES) SLOTS.push({ min: t, text: label(t) });

  const pad = n => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const prettyDay = s => parseDay(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  dateInput.min = todayStr();

  function showStatus(message, type) {
    statusEl.textContent = message;
    statusEl.className = `booking-status ${type === 'success' ? 'is-success' : 'is-error'}`;
    statusEl.hidden = false;
  }

  async function fetchBooked(day) {
    if (!BOOKING_ENDPOINT) return [];
    const res = await fetch(`${BOOKING_ENDPOINT}?date=${encodeURIComponent(day)}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'lookup failed');
    return data.booked || [];
  }

  let loadToken = 0;
  async function renderSlots() {
    const day = dateInput.value;
    slotsEl.innerHTML = '';
    if (!day) { slotsNote.textContent = 'Pick a day to see open times.'; return; }
    if (day < todayStr()) { slotsNote.textContent = 'Please pick today or a later day.'; return; }
    if (!OPEN_DAYS.includes(parseDay(day).getDay())) { slotsNote.textContent = 'The shop is closed that day. Please pick another day.'; return; }

    const token = ++loadToken;
    slotsNote.textContent = 'Checking open times...';
    let booked;
    try {
      booked = await fetchBooked(day);
    } catch (err) {
      if (token === loadToken) slotsNote.textContent = "Couldn't load times. Please try again or call the shop.";
      return;
    }
    if (token !== loadToken) return;

    const now = new Date();
    const nowMin = day === todayStr() ? now.getHours() * 60 + now.getMinutes() : -1;
    let open = 0;
    SLOTS.forEach(slot => {
      const taken = booked.includes(slot.text) || slot.min <= nowMin;
      const wrap = document.createElement('label');
      wrap.className = 'booking-slot' + (taken ? ' is-taken' : '');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'time';
      input.value = slot.text;
      input.required = true;
      input.disabled = taken;
      const span = document.createElement('span');
      span.textContent = slot.text;
      if (taken) wrap.title = 'Already booked';
      wrap.append(input, span);
      slotsEl.append(wrap);
      if (!taken) open++;
    });
    slotsNote.textContent = open ? 'Crossed-out times are already booked.' : 'No open times left that day. Please pick another day.';
  }

  dateInput.addEventListener('change', () => { statusEl.hidden = true; renderSlots(); });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    statusEl.hidden = true;

    const name = form.elements.name.value.trim();
    const day = dateInput.value;
    const picked = form.querySelector('input[name="time"]:checked');
    if (!name) { form.elements.name.focus(); showStatus('Please enter your name.', 'error'); return; }
    if (!day) { dateInput.focus(); showStatus('Please pick a day.', 'error'); return; }
    if (!picked) { showStatus('Please pick a time.', 'error'); return; }

    if (form.elements.website && form.elements.website.value.trim()) {
      showStatus('Thanks! You are booked.', 'success');
      return;
    }
    if (!BOOKING_ENDPOINT) {
      showStatus('Online booking is not set up yet. Please call or text the shop.', 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Booking...';
    try {
      const body = new URLSearchParams({ name, date: day, time: picked.value, website: '' });
      const res = await fetch(BOOKING_ENDPOINT, { method: 'POST', body });
      const data = await res.json();
      if (data.ok) {
        const when = `${prettyDay(day)} at ${picked.value}`;
        form.reset();
        dateInput.min = todayStr();
        slotsEl.innerHTML = '';
        slotsNote.textContent = 'Pick a day to see open times.';
        showStatus(`You're booked, ${name}! See you ${when}.`, 'success');
      } else if (data.error === 'taken') {
        showStatus('Sorry, someone just booked that time. Please pick another.', 'error');
        renderSlots();
      } else {
        showStatus('Something went wrong. Please call or text the shop.', 'error');
      }
    } catch (err) {
      showStatus('Something went wrong. Please call or text the shop.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Book Appointment';
    }
  });
})();
