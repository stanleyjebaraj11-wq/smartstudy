# 🎓 StudyGuard AI — Setup Guide
## AI-Powered Smart Study Monitoring System

---

## 📁 Project Structure

```
smartstudy/
├── backend/
│   ├── app.py                    ← Flask API server (run this)
│   ├── requirements.txt
│   └── modules/
│       ├── sensor_layer.py       ← Module 1: IoT sensors
│       ├── vision_engine.py      ← Module 2: AI face/eye tracking
│       ├── environment_engine.py ← Module 3: Noise + activity
│       ├── focus_calculator.py   ← Module 4: Focus score
│       ├── alert_system.py       ← Module 5: WhatsApp alerts
│       └── firebase_service.py  ← Module 6: Data storage
└── frontend/
    └── src/pages/
        ├── Dashboard.jsx         ← Main live score page
        ├── LiveMonitoring.jsx    ← Camera feed + sensors
        └── Reports.jsx           ← Daily report page
```

---

## ⚡ STEP 1: Backend Setup

```bash
# Go to backend folder
cd smartstudy/backend

# Install all Python packages
pip install -r requirements.txt

# If PyAudio fails on Windows, run this instead:
pip install pipwin
pipwin install pyaudio

# If PyAudio fails on Linux:
sudo apt-get install portaudio19-dev python3-pyaudio
pip install pyaudio
```

---

## ⚙️ STEP 2: Configure API Keys (Optional)

### Twilio WhatsApp Alerts:
1. Go to https://www.twilio.com/try-twilio (free account)
2. Get your Account SID and Auth Token
3. Open `modules/alert_system.py`
4. Replace:
   ```python
   TWILIO_ACCOUNT_SID = "ACxxxxxxxxxxxx"
   TWILIO_AUTH_TOKEN  = "your_token_here"
   YOUR_WHATSAPP_NUMBER = "whatsapp:+91XXXXXXXXXX"
   ```
5. Join Twilio WhatsApp sandbox by texting "join <word>" to +1 415 523 8886

### Firebase (Optional):
1. Go to https://console.firebase.google.com
2. Create project → Firestore Database
3. Settings → Service Accounts → Generate new private key
4. Save as `backend/firebase_key.json`
5. If skipped, data saves to local `study_sessions.json` ✅

---

## 🚀 STEP 3: Run the Backend

```bash
cd smartstudy/backend
python app.py
```

You should see:
```
==================================================
  StudyGuard AI — Backend Starting
==================================================
[OK] Camera sensor (IoT Node 1) initialized.
[OK] Microphone sensor (IoT Node 2) initialized.
[OK] AI Vision Engine (MediaPipe) initialized.
[OK] IoT Sensor Layer running.
[OK] AI processing pipeline started.
[OK] Flask server starting on http://localhost:5000
```

Test it: Open http://localhost:5000/api/status in browser ✅

---

## 🌐 STEP 4: Connect React Frontend

Copy the JSX files to your existing React project:
```
frontend_templates/Dashboard.jsx     → frontend/src/pages/Dashboard.jsx
frontend_templates/LiveMonitoring.jsx → frontend/src/pages/LiveMonitoring.jsx
frontend_templates/Reports.jsx        → frontend/src/pages/Reports.jsx
```

Install recharts if not already:
```bash
cd frontend
npm install recharts
npm run dev
```

Open: http://localhost:5173 ✅

---

## 🧪 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/live` | GET | Live focus score + all sensor data |
| `/api/history` | GET | Last 60 readings for charts |
| `/api/summary` | GET | Today's summary for Reports |
| `/api/session/reset` | POST | Reset session timer |
| `/api/status` | GET | System health check |

---

## 📊 Focus Score Formula

```
Score = (Face Present × 25%) +
        (Eyes Open × 20%) +
        (Head Focused × 20%) +
        (Brightness × 10%) +
        (Noise Score × 15%) +
        (Activity × 10%)
```

---

## 🔧 Troubleshooting

**Webcam not working:**
- Check another app is not using it
- Try `cv2.VideoCapture(1)` instead of `0` in sensor_layer.py

**MediaPipe install fails:**
```bash
pip install mediapipe --no-cache-dir
```

**PyAudio fails on Windows:**
```bash
pip install pipwin && pipwin install pyaudio
```

**CORS error in React:**
- Make sure Flask backend is running on port 5000
- flask-cors is installed

---

## 📝 Report Writing Tips

In your academic report, refer to:
- Webcam → "Software-Simulated Camera IoT Node"
- Microphone → "Software-Simulated Sound Sensor IoT Node"  
- CPU/Battery API → "Software-Simulated Power & Activity IoT Node"
- Webcam brightness → "Ambient Light Sensor Simulation via Computer Vision"
- MediaPipe → "AI Vision Processing Engine"

This is a legitimate IoT prototyping approach used in academic research globally ✅
