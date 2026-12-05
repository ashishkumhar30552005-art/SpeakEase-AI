"""Hand-gesture recognition on MediaPipe hand landmarks. Supports ONE or TWO hands.

The browser (MediaPipe Tasks Vision) extracts landmarks (21 points x 3 = 63 values per hand)
and sends them here. For each sample we build a fixed 130-value feature vector:
    [has_hand_1, has_hand_2] + normalized hand 1 (63) + normalized hand 2 (63) + offset between wrists (2)
Hands are ordered by wrist x position, so a gesture does not depend on which hand MediaPipe calls "left".
A word is shown only when the trained classifier (Random Forest / SVM) is confident.
"""
import csv
import json
import os
import threading
from collections import Counter
from pathlib import Path

import numpy as np

BASE = Path(__file__).resolve().parent.parent
DATA_DIR = BASE / "data"
MODEL_DIR = BASE / "models"
OLD_CSV = DATA_DIR / "gesture_samples.csv"          # version 1 (single hand) - still used for training
SAMPLES_CSV = DATA_DIR / "gesture_samples_v2.csv"   # version 2 (one or two hands)
MODEL_PATH = MODEL_DIR / "gesture_model.joblib"
METRICS_PATH = MODEL_DIR / "gesture_metrics.json"
CM_PNG = MODEL_DIR / "gesture_confusion_matrix.png"

CONF_THRESHOLD = float(os.getenv("GESTURE_CONF", "0.70"))
DEFAULT_LABELS = ["HELLO", "YES", "NO", "HELP", "THANK YOU"]
MIN_PER_CLASS = 10
MODEL_VERSION = 2
OLD_COLS = [f"f{i}" for i in range(63)]
A_COLS = [f"a{i}" for i in range(63)]
B_COLS = [f"b{i}" for i in range(63)]

_lock = threading.Lock()
_cache = {"mtime": None, "bundle": None}


# --------------------------------------------------------------------------- features
def normalize(landmarks) -> np.ndarray:
    """One hand: wrist becomes the origin, scaled by the largest 2D distance."""
    a = np.asarray(landmarks, dtype=np.float32).reshape(21, 3)
    a = a - a[0]
    scale = float(np.linalg.norm(a[:, :2], axis=1).max())
    if scale < 1e-6:
        scale = 1.0
    return (a / scale).reshape(-1)


def _hand_size(h) -> float:
    a = np.asarray(h, dtype=np.float32).reshape(21, 3)
    return max(float(np.linalg.norm((a - a[0])[:, :2], axis=1).max()), 1e-6)


def order_hands(hands):
    clean = [[float(v) for v in h] for h in hands if len(h) == 63]
    return sorted(clean, key=lambda h: h[0])[:2]  # left-most wrist first


def hands_to_features(hands) -> np.ndarray:
    hands = order_hands(hands)
    f = np.zeros(130, dtype=np.float32)
    for i, h in enumerate(hands):
        f[i] = 1.0
        f[2 + 63 * i: 2 + 63 * (i + 1)] = normalize(h)
    if len(hands) == 2:
        a = np.asarray(hands[0], dtype=np.float32).reshape(21, 3)
        b = np.asarray(hands[1], dtype=np.float32).reshape(21, 3)
        scale = max(_hand_size(hands[0]), _hand_size(hands[1]))
        f[128:130] = (b[0, :2] - a[0, :2]) / scale  # where hand 2 is relative to hand 1
    return f


def _as_hands(sample):
    """A sample is either 63 floats (one hand, old format) or a list of hands."""
    if len(sample) == 63 and not isinstance(sample[0], (list, tuple)):
        return [list(sample)]
    return [list(h) for h in sample if len(h) == 63]


# ---------------------------------------------------------------------------- samples
def save_samples(label: str, samples, personal: bool = False) -> int:
    label = label.strip().upper()
    if not label:
        raise ValueError("label required")
    DATA_DIR.mkdir(exist_ok=True)
    rows = []
    for s in samples:
        hands = order_hands(_as_hands(s))
        if not hands:
            continue
        a = hands[0]
        b = hands[1] if len(hands) == 2 else [0.0] * 63
        rows.append([label, "personal" if personal else "base", len(hands)]
                    + [round(v, 5) for v in a] + [round(v, 5) for v in b])
    with _lock:
        new_file = not SAMPLES_CSV.exists()
        with open(SAMPLES_CSV, "a", newline="") as f:
            w = csv.writer(f)
            if new_file:
                w.writerow(["label", "source", "n_hands"] + A_COLS + B_COLS)
            w.writerows(rows)
    return len(rows)


def _iter_rows():
    """Yield (label, source, hands) from the new file and from the old single-hand file."""
    if SAMPLES_CSV.exists():
        with open(SAMPLES_CSV, newline="") as f:
            for r in csv.DictReader(f):
                hands = [[float(r[c]) for c in A_COLS]]
                if int(r["n_hands"]) >= 2:
                    hands.append([float(r[c]) for c in B_COLS])
                yield r["label"], r["source"], hands
    if OLD_CSV.exists():
        with open(OLD_CSV, newline="") as f:
            for r in csv.DictReader(f):
                yield r["label"], r["source"], [[float(r[c]) for c in OLD_COLS]]


def sample_stats() -> dict:
    stats = {}
    for label, source, hands in _iter_rows():
        d = stats.setdefault(label, {"total": 0, "personal": 0, "two_hand": 0})
        d["total"] += 1
        d["personal"] += source == "personal"
        d["two_hand"] += len(hands) == 2
    return stats


# ----------------------------------------------------------------------------- train
def train(test_size: float = 0.2) -> dict:
    """Train RandomForest and SVM, keep the better one (by macro F1 on the held-out test set)."""
    import joblib
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.metrics import (accuracy_score, classification_report, confusion_matrix,
                                 precision_recall_fscore_support)
    from sklearn.model_selection import train_test_split
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.svm import SVC

    rows = list(_iter_rows())
    if not rows:
        raise ValueError("No samples collected yet. Use the 'Collect samples' tab first.")
    counts = Counter(r[0] for r in rows)
    if len(counts) < 2:
        raise ValueError("Collect samples for at least 2 different gestures.")
    if min(counts.values()) < MIN_PER_CLASS:
        raise ValueError(f"Each gesture needs at least {MIN_PER_CLASS} samples. Current counts: {dict(counts)}")

    X = np.vstack([hands_to_features(r[2]) for r in rows])
    y = np.array([r[0] for r in rows])
    w = np.array([2.0 if r[1] == "personal" else 1.0 for r in rows])  # personal calibration counts more

    X_tr, X_te, y_tr, y_te, w_tr, _ = train_test_split(
        X, y, w, test_size=test_size, random_state=42, stratify=y
    )
    candidates = {
        "RandomForest": RandomForestClassifier(n_estimators=200, random_state=42),
        "SVM": make_pipeline(StandardScaler(), SVC(kernel="rbf", C=5, probability=True, random_state=42)),
    }
    results, best_name, best_f1, best_pred = {}, None, -1, None
    labels = sorted(set(y))
    for name, model in candidates.items():
        if name == "SVM":
            model.fit(X_tr, y_tr, svc__sample_weight=w_tr)
        else:
            model.fit(X_tr, y_tr, sample_weight=w_tr)
        pred = model.predict(X_te)
        p, r, f1, _ = precision_recall_fscore_support(y_te, pred, average="macro", zero_division=0)
        results[name] = {"accuracy": float(accuracy_score(y_te, pred)),
                         "precision": float(p), "recall": float(r), "f1": float(f1)}
        if f1 > best_f1:
            best_name, best_f1, best_pred = name, f1, pred

    cm = confusion_matrix(y_te, best_pred, labels=labels)
    metrics = {
        "best_model": best_name,
        "labels": labels,
        "n_train": int(len(y_tr)), "n_test": int(len(y_te)),
        "n_two_hand_samples": int(sum(len(r[2]) == 2 for r in rows)),
        "scores": results,
        "confusion_matrix": cm.tolist(),
        "report": classification_report(y_te, best_pred, labels=labels, output_dict=True, zero_division=0),
        "note": "Measured on a random 80/20 split of the collected samples. Samples from one person/session "
                "are similar, so real-world accuracy with new users can be lower.",
    }
    MODEL_DIR.mkdir(exist_ok=True)
    final = candidates[best_name]  # final model: retrain the winning type on ALL data
    if best_name == "SVM":
        final.fit(X, y, svc__sample_weight=w)
    else:
        final.fit(X, y, sample_weight=w)
    joblib.dump({"model": final, "labels": labels, "name": best_name, "version": MODEL_VERSION}, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    _save_cm_png(cm, labels)
    _cache["mtime"] = None
    return metrics


def _save_cm_png(cm, labels):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        fig, ax = plt.subplots(figsize=(5, 4))
        ax.imshow(cm, cmap="Blues")
        ax.set_xticks(range(len(labels)), labels, rotation=45, ha="right")
        ax.set_yticks(range(len(labels)), labels)
        for i in range(len(labels)):
            for j in range(len(labels)):
                ax.text(j, i, int(cm[i, j]), ha="center", va="center")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
        ax.set_title("Gesture confusion matrix")
        fig.tight_layout()
        fig.savefig(CM_PNG, dpi=120)
        plt.close(fig)
    except Exception:  # plotting is optional
        pass


def last_metrics():
    return json.loads(METRICS_PATH.read_text()) if METRICS_PATH.exists() else None


# -------------------------------------------------------------------------- predict
def _load_bundle():
    if not MODEL_PATH.exists():
        return None
    mtime = MODEL_PATH.stat().st_mtime
    if _cache["mtime"] != mtime:
        import joblib
        b = joblib.load(MODEL_PATH)
        # a model trained before two-hand support has a different feature size: ask for retraining
        _cache["bundle"] = b if b.get("version") == MODEL_VERSION else None
        _cache["mtime"] = mtime
    return _cache["bundle"]


def model_ready() -> bool:
    return _load_bundle() is not None


def heuristic_predict(hands) -> dict:
    """DEMO fallback used only when no trained model exists yet (finger rules on the first hand)."""
    hands = order_hands(hands)
    a = np.asarray(hands[0], dtype=np.float32).reshape(21, 3)
    a = a - a[0]
    d = lambda i: float(np.linalg.norm(a[i, :2]))
    palm = max(d(9), 1e-6)
    fingers = {n: d(t) > d(p) * 1.15 for n, t, p in [("index", 8, 6), ("middle", 12, 10), ("ring", 16, 14), ("pinky", 20, 18)]}
    n_ext = sum(fingers.values())
    thumb_ext = float(np.linalg.norm(a[4, :2] - a[5, :2])) > 0.55 * palm
    thumb_up = thumb_ext and a[4, 1] < -0.5 * palm
    label = None
    if n_ext == 4 and thumb_ext:
        label = "HELLO"
    elif n_ext == 4:
        label = "THANK YOU"
    elif n_ext == 0 and thumb_up:
        label = "YES"
    elif n_ext == 0 and not thumb_ext:
        label = "NO"
    elif n_ext == 2 and fingers["index"] and fingers["middle"]:
        label = "HELP"
    return {"label": label, "confidence": 0.8 if label else 0.0, "accepted": label is not None,
            "source": "heuristic-demo", "n_hands": len(hands)}


def predict(hands) -> dict:
    hands = order_hands(hands)
    if not hands:
        raise ValueError("send 'hands': a list with 1 or 2 hands of 63 values (21 points x 3)")
    bundle = _load_bundle()
    if bundle is None:
        return heuristic_predict(hands)
    x = hands_to_features(hands).reshape(1, -1)
    proba = bundle["model"].predict_proba(x)[0]
    classes = bundle["model"].classes_
    order = np.argsort(proba)[::-1]
    conf = float(proba[order[0]])
    return {
        "label": str(classes[order[0]]),
        "confidence": conf,
        "accepted": conf >= CONF_THRESHOLD,  # a word is shown only when the model is confident
        "source": "model:" + bundle["name"],
        "n_hands": len(hands),
        "top": [{"label": str(classes[i]), "p": float(proba[i])} for i in order[:3]],
    }
