# CureCart frontend

## Run it
Needs Node.js 20.19 or newer.

    npm install
    npm run dev

Open http://localhost:5173. The app talks to https://carecompare-backend.onrender.com.
To use a different backend, copy `.env.example` to `.env` and edit it.

## Where to edit
- Colours and animations: `src/styles.css` (top lines)
- Screens: `src/Home.jsx`, `src/Results.jsx`, `src/Booking.jsx`
- Backend calls: `src/api.js`

## Backend notes
- CORS: the backend allows http://localhost:5173 by default. A deployed frontend URL must be added to `ALLOWED_ORIGINS`.
- Booking needs future slots on the server. Without them, labs show "No open times".
- Reading photos of prescriptions needs `OCR_API_URL` and `OCR_API_KEY` on the server. Text PDFs work without them.
