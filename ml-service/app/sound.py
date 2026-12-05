"""Sound alerts: pretrained YAMNet (AudioSet) + a small classifier fine-tuned on ESC-50 embeddings."""
import base64
import csv
import json
import os
from pathlib import Path

import numpy as np

BASE = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE / "models"
CLF_PATH = MODEL_DIR / "sound_clf.joblib"
SAMPLE_RATE = 16000
MIN_SAMPLES = 15600  # 0.975 s, YAMNet's minimum window

# alert type -> AudioSet class names (YAMNet labels)
ALERT_LABELS = {
    "doorbell": ["Doorbell", "Ding-dong"],
    "door_knock": ["Knock"],
    "alarm": ["Alarm", "Alarm clock", "Smoke detector, smoke alarm", "Fire alarm"],
    "siren": ["Siren", "Civil defense siren", "Emergency vehicle", "Police car (siren)",
              "Ambulance (siren)", "Fire engine, fire truck (siren)"],
    "baby_crying": ["Baby cry, infant cry", "Crying, sobbing"],
}
# ESC-50 class -> alert type (ESC-50 has no doorbell class)
ESC_TO_ALERT = {"siren": "siren", "crying_baby": "baby_crying", "clock_alarm": "alarm", "door_wood_knock": "door_knock"}

_state = {"model": None, "names": None, "idx": None, "clf": None, "clf_mtime": None}


def load_yamnet():
    if _state["model"] is None:
        import tensorflow as tf
        import tensorflow_hub as hub
        model = hub.load("https://tfhub.dev/google/yamnet/1")  # downloaded once, then cached
        with tf.io.gfile.GFile(model.class_map_path().numpy().decode("utf-8")) as f:
            names = [row["display_name"] for row in csv.DictReader(f)]
        _state.update(model=model, names=names)
        _state["idx"] = {t: [names.index(n) for n in ns if n in names] for t, ns in ALERT_LABELS.items()}
    return _state["model"], _state["names"], _state["idx"]


def run_yamnet(waveform: np.ndarray):
    import tensorflow as tf
    model, _, _ = load_yamnet()
    scores, emb, _ = model(tf.constant(waveform.astype(np.float32)))
    return scores.numpy(), emb.numpy()


def _load_clf():
    if not CLF_PATH.exists():
        return None
    m = CLF_PATH.stat().st_mtime
    if _state["clf_mtime"] != m:
        import joblib
        _state["clf"] = joblib.load(CLF_PATH)
        _state["clf_mtime"] = m
    return _state["clf"]


def decode_pcm16(b64: str) -> np.ndarray:
    raw = base64.b64decode(b64)
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def predict(audio_b64: str, sensitivity: float = 0.5) -> dict:
    wav = decode_pcm16(audio_b64)
    rms = float(np.sqrt(np.mean(wav ** 2))) if len(wav) else 0.0
    if rms < 0.004:  # near silence: skip the model
        return {"alerts": [], "top": [], "finetuned": [], "rms": rms, "silent": True}
    if len(wav) < MIN_SAMPLES:
        wav = np.pad(wav, (0, MIN_SAMPLES - len(wav)))

    sensitivity = float(np.clip(sensitivity, 0, 1))
    threshold = 0.7 - 0.5 * sensitivity  # higher sensitivity -> lower threshold
    scores, emb = run_yamnet(wav)
    _, names, idx = load_yamnet()
    mean_scores = scores.mean(axis=0)
    max_scores = scores.max(axis=0)

    alerts = []
    for t, ids in idx.items():
        if ids:
            s = float(max(0.5 * mean_scores[i] + 0.5 * max_scores[i] for i in ids))
            if s >= threshold:
                alerts.append({"type": t, "score": s, "source": "pretrained"})

    top_ids = np.argsort(mean_scores)[::-1][:3]
    top = [{"label": names[i], "score": float(mean_scores[i])} for i in top_ids]

    fine = []
    bundle = _load_clf()
    if bundle is not None:
        proba = bundle["model"].predict_proba(emb.mean(axis=0, keepdims=True))[0]
        for cls, p in zip(bundle["model"].classes_, proba):
            if cls != "other" and p >= min(0.95, threshold + 0.2):
                fine.append({"type": cls, "score": float(p), "source": "finetuned"})
                alerts.append({"type": cls, "score": float(p), "source": "finetuned"})
    return {"alerts": alerts, "top": top, "finetuned": fine, "rms": rms, "silent": False}


def model_status():
    m = None
    p = MODEL_DIR / "sound_metrics.json"
    if p.exists():
        m = json.loads(p.read_text())
    return {"finetuned_available": CLF_PATH.exists(), "metrics": m}
