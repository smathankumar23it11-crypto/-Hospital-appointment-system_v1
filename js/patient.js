/* ============================================================
   Patient dashboard logic
   ============================================================ */

const session = DB.requireRole('patient');
let patient = null;
let selectedDoctorId = null;
let selectedDate = null;
let selectedTime = null;
let pendingCancelId = null;

const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function init() {
  if (!session) return;
  patient = DB.getPatients().find(p => p.id === session.id);
  if (!patient) { DB.clearSession(); window.location.href = 'index.html'; return; }

  document.getElementById('patientName').textContent = patient.name;
  document.getElementById('firstName').textContent = patient.name.split(' ')[0];
  document.getElementById('patientAvatar').textContent = patient.name.charAt(0).toUpperCase();

  renderDoctorList();
  renderStats();
  renderMyAppointments();
}

function logout() {
  DB.clearSession();
  window.location.href = 'index.html';
}

function switchTab(tab) {
  document.querySelectorAll('.tab-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('tab-book').style.display = tab === 'book' ? 'block' : 'none';
  document.getElementById('tab-mine').style.display = tab === 'mine' ? 'block' : 'none';
  if (tab === 'mine') renderMyAppointments();
}

function renderStats() {
  const appts = DB.appointmentsForPatient(patient.id);
  const active = appts.filter(a => a.status !== 'Cancelled');
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = active.filter(a => a.date >= today);
  document.getElementById('statUpcoming').textContent = upcoming.length;
  document.getElementById('statPending').textContent = active.filter(a => a.status === 'Pending').length;
  document.getElementById('statConfirmed').textContent = active.filter(a => a.status === 'Confirmed').length;
  document.getElementById('statTotal').textContent = appts.length;
}

/* ---------------- Doctor list ---------------- */
function renderDoctorList() {
  const doctors = DB.getDoctors();
  const wrap = document.getElementById('doctorList');
  if (doctors.length === 0) {
    wrap.innerHTML = '<div class="empty-state">No doctors available right now.</div>';
    return;
  }
  wrap.innerHTML = doctors.map(d => `
    <div class="doctor-item ${d.id === selectedDoctorId ? 'selected' : ''}" onclick="selectDoctor('${d.id}')">
      <div class="name">${escapeHtml(d.name)}</div>
      <span class="spec">${escapeHtml(d.specialization)}</span>
      <div class="days">Available: ${d.days.join(', ')}</div>
    </div>
  `).join('');
}

function selectDoctor(id) {
  selectedDoctorId = id;
  selectedDate = null;
  selectedTime = null;
  renderDoctorList();
  renderBookingPanel();
}

/* ---------------- Booking panel ---------------- */
function renderBookingPanel() {
  const doctor = DB.getDoctors().find(d => d.id === selectedDoctorId);
  const body = document.getElementById('bookingBody');
  const sub = document.getElementById('bookingSub');

  if (!doctor) {
    sub.textContent = 'Pick a doctor first.';
    body.innerHTML = '';
    return;
  }

  sub.textContent = `${doctor.name} · ${doctor.specialization}`;

  const nextDates = getNextDatesForDoctor(doctor, 14);

  body.innerHTML = `
    <div class="field">
      <label>Choose a date</label>
      <select id="dateSelect" onchange="onDateChange()">
        <option value="">— Select a date —</option>
        ${nextDates.map(d => `<option value="${d.iso}" ${d.iso === selectedDate ? 'selected' : ''}>${d.label}</option>`).join('')}
      </select>
    </div>
    <div id="slotArea"></div>
    <div class="field" style="margin-top:16px">
      <label>Reason for visit (optional)</label>
      <textarea id="reasonInput" rows="2" placeholder="Briefly describe your concern"></textarea>
    </div>
    <button class="btn btn-primary" id="confirmBookBtn" onclick="confirmBooking()" disabled>Book Appointment</button>
  `;

  if (selectedDate) renderSlots(doctor, selectedDate);
}

function getNextDatesForDoctor(doctor, count) {
  const dates = [];
  let d = new Date();
  while (dates.length < count) {
    const dayName = DAY_NAMES[d.getDay()];
    if (doctor.days.includes(dayName)) {
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      dates.push({ iso, label });
    }
    d = new Date(d.getTime() + 86400000);
    if (dates.length > 60) break;
  }
  return dates;
}

function onDateChange() {
  selectedDate = document.getElementById('dateSelect').value;
  selectedTime = null;
  const doctor = DB.getDoctors().find(d => d.id === selectedDoctorId);
  if (selectedDate) renderSlots(doctor, selectedDate);
  else document.getElementById('slotArea').innerHTML = '';
  updateBookButton();
}

function renderSlots(doctor, date) {
  const booked = DB.bookedSlotsFor(doctor.id, date);
  const area = document.getElementById('slotArea');
  area.innerHTML = `
    <label style="display:block;font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--teal-800);margin:14px 0 6px">Available time slots</label>
    <div class="slot-grid">
      ${doctor.slots.map(t => `
        <button type="button" class="slot-btn ${t === selectedTime ? 'selected' : ''}"
          ${booked.includes(t) ? 'disabled' : ''}
          onclick="selectSlot('${t}')">${t}</button>
      `).join('')}
    </div>
  `;
}

function selectSlot(time) {
  selectedTime = time;
  const doctor = DB.getDoctors().find(d => d.id === selectedDoctorId);
  renderSlots(doctor, selectedDate);
  updateBookButton();
}

function updateBookButton() {
  const btn = document.getElementById('confirmBookBtn');
  if (btn) btn.disabled = !(selectedDoctorId && selectedDate && selectedTime);
}

function confirmBooking() {
  if (!selectedDoctorId || !selectedDate || !selectedTime) return;
  const reason = document.getElementById('reasonInput').value.trim();
  const result = DB.bookAppointment({
    patientId: patient.id,
    doctorId: selectedDoctorId,
    date: selectedDate,
    time: selectedTime,
    reason
  });
  if (!result.ok) {
    alert(result.error);
    renderBookingPanel();
    return;
  }
  selectedTime = null;
  const doctor = DB.getDoctors().find(d => d.id === selectedDoctorId);
  renderSlots(doctor, selectedDate);
  updateBookButton();
  renderStats();
  switchTab('mine');
  renderMyAppointments();
}

/* ---------------- My appointments ---------------- */
function renderMyAppointments() {
  const appts = DB.appointmentsForPatient(patient.id);
  const doctors = DB.getDoctors();
  const wrap = document.getElementById('myApptsWrap');

  if (appts.length === 0) {
    wrap.innerHTML = `<div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 9h18"/></svg>
      <div>No appointments yet. Book your first visit from the "Book Appointment" tab.</div>
    </div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead><tr><th>Doctor</th><th>Specialization</th><th>Date</th><th>Time</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${appts.map(a => {
          const doc = doctors.find(d => d.id === a.doctorId);
          const badgeClass = a.status === 'Confirmed' ? 'badge-confirmed' : a.status === 'Cancelled' ? 'badge-cancelled' : 'badge-pending';
          return `<tr>
            <td>${escapeHtml(doc ? doc.name : 'Unknown')}</td>
            <td>${escapeHtml(doc ? doc.specialization : '—')}</td>
            <td>${formatDate(a.date)}</td>
            <td>${a.time}</td>
            <td><span class="badge ${badgeClass}">${a.status}</span></td>
            <td>${a.status !== 'Cancelled' ? `<button class="btn btn-ghost btn-small" onclick="askCancel('${a.id}')">Cancel</button>` : ''}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  `;
}

function askCancel(id) {
  pendingCancelId = id;
  document.getElementById('cancelBackdrop').classList.add('show');
}
function closeCancelModal() {
  pendingCancelId = null;
  document.getElementById('cancelBackdrop').classList.remove('show');
}
document.getElementById('confirmCancelBtn').addEventListener('click', function(){
  if (pendingCancelId) {
    DB.cancelAppointment(pendingCancelId);
    renderMyAppointments();
    renderStats();
  }
  closeCancelModal();
});

/* ---------------- utils ---------------- */
function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

init();
