/* ============================================================
   Admin dashboard logic
   ============================================================ */

const session = DB.requireRole('admin');
const ALL_DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
let confirmAction = null;

function init() {
  if (!session) return;
  renderStats();
  renderAppointments();
  renderDoctors();
  renderPatients();
  buildDayCheckboxes();
}

function logout() {
  DB.clearSession();
  window.location.href = 'index.html';
}

function switchAdminTab(tab) {
  document.querySelectorAll('.tab-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('admtab-appts').style.display = tab === 'appts' ? 'block' : 'none';
  document.getElementById('admtab-doctors').style.display = tab === 'doctors' ? 'block' : 'none';
  document.getElementById('admtab-patients').style.display = tab === 'patients' ? 'block' : 'none';
}

function renderStats() {
  const doctors = DB.getDoctors();
  const patients = DB.getPatients();
  const appts = DB.getAppointments();
  document.getElementById('statDoctors').textContent = doctors.length;
  document.getElementById('statPatients').textContent = patients.length;
  document.getElementById('statPendingA').textContent = appts.filter(a => a.status === 'Pending').length;
  document.getElementById('statTotalA').textContent = appts.length;
}

/* ---------------- Appointments ---------------- */
function renderAppointments() {
  const appts = [...DB.getAppointments()].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const doctors = DB.getDoctors();
  const patients = DB.getPatients();
  const wrap = document.getElementById('allApptsWrap');

  if (appts.length === 0) {
    wrap.innerHTML = '<div class="empty-state">No appointments booked yet.</div>';
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Reason</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${appts.map(a => {
          const doc = doctors.find(d => d.id === a.doctorId);
          const pat = patients.find(p => p.id === a.patientId);
          const badgeClass = a.status === 'Confirmed' ? 'badge-confirmed' : a.status === 'Cancelled' ? 'badge-cancelled' : 'badge-pending';
          let actions = '';
          if (a.status === 'Pending') {
            actions = `
              <div class="row-actions">
                <button class="btn btn-primary btn-small" onclick="setStatus('${a.id}','Confirmed')">Confirm</button>
                <button class="btn btn-ghost btn-small" onclick="setStatus('${a.id}','Cancelled')">Decline</button>
              </div>`;
          } else if (a.status === 'Confirmed') {
            actions = `<button class="btn btn-ghost btn-small" onclick="setStatus('${a.id}','Cancelled')">Cancel</button>`;
          }
          return `<tr>
            <td>${escapeHtml(pat ? pat.name : 'Unknown')}</td>
            <td>${escapeHtml(doc ? doc.name : 'Unknown')}</td>
            <td>${formatDate(a.date)}</td>
            <td>${a.time}</td>
            <td>${escapeHtml(a.reason || '—')}</td>
            <td><span class="badge ${badgeClass}">${a.status}</span></td>
            <td>${actions}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  `;
}

function setStatus(id, status) {
  DB.updateAppointmentStatus(id, status);
  renderAppointments();
  renderStats();
}

/* ---------------- Doctors ---------------- */
function buildDayCheckboxes(checked) {
  checked = checked || [];
  const wrap = document.getElementById('dayCheckboxes');
  wrap.innerHTML = ALL_DAYS.map(day => `
    <label style="display:flex;align-items:center;gap:5px;font-size:0.82rem;font-weight:600;color:var(--teal-800);background:var(--ivory-dim);padding:6px 10px;border-radius:8px;cursor:pointer">
      <input type="checkbox" value="${day}" ${checked.includes(day) ? 'checked' : ''} style="width:auto"> ${day}
    </label>
  `).join('');
}

function renderDoctors() {
  const doctors = DB.getDoctors();
  const wrap = document.getElementById('doctorsWrap');
  if (doctors.length === 0) {
    wrap.innerHTML = '<div class="empty-state">No doctors added yet.</div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Specialization</th><th>Days</th><th>Slots</th><th></th></tr></thead>
      <tbody>
        ${doctors.map(d => `
          <tr>
            <td>${escapeHtml(d.name)}</td>
            <td>${escapeHtml(d.specialization)}</td>
            <td>${d.days.join(', ')}</td>
            <td>${d.slots.length} slots/day</td>
            <td>
              <div class="row-actions">
                <button class="btn btn-ghost btn-small" onclick="openDoctorModal('${d.id}')">Edit</button>
                <button class="btn btn-danger btn-small" onclick="askDeleteDoctor('${d.id}')">Delete</button>
              </div>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function openDoctorModal(id) {
  const err = document.getElementById('doctorErr');
  err.classList.remove('show');
  document.getElementById('doctorForm').reset();

  if (id) {
    const d = DB.getDoctors().find(x => x.id === id);
    document.getElementById('doctorModalTitle').textContent = 'Edit Doctor';
    document.getElementById('d_id').value = d.id;
    document.getElementById('d_name').value = d.name;
    document.getElementById('d_spec').value = d.specialization;
    document.getElementById('d_slots').value = d.slots.join(', ');
    buildDayCheckboxes(d.days);
  } else {
    document.getElementById('doctorModalTitle').textContent = 'Add Doctor';
    document.getElementById('d_id').value = '';
    buildDayCheckboxes([]);
  }
  document.getElementById('doctorBackdrop').classList.add('show');
}

function closeDoctorModal() {
  document.getElementById('doctorBackdrop').classList.remove('show');
}

document.getElementById('doctorForm').addEventListener('submit', function(e){
  e.preventDefault();
  const id = document.getElementById('d_id').value;
  const name = document.getElementById('d_name').value.trim();
  const specialization = document.getElementById('d_spec').value.trim();
  const days = Array.from(document.querySelectorAll('#dayCheckboxes input:checked')).map(c => c.value);
  const slots = document.getElementById('d_slots').value.split(',').map(s => s.trim()).filter(Boolean);

  const err = document.getElementById('doctorErr');
  if (days.length === 0) {
    err.textContent = 'Select at least one available day.';
    err.classList.add('show');
    return;
  }
  if (slots.length === 0) {
    err.textContent = 'Add at least one time slot.';
    err.classList.add('show');
    return;
  }

  if (id) {
    DB.updateDoctor(id, { name, specialization, days, slots });
  } else {
    DB.addDoctor({ name, specialization, days, slots });
  }
  closeDoctorModal();
  renderDoctors();
  renderStats();
});

function askDeleteDoctor(id) {
  const doc = DB.getDoctors().find(d => d.id === id);
  confirmAction = () => {
    DB.deleteDoctor(id);
    renderDoctors();
    renderAppointments();
    renderStats();
  };
  document.getElementById('confirmTitle').textContent = `Remove ${doc.name}?`;
  document.getElementById('confirmBody').textContent = 'Any future appointments with this doctor will be cancelled.';
  document.getElementById('confirmBackdrop').classList.add('show');
}

function closeConfirmModal() {
  confirmAction = null;
  document.getElementById('confirmBackdrop').classList.remove('show');
}

document.getElementById('confirmActionBtn').addEventListener('click', function(){
  if (confirmAction) confirmAction();
  closeConfirmModal();
});

/* ---------------- Patients ---------------- */
function renderPatients() {
  const patients = DB.getPatients();
  const appts = DB.getAppointments();
  const wrap = document.getElementById('patientsWrap');
  if (patients.length === 0) {
    wrap.innerHTML = '<div class="empty-state">No patients registered yet.</div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Appointments</th></tr></thead>
      <tbody>
        ${patients.map(p => `
          <tr>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.email)}</td>
            <td>${escapeHtml(p.phone)}</td>
            <td>${appts.filter(a => a.patientId === p.id).length}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

/* ---------------- utils ---------------- */
function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

init();
