"""Train the gesture classifier from data/gesture_samples.csv and print evaluation results.
Usage (from ml-service/):  python scripts/train_gesture.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import gesture  # noqa: E402

m = gesture.train()
print("Best model:", m["best_model"], "| train:", m["n_train"], "test:", m["n_test"])
for name, s in m["scores"].items():
    print(f"  {name:12s} acc={s['accuracy']:.3f} precision={s['precision']:.3f} recall={s['recall']:.3f} f1={s['f1']:.3f}")
print("Labels:", m["labels"])
print("Confusion matrix (rows=actual, cols=predicted):")
for lab, row in zip(m["labels"], m["confusion_matrix"]):
    print(f"  {lab:10s}", row)
print("Saved:", gesture.MODEL_PATH, "and", gesture.METRICS_PATH)
