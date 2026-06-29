"""
Module 5: Alert System
Sends WhatsApp alerts via Twilio when focus drops below threshold.
Replace the placeholder credentials with real ones to activate.
"""

import time
import threading

# ── Twilio credentials (replace with your own) ──────────────────────────────
TWILIO_ACCOUNT_SID     = "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN      = "your_auth_token_here"
TWILIO_WHATSAPP_FROM   = "whatsapp:+14155238886"   # Twilio sandbox number
YOUR_WHATSAPP_NUMBER   = "whatsapp:+91XXXXXXXXXX"  # your number
# ────────────────────────────────────────────────────────────────────────────

LOW_FOCUS_THRESHOLD    = 40    # send alert below this score
ALERT_COOLDOWN_SECONDS = 300   # don't spam — wait 5 min between alerts

try:
    from twilio.rest import Client as TwilioClient
    _twilio_client = TwilioClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    TWILIO_ENABLED = True
except Exception:
    _twilio_client = None
    TWILIO_ENABLED = False


class AlertSystem:
    def __init__(self):
        self._last_alert_time = 0
        self._lock = threading.Lock()
        status = "enabled" if TWILIO_ENABLED else "disabled (check credentials/install)"
        print(f"[OK] Alert system initialised. Twilio WhatsApp: {status}")

    def _send_whatsapp(self, message: str) -> bool:
        if not TWILIO_ENABLED or _twilio_client is None:
            print(f"[ALERT-SIM] WhatsApp (not sent): {message}")
            return False
        try:
            _twilio_client.messages.create(
                body=message,
                from_=TWILIO_WHATSAPP_FROM,
                to=YOUR_WHATSAPP_NUMBER,
            )
            print(f"[ALERT] WhatsApp sent: {message}")
            return True
        except Exception as e:
            print(f"[ALERT-ERR] Twilio error: {e}")
            return False

    def check_and_alert(self, focus_score: float, session_minutes: float) -> dict:
        now = time.time()
        alert_sent = False
        message = ""

        with self._lock:
            cooldown_ok = (now - self._last_alert_time) >= ALERT_COOLDOWN_SECONDS

            if focus_score < LOW_FOCUS_THRESHOLD and cooldown_ok:
                message = (
                    f"📚 StudyGuard Alert!\n"
                    f"Focus score dropped to {focus_score:.0f}/100.\n"
                    f"Session time: {session_minutes:.0f} min.\n"
                    f"Please return to your studies! 💪"
                )
                sent = self._send_whatsapp(message)
                if sent:
                    self._last_alert_time = now
                    alert_sent = True

        return {
            "alert_sent": alert_sent,
            "message": message,
            "cooldown_remaining": max(
                0,
                int(ALERT_COOLDOWN_SECONDS - (now - self._last_alert_time))
            ),
        }
