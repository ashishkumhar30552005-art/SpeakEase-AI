"""Fine-tune a small classifier on YAMNet embeddings using the ESC-50 dataset and compare it
with the pretrained YAMNet labels. Folds 1-4 train, fold 5 tests.

Usage (from ml-service/):
    pip install -r requirements-sound.txt
    python scripts/train_sound.py                # downloads ESC-50 (~600 MB) if data/ESC-50-master is missing
"""
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import sound  # noqa: E402

import joblib  # noqa: E402
import pandas as pd  # noqa: E402
import soundfile as sf  # noqa: E402
from scipy.signal import resample_poly  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "data"
ESC_DIR = DATA / "ESC-50-master"
URL = "https://github.com/karolpiczak/ESC-50/archive/master.zip"
OTHER_CLIPS = 160  # clips from other classes used as the "other" class
rng = np.random.default_rng(42)

if not ESC_DIR.exists():
    print("Downloading ESC-50 ...")
    zpath = DATA / "esc50.zip"
    urllib.request.urlretrieve(URL, zpath)
    with zipfile.ZipFile(zpath) as z:
        z.extractall(DATA)
    zpath.unlink()

meta = pd.read_csv(ESC_DIR / "meta" / "esc50.csv")
target = meta[meta["category"].isin(sound.ESC_TO_ALERT)]
others = meta[~meta["category"].isin(sound.ESC_TO_ALERT)]
others = others.iloc[rng.permutation(len(others))[:OTHER_CLIPS]]
clips = pd.concat([target, others])


def load(fn):
    wav, sr = sf.read(ESC_DIR / "audio" / fn)
    if wav.ndim > 1:
        wav = wav.mean(axis=1)
    return resample_poly(wav, sound.SAMPLE_RATE, sr).astype(np.float32)


X, y, folds, pre_pred = [], [], [], []
print(f"Computing YAMNet embeddings for {len(clips)} clips ...")
sound.load_yamnet()
_, names, idx = sound.load_yamnet()
for i, row in enumerate(clips.itertuples()):
    scores, emb = sound.run_yamnet(load(row.filename))
    X.append(emb.mean(axis=0))
    y.append(sound.ESC_TO_ALERT.get(row.category, "other"))
    folds.append(row.fold)
    # pretrained baseline: best-scoring alert type among those ESC-50 can express
    best, best_s = "other", 0.3
    for t in ("siren", "baby_crying", "alarm", "door_knock"):
        s = max((scores.max(axis=0)[j] for j in idx[t]), default=0)
        if s > best_s:
            best, best_s = t, s
    pre_pred.append(best)
    if (i + 1) % 25 == 0:
        print(f"  {i + 1}/{len(clips)}")

X, y, folds, pre_pred = np.array(X), np.array(y), np.array(folds), np.array(pre_pred)
tr, te = folds != 5, folds == 5
clf = LogisticRegression(max_iter=2000, C=2.0).fit(X[tr], y[tr])
pred = clf.predict(X[te])
labels = sorted(set(y))


def summary(y_true, y_pred):
    p, r, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="macro", zero_division=0)
    return {"accuracy": float(accuracy_score(y_true, y_pred)), "precision": float(p), "recall": float(r), "f1": float(f1)}


metrics = {
    "labels": labels, "n_train": int(tr.sum()), "n_test": int(te.sum()),
    "finetuned": summary(y[te], pred),
    "pretrained_labels_baseline": summary(y[te], pre_pred[te]),
    "confusion_matrix_finetuned": confusion_matrix(y[te], pred, labels=labels).tolist(),
    "confusion_matrix_pretrained": confusion_matrix(y[te], pre_pred[te], labels=labels).tolist(),
    "note": "Train = ESC-50 folds 1-4, test = fold 5. ESC-50 has no doorbell class.",
}
joblib.dump({"model": LogisticRegression(max_iter=2000, C=2.0).fit(X, y)}, sound.CLF_PATH)
(sound.MODEL_DIR / "sound_metrics.json").write_text(json.dumps(metrics, indent=2))
print(json.dumps({k: metrics[k] for k in ("finetuned", "pretrained_labels_baseline")}, indent=2))
print("Labels:", labels)
print("Saved", sound.CLF_PATH)
