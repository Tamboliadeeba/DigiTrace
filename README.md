# DigiTrace Frontend: Investigator Login + Submit Complaint + Upload Evidence

## Run
    npm install
    npm run dev
Page: http://localhost:5173/user/submit-complaint (user login ke baad)

## Pichhle zip ke upar copy kar rahe ho?
Replace: `src/auth/*`, `src/services/api.js`, `src/pages/InvestigatorLogin.jsx`,
`src/components/Icons.jsx`, `src/App.jsx` (apne routes wapas jod dena).
Baaki files nayi hain.

## User Login se jodna
Is zip mein User Login page nahi hai. Aapke login page ko success pe ye karna hai:

    import { saveSession } from './auth/auth.js';
    saveSession(data.token, data.name);
    navigate('/user/submit-complaint');

## Login page ke bina test karna
Backend se token lo (POST /api/auth/login), phir browser console mein:

    sessionStorage.setItem('dt_token', '<token>')

## Backend ko chahiye
- POST /api/complaints, GET /api/complaints/:id
- POST /api/complaints/:id/evidence (multipart, field name `file`)
- GET /api/notifications, PATCH /api/notifications/:id
- CORS: origin http://localhost:5173, header Authorization, method PATCH
- Server par bhi validation, file type/size check aur ownership check zaroor karo

## Abhi save NAHI hota (contract mein nahi hai)
Transaction Date, Payment Method, Bank/Provider, Recipient UPI/Account, Fraud Category,
Save as Draft, Search. Inhe chalane ke liye pehle API contract update karo.

## Upload Evidence
Route: /user/evidence (sidebar ka "Upload Evidence")

Pichhle zip ke upar copy: nayi files `pages/UploadEvidence.jsx` + `.css`,
`components/ComplaintSelector.jsx`, `Dropzone.jsx`, `EvidenceTable.jsx`.
Replace: `App.jsx` (apne routes wapas jodo), `components/Topbar.jsx`, `Breadcrumb.jsx`,
`Icons.jsx`, `EvidenceUpload.jsx`, `services/evidenceService.js`.

Backend: GET /api/complaints aur GET /api/complaints/:id bhi chahiye.
Ownership check server par zaroori hai, warna page ka "accessible only to authorized
personnel" wala text sach nahi hoga.

Contract extension ke bina nahi hoga: file size, upload date, delete, download/preview,
evidence description save karna.
