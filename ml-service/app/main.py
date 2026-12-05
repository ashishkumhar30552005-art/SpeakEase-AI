import os
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import assistant, gesture

app = FastAPI(title="SpeakEase AI - ML service", version="1.0.0")
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in origins], allow_methods=["*"], allow_headers=["*"])


class LandmarksIn(BaseModel):
    hands: list[list[float]] | None = None  # 1 or 2 hands, 63 values each
    landmarks: list[float] | None = None    # old single-hand format


class SamplesIn(BaseModel):
    label: str
    samples: list[Any]  # each sample = list of 1-2 hands (or 63 floats for one hand)
    personal: bool = False


class SoundIn(BaseModel):
    audio_b64: str  # 16 kHz mono PCM int16, base64
    sensitivity: float = 0.5


class TextIn(BaseModel):
    text: str


@app.get("/health")
def health():
    status = {"ok": True, "gesture_model_trained": gesture.model_ready()}
    try:
        from . import sound
        status["sound"] = sound.model_status()
    except Exception:
        status["sound"] = None
    return status


# ------------------------------------------------------------------ gestures
@app.post("/gesture/predict")
def gesture_predict(body: LandmarksIn):
    try:
        hands = body.hands or ([body.landmarks] if body.landmarks else [])
        return gesture.predict(hands)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/gesture/samples")
def gesture_samples(body: SamplesIn):
    try:
        n = gesture.save_samples(body.label, body.samples, body.personal)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"saved": n}


@app.get("/gesture/stats")
def gesture_stats():
    return {"stats": gesture.sample_stats(), "defaults": gesture.DEFAULT_LABELS,
            "trained": gesture.model_ready(), "threshold": gesture.CONF_THRESHOLD}


@app.post("/gesture/train")
def gesture_train():
    try:
        return gesture.train()
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/gesture/metrics")
def gesture_metrics():
    return gesture.last_metrics() or {}


# --------------------------------------------------------------------- sound
@app.post("/sound/predict")
def sound_predict(body: SoundIn):
    try:
        from . import sound
        return sound.predict(body.audio_b64, body.sensitivity)
    except ImportError:
        raise HTTPException(503, "Sound model not installed. Run: pip install -r requirements-sound.txt")
    except Exception as e:
        raise HTTPException(500, f"Sound model error: {e}")


@app.get("/sound/status")
def sound_status():
    try:
        from . import sound
        return sound.model_status()
    except ImportError:
        raise HTTPException(503, "Sound model not installed.")


# ----------------------------------------------------------------- assistant
@app.post("/assistant/improve")
def assistant_improve(body: TextIn):
    if not body.text.strip():
        raise HTTPException(400, "text required")
    return assistant.improve(body.text)
