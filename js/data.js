/* ============================================================
   Hospital Appointment Booking & Patient Management System
   Data layer — all persistence via localStorage
   ============================================================ */

const DB = {
  KEYS: {
    PATIENTS: 'hms_patients',
    DOCTORS: 'hms_doctors',
    APPOINTMENTS: 'hms_appointments',
    SESSION: 'hms_session'
  },

  ADMIN: { username: 'admin', password: 'admin123' },

  _read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },

  _write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  },

  /* ---------- seed data (runs once) ---------- */
  seed() {
    if (!localStorage.getItem(this.KEYS.DOCTORS)) {
      const doctors = [
        {
          id: this.uid('doc'),
          name: 'Dr. Anitha Raman',
          specialization: 'Cardiology',
          days: ['Mon', 'Wed', 'Fri'],
          slots: ['09:00', '09:30', '10:00', '10:30', '11:00']
        },
        {
          id: this.uid('doc'),
          name: 'Dr. Suresh Iyer',
          specialization: 'Orthopedics',
          days: ['Tue', 'Thu', 'Sat'],
          slots: ['10:00', '10:30', '11:00', '11:30', '12:00']
        },
        {
          id: this.uid('doc'),
          name: 'Dr. Kavya Menon',
          specialization: 'Pediatrics',
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          slots: ['14:00', '14:30', '15:00', '15:30', '16:00']
        },
        {
          id: this.uid('doc'),
          name: 'Dr. Farhan Ahmed',
          specialization: 'Dermatology',
          days: ['Mon', 'Wed', 'Fri'],
          slots: ['16:00', '16:30', '17:00', '17:30']
        }
      ];
      this._write(this.KEYS.DOCTORS, doctors);
    }
    if (!localStorage.getItem(this.KEYS.PATIENTS)) {
      this._write(this.KEYS.PATIENTS, []);
    }
    if (!localStorage.getItem(this.KEYS.APPOINTMENTS)) {
      this._write(this.KEYS.APPOINTMENTS, []);
    }
  },

  /* ---------- patients ---------- */
  getPatients() { return this._read(this.KEYS.PATIENTS, []); },
  savePatients(list) { this._write(this.KEYS.PATIENTS, list); },

  findPatientByEmail(email) {
    return this.getPatients().find(p => p.email.toLowerCase() === email.toLowerCase());
  },

  registerPatient({ name, email, phone, password }) {
    const patients = this.getPatients();
    if (patients.some(p => p.email.toLowerCase() === email.toLowerCase())) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const patient = { id: this.uid('pat'), name, email, phone, password };
    patients.push(patient);
    this.savePatients(patients);
    return { ok: true, patient };
  },

  /* ---------- doctors ---------- */
  getDoctors() { return this._read(this.KEYS.DOCTORS, []); },
  saveDoctors(list) { this._write(this.KEYS.DOCTORS, list); },

  addDoctor(doc) {
    const doctors = this.getDoctors();
    doctors.push({ id: this.uid('doc'), ...doc });
    this.saveDoctors(doctors);
  },

  updateDoctor(id, patch) {
    const doctors = this.getDoctors().map(d => d.id === id ? { ...d, ...patch } : d);
    this.saveDoctors(doctors);
  },

  deleteDoctor(id) {
    this.saveDoctors(this.getDoctors().filter(d => d.id !== id));
    // cancel future appointments tied to this doctor
    const appts = this.getAppointments().map(a =>
      a.doctorId === id ? { ...a, status: 'Cancelled' } : a
    );
    this.saveAppointments(appts);
  },

  /* ---------- appointments ---------- */
  getAppointments() { return this._read(this.KEYS.APPOINTMENTS, []); },
  saveAppointments(list) { this._write(this.KEYS.APPOINTMENTS, list); },

  bookAppointment({ patientId, doctorId, date, time, reason }) {
    const appts = this.getAppointments();
    const clash = appts.find(a =>
      a.doctorId === doctorId && a.date === date && a.time === time && a.status !== 'Cancelled'
    );
    if (clash) return { ok: false, error: 'That slot was just taken. Please pick another.' };

    const appt = {
      id: this.uid('apt'),
      patientId, doctorId, date, time, reason: reason || '',
      status: 'Pending',
      createdAt: Date.now()
    };
    appts.push(appt);
    this.saveAppointments(appts);
    return { ok: true, appt };
  },

  updateAppointmentStatus(id, status) {
    const appts = this.getAppointments().map(a => a.id === id ? { ...a, status } : a);
    this.saveAppointments(appts);
  },

  cancelAppointment(id) {
    this.updateAppointmentStatus(id, 'Cancelled');
  },

  appointmentsForPatient(patientId) {
    return this.getAppointments()
      .filter(a => a.patientId === patientId)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  },

  bookedSlotsFor(doctorId, date) {
    return this.getAppointments()
      .filter(a => a.doctorId === doctorId && a.date === date && a.status !== 'Cancelled')
      .map(a => a.time);
  },

  /* ---------- session ---------- */
  getSession() { return this._read(this.KEYS.SESSION, null); },
  setSession(session) { this._write(this.KEYS.SESSION, session); },
  clearSession() { localStorage.removeItem(this.KEYS.SESSION); },

  requireRole(role) {
    const s = this.getSession();
    if (!s || s.role !== role) {
      window.location.href = 'index.html';
      return null;
    }
    return s;
  }
};

DB.seed();
