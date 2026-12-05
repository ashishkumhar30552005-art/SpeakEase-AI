"""Message assistant: starts rule-based, improved by an optional pretrained T5 grammar model.
Everything runs on our own server, so the user's text is never sent to outside services."""
import os
import re

ABBR = {
    "pls": "please", "plz": "please", "thx": "thanks", "u": "you", "ur": "your", "r": "are",
    "wanna": "want to", "gonna": "going to", "hlp": "help", "dr": "doctor", "doc": "doctor",
    "hosp": "hospital", "med": "medicine", "meds": "medicines", "wtr": "water", "tmrw": "tomorrow",
    "im": "I am", "dont": "don't", "cant": "can't", "wont": "won't", "ive": "I have", "idk": "I don't know",
}
NEEDS = {"water", "food", "medicine", "medicines", "doctor", "nurse", "help", "ambulance", "rest",
         "pen", "paper", "interpreter", "money", "phone", "charger", "police"}
COUNTABLE = {"doctor", "nurse", "ambulance", "pen", "interpreter", "charger", "phone"}
TOILET = {"toilet", "washroom", "restroom", "bathroom"}
QWORDS = {"where", "what", "when", "why", "how", "who", "which", "can", "could", "do", "does", "is", "are", "will",
          "would", "may", "should"}
STARTERS = QWORDS | {"i", "you", "please", "my", "we", "he", "she", "it", "the", "a", "an", "this", "that", "no", "yes"}


def rule_based(text: str) -> str:
    words = re.findall(r"[\w']+", text.lower())
    if not words:
        return text.strip()
    out = []
    for w in words:
        out.extend(ABBR.get(w, w).split())
    words = out

    # one to three keywords, e.g. "water" / "doctor pls" -> a complete sentence
    content = [w for w in words if w not in {"please", "thanks"}]
    if 1 <= len(content) <= 3 and content[0] not in STARTERS:
        if len(content) == 1 and content[0] in TOILET:
            sentence = "I need to use the " + content[0]
        elif len(content) == 1 and content[0] == "help":
            sentence = "I need help"
        elif any(w in NEEDS for w in content):
            item = " ".join(content)
            sentence = "I need " + ("a " if content[-1] in COUNTABLE and len(content) == 1 else "") + item
        else:
            sentence = " ".join(words)
    else:
        sentence = " ".join(words)

    sentence = re.sub(r"\bi\b", "I", sentence)
    sentence = re.sub(r"\bi'm\b", "I'm", sentence)
    sentence = sentence[0].upper() + sentence[1:]
    sentence = re.sub(r"\bplease\b", "please", sentence) if not sentence.lower().startswith("please") else sentence
    is_question = words[0] in QWORDS or text.strip().endswith("?")
    return sentence + ("?" if is_question else ".")


_t5 = {"pipe": None, "error": None, "tried": False}


def _t5_pipeline():
    mode = os.getenv("USE_T5", "auto").lower()
    if mode in ("0", "false", "off", "no"):
        return None
    if not _t5["tried"]:
        _t5["tried"] = True
        try:
            from transformers import pipeline
            _t5["pipe"] = pipeline("text2text-generation", model=os.getenv("T5_MODEL", "vennify/t5-base-grammar-correction"))
        except Exception as e:  # transformers not installed / no internet for first download
            _t5["error"] = str(e)[:200]
    return _t5["pipe"]


def improve(text: str) -> dict:
    text = text.strip()[:500]
    base = rule_based(text)
    pipe = _t5_pipeline()
    if pipe is not None:
        try:
            gen = pipe("grammar: " + base, max_new_tokens=64, num_beams=4)[0]["generated_text"].strip()
            if gen and len(gen) <= 3 * len(base) + 20:
                return {"original": text, "improved": gen, "rules": base, "method": "t5+rules"}
        except Exception as e:
            _t5["error"] = str(e)[:200]
    return {"original": text, "improved": base, "rules": base, "method": "rules"}
