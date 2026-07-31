# MediBook — Hospital Appointment Booking & Patient Management System

A web-based application for booking hospital appointments and managing
patient/doctor records. Built with plain **HTML, CSS, and JavaScript** —
no build tools, no server, no dependencies. Runs entirely in the browser.

## Folder Structure

```
hospital-app/
├── index.html          # Landing page — patient & admin login, patient registration
├── patient.html         # Patient dashboard (book / view / cancel appointments)
├── admin.html           # Admin dashboard (manage doctors, appointments, patients)
├── css/
│   └── style.css         # All styling (single shared stylesheet)
├── js/
│   ├── data.js            # Data layer — localStorage models & helper functions
│   ├── patient.js          # Patient dashboard logic
│   └── admin.js            # Admin dashboard logic
└── README.md
```

## How to Run

No installation needed.

1. Unzip the folder.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox).
3. That's it — the app seeds itself with sample doctors on first load.

> Works fully offline. All data is stored in the browser's `localStorage`,
> scoped to the folder/origin you open it from.

## Login Credentials

| Role    | Username / Email     | Password   |
|---------|-----------------------|------------|
| Admin   | `admin`                | `admin123` |
| Patient | *(create your own)*   | *(register on the landing page)* |

## Features

**Patient**
- Register / log in
- Browse doctors by specialization and available days
- Pick a date and an open time slot, then book
- View all personal appointments with live status (Pending / Confirmed / Cancelled)
- Cancel an upcoming appointment

**Admin**
- Log in with a fixed admin account
- Approve or decline pending appointment requests
- Add, edit, or delete doctors (name, specialization, working days, time slots)
- View the full appointment list across all patients
- View the registered patient roster with appointment counts

## Data Model (stored in `localStorage`)

| Key                | Contents                                              |
|---------------------|--------------------------------------------------------|
| `hms_patients`        | Registered patient accounts                            |
| `hms_doctors`          | Doctor records (name, specialization, days, slots)     |
| `hms_appointments`     | All bookings (patient, doctor, date, time, status)      |
| `hms_session`           | Current logged-in user (role + id)                      |

All logic for reading/writing these lives in `js/data.js` — patient and
admin pages never touch `localStorage` directly, they call the `DB.*`
helper functions.

## Tech Stack

- HTML5
- CSS3 (custom properties, CSS Grid/Flexbox, no framework)
- Vanilla JavaScript (ES6+, no framework or build step)
- Fonts: Fraunces (display) + Manrope (body), via Google Fonts

## Known Limitations

- Data is local to the browser it's opened in — it will **not** sync
  across devices, and clearing browser data will reset it.
- Passwords are stored in plain text in `localStorage`, which is fine for
  a local demo/academic project but not for production use.
- For multi-device or production use, swap `js/data.js` for calls to a
  real backend (e.g. Node/Express + a database) while keeping the same
  function names (`DB.registerPatient`, `DB.bookAppointment`, etc.) so
  the UI code doesn't need to change.
