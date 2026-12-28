# CheckItIn — Multilingual Voice & Document AI Gym Logger

**CheckItIn** is a fast, voice-first workout logger built for Indian gyms. Hold the mic to log sets in natural speech or code-mixed Indian languages (like Tanglish/Hinglish), toggle **Sarvam Dictate** for filler-free cleanup on short clips, ask **Spot me (Aarav)** for instant form and rest-time coaching, scan a photo or PDF of your workout plan with **Sarvam Document AI**, get instant muscle-group tagging via **Sarvam Prism**, search past sessions semantically with **Token Factory**, hear spoken coaching tips back in your language with **Bulbul v4 Flash**, and watch multilingual dubbed demos powered by **Sarvam Content Studio**.

**Live Demo:** [https://checkitin.netlify.app](https://checkitin.netlify.app)

---

## Sarvam AI Stack (9 Verified Products)

| Product | Model / Endpoint | Role in CheckItIn |
| :--- | :--- | :--- |
| **Saaras v4 (STT)** | `saaras:v4` (`/speech-to-text`) | Transcribes gym voice notes in `codemix` mode across 11 Indian languages |
| **Sarvam Dictate** | `/v2/dictate` | Cleans up short (< 30s) code-mixed dictation using custom gym vocabulary (`word`, `sounds_like`, `description`) |
| **Sarvam 105B** | `sarvam-105b-conversations` (`/v1/chat/completions` & `/v2/chat/completions`) | Parses natural-language/code-mixed logs into structured JSON (`exercise`, `sets`, `reps`, `weightKg`, `feel`, `coachTip`) and powers the **Spot me (Aarav)** live gym coach drawer |
| **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`/text-to-speech`) | Reads personalized coaching tips aloud in the user's selected language |
| **Mayura / Sarvam Translate** | `mayura:v1` (`/translate`) | Translates workout notes and coach tips across all 11 supported languages (`modern-colloquial` mode) |
| **Sarvam Prism** | `sarvam-prism` (`/v2/systemone`) | Fast calibrated classification of exercises into muscle groups (`Chest`, `Back`, `Legs`, `Shoulders`, `Arms`, `Core`, `Cardio`) |
| **Sarvam Document AI** | `/doc-ai/v1/job/extract` | Scans uploaded workout plan images/PDFs into structured exercises, sets, reps, and weights |
| **Token Factory (Embeddings)** | `embeddinggemma-2` (`/v2/embeddings`) | Powers semantic search (`Find similar`) over logged workouts using 768-dim vectors and cosine similarity |
| **Sarvam Content Studio** | Dubbing (`Urban colloquial` + Voice Cloning) | Dubs the English CheckItIn walkthrough into Tamil (`ta-IN`) and Hindi (`hi-IN`) while preserving speaker voice |

---

### Multilingual Demo (Sarvam Content Studio)
- Main video (EN): `https://drive.google.com/file/d/1oJWB9imgFgh4h8GUBiQO7pe6P7eKsnLQ/view?usp=drive_link`
- Tamil dub (`ta-IN`): `https://drive.google.com/file/d/1Ilk_oerxVnRv3DbCmGpDojzdTKps5ZB2/view?usp=drive_link`
- Hindi dub (`hi-IN`): `https://drive.google.com/file/d/1WrB49J-OYGoQX_YvpTDlM7E4cNHAdOvt/view?usp=drive_link`
- Screenshot (proof done in Sarvam Content Studio): `https://drive.google.com/file/d/1ATTH9b9XfHSKkutlv61ayK_SUFHcPad_/view?usp=drive_link`

---

## Supported Indian Languages (11)

CheckItIn supports voice logging, translation, and coaching across **11 Indian languages**:

1. **English (India)** (`en-IN`)
2. **Hindi** (`hi-IN`)
3. **Tamil** (`ta-IN`)
4. **Telugu** (`te-IN`)
5. **Kannada** (`kn-IN`)
6. **Malayalam** (`ml-IN`)
7. **Bengali** (`bn-IN`)
8. **Marathi** (`mr-IN`)
9. **Gujarati** (`gu-IN`)
10. **Punjabi** (`pa-IN`)
11. **Odia** (`od-IN`)

*(Supports code-mixed input like Tanglish and Hinglish out of the box.)*

---

## Key Features

- **Spot me (Aarav) Live Coach:** Custom `SpotMeDrawer` and `useAaravCoach` hook backed by a secure Netlify proxy (`POST /api/sarvam/app-runtime` → `sarvam-105b-conversations`) for 1–2 sentence, high-energy coaching on rest times, form, progressive overload, and recovery in English, Tamil, or Tanglish.
- **Hold-to-Talk Voice Logging (Saaras v4):** Record a set in any supported language and convert it straight into structured cards.
- **Sarvam Dictate Toggle:** Switch on **Dictate** for short (< 30s) gym clips to strip filler words, fix self-corrections, and apply custom gym terminology.
- **Semantic Workout Search (Token Factory):** Search past sessions by meaning (e.g., *"heavy back day"*) with percentage match badges powered by `embeddinggemma-2`.
- **Scan Plan (Document AI):** Upload a `.png`, `.jpg`, or `.pdf` workout sheet to batch-import exercises, sets, reps, and weights automatically.
- **Instant Muscle Tagging (Sarvam Prism):** Each logged or imported exercise is classified into its primary muscle group with confidence fallback.
- **Live Translation & Spoken Coach Tips:** Translate tips with Mayura and play them back via Bulbul v4 Flash.
- **Multilingual Walkthroughs (Content Studio):** Dubbed Tamil and Hindi demo videos generated with speaker voice cloning and `Urban colloquial` translation style.
- **Inspect JSON View:** Toggle between polished workout cards and the raw structured JSON log.
- **Rest Timer, Streaks & Daily Summary:** Track total sets, total volume (kg), and daily streaks with local persistence.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Deployment & Proxy:** Netlify + Netlify Functions (`netlify/functions/sarvam.ts`) routing `/api/sarvam/*` securely to `https://api.sarvam.ai` using server-side `SARVAM_API_KEY` (never exposed to the client)

---

## Run Locally

**Prerequisites:** Node.js (v18+)

1. **Install dependencies:**
   ```bash
   npm install

Configure environment variables:
Create a .env.local file in the project root and add your Sarvam API key:

Code snippet
SARVAM_API_KEY=your_sarvam_api_key_here
Start the dev server:

Bash
npm run dev
Open http://localhost:3000/ in your browser.


Save `README.md`, then run this in PowerShell to commit and push:

```powershell
git add README.md src/services/aiService.ts src/utils/workoutEmbeddings.ts src/App.tsx src/components/VoiceLoggerCard.tsx
git commit -m "Docs: Update README with all 8 Sarvam products, live link, and 11 languages"
git push
git status