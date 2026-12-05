# SpeakEase AI
**AI-Based Communication Platform for Deaf and Non-Speaking People** — B.Tech CSE Minor Project (CSE-702-P2)

A software-only, browser-based platform: text-to-speech, live captions, gesture-to-speech, accessible video calls,
sound alerts, Emergency SOS, phrase cards, Hospital/Classroom modes and a message assistant.

```
speakease-ai/
├── client/        React + Vite + Tailwind CSS + React Router (PWA, WebRTC, MediaPipe, Web Speech API)
├── server/        Node.js + Express + MongoDB (Mongoose) + JWT + Socket.IO (signaling, chat, captions)
├── ml-service/    Python FastAPI + Scikit-learn (gestures) + YAMNet/ESC-50 (sounds) + T5 (message assistant)
└── docker-compose.yml   (optional MongoDB)
```

## 1. Requirements
| Tool | Version |
|------|---------|
| Node.js | 18 or newer |
| Python | 3.10 – 3.12 (3.11 recommended if you install TensorFlow) |
| MongoDB | local install **or** `docker compose up -d` (uses the included file) |
| Browser | **Chrome or Edge** (best Web Speech API support) |

## 2. Run it (open 3 terminals in VS Code)

**Terminal 1 — Backend**
```bash
cd server
npm install
npm run dev            # http://localhost:5000   (reads server/.env)
```

**Terminal 2 — ML service**
```bash
cd ml-service
python -m venv venv
venv\Scripts\activate          # Windows      (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Terminal 3 — Frontend**
```bash
cd client
npm install
npm run dev            # http://localhost:5173
```
Open **http://localhost:5173**. The first page is Login / Register, and the app opens after login,
so **MongoDB + the backend must be running**. Once logged in, the session is remembered on that device.

### Optional heavy ML parts
```bash
# Sound alerts (YAMNet + ESC-50 fine-tuning) — large download (TensorFlow)
pip install -r requirements-sound.txt
# Message assistant with the pretrained T5 grammar model — large download (PyTorch, ~1 GB model)
pip install -r requirements-text.txt
```
Without these the sound page shows a clear message, and the message assistant uses its rule-based mode.
To disable T5 even when installed: set environment variable `USE_T5=0`.

## 3. Train the ML models

### Gesture classifier (objective 3)
Gestures can use **one hand or both hands**. In *Collect samples* choose "Hands used" (1 or 2) before recording. The same recognizer also works inside the **video call** (button "Gesture to speech"): recognized words are sent as spoken chat messages.
**Vocabulary:** the model only knows the words you record. *Collect samples → Guided recording* lets you tick 40+ conversation words (greetings, needs, questions, feelings...), choose a hand shape for each, and records them one by one. Record the `NOTHING` class too (resting hand). In *Recognize*, **Make a sentence & speak** turns the words into a sentence and the **captions** card shows what the other person says.
If you trained a model before two-hand support was added, train again (old one-hand samples are reused automatically).

1. Open **Gestures → Start camera → Collect samples** tab.
2. Choose a gesture (HELLO, YES, NO, HELP, THANK YOU or a new name), press **Record**, hold the gesture for 4 seconds.
   Record each gesture 3–5 times (≥ 10 samples per gesture is required, 100+ is better).
3. Optional **Personal calibration**: record again with the box ticked — those samples get double weight.
4. Open **Train & evaluate** tab → **Train model now** (or run `python scripts/train_gesture.py`).
   It trains Random Forest and SVM on an 80/20 split, keeps the better one and shows
   **accuracy, precision, recall, F1 and the confusion matrix** (also saved in `ml-service/models/`).
5. In **Recognize** a word appears only when the model confidence ≥ 70 % (`GESTURE_CONF`) and the same prediction is stable for 5 of the last 8 frames (prediction smoothing).

Before you train, the app uses simple finger-rule *demo* logic and labels it `heuristic-demo`. Report only the trained model in your project results.

### Sound classifier (objective 5)
```bash
cd ml-service
python scripts/train_sound.py
```
Downloads ESC-50, extracts YAMNet embeddings for siren, crying_baby, clock_alarm, door_wood_knock (+ "other"),
trains on folds 1–4, tests on fold 5, and prints metrics for the **fine-tuned classifier vs the pretrained YAMNet labels**
(`ml-service/models/sound_metrics.json`). ESC-50 has no doorbell class, so doorbell detection comes from the pretrained model only.

## 4. Synopsis → feature map
| Synopsis objective | Where it is |
|---|---|
| 1. Browser-based, no hardware | Whole app (PWA) |
| 2. TTS + quick phrases + live STT, English/Hindi | `client/src/pages/Speak.jsx`, `Captions.jsx`, `lib/speech.js`, `lib/phrases.js` |
| 3. Gesture classifier on MediaPipe landmarks | `client/src/pages/Gestures.jsx`, `ml-service/app/gesture.py` |
| 4. WebRTC + Socket.IO video call, chat, captions, TTS messages | `client/src/pages/VideoCall.jsx`, `server/src/socket.js` |
| 5. Sound detection (YAMNet + ESC-50 fine-tune), visual + vibration alerts | `client/src/pages/SoundAlerts.jsx`, `ml-service/app/sound.py`, `scripts/train_sound.py` |
| 6. SOS, phrase cards, Hospital/Classroom mode, message assistant | `SOS.jsx`, `Cards.jsx`, `Hospital.jsx`, `Classroom.jsx`, `Assistant.jsx`, `ml-service/app/assistant.py` |
| 7. Efficiency: favourites, PWA offline, smoothing + calibration, sensitivity/cooldown, low-bandwidth call, medical card | `lib/usage.js`, `public/sw.js`, `Gestures.jsx`, `SoundAlerts.jsx`, `VideoCall.jsx` (modes), `Medical.jsx` |
| 8. Metrics + privacy | `gesture.train()`, `train_sound.py`; JWT + bcrypt, video stays in the browser, only landmarks/audio go to *your own* ML server |

## 5. How video calling works
Open `/call` in two browser windows (or two devices), use the same **room code**. Modes: *Normal*, *Low bandwidth*
(320×240, 15 fps, ~150 kbps cap) and *Text only* (chat + captions, no media). Your own speech is captioned
on your device and sent to the other person; **Send & speak** makes the other device read your message aloud.
STUN is used by default. For strict networks set `VITE_TURN_URL`, `VITE_TURN_USER`, `VITE_TURN_PASS` in `client/.env`.

## 6. Production build / installable app
```bash
cd client && npm run build && npm run preview     # service worker + install prompt work in the build
```
Phones need **HTTPS** for camera/microphone/location (localhost is exempt on the same computer).

## 7. Honest limitations (also stated in the app)
- Recognizes **only the gestures you train**; it is not a sign-language translator.
- Sound detection can make mistakes; do not use it as the only safety alert.
- SOS messages are **simulated** (stored in MongoDB, not sent) until you connect an SMS provider in `server/src/routes/sos.js`.
- Gesture metrics come from samples of the same people/sessions, so accuracy with new users can be lower. Report what you measure.
- Web Speech API quality/Hindi support depends on the browser; speech-to-text usually needs internet.
- First run needs internet once to download the MediaPipe hand model, YAMNet and (optionally) T5.

## 8. Troubleshooting
| Problem | Fix |
|---|---|
| `Cannot reach the server` | Start backend (port 5000) / ML service (port 8000); check `client/.env` URLs |
| `MongoDB connection error` | Start MongoDB or `docker compose up -d`; check `MONGO_URI` in `server/.env` |
| Captions do nothing | Use Chrome/Edge, allow the microphone |
| Sound page says "Sound model not installed" | `pip install -r requirements-sound.txt` in the ML venv |
| Camera starts but no hand | Good light, hand 30–60 cm away, plain background |
| Video call stays on "Connecting" | Try the same Wi-Fi first; add a TURN server for different networks |

Change `JWT_SECRET` in `server/.env` before deploying anywhere public.
