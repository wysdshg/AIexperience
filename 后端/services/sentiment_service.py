import numpy as np


async def analyze(text: str) -> dict:
    positive_words = ["好", "喜欢", "爱", "棒", "不错", "满意", "精彩", "优秀"]
    negative_words = ["差", "糟糕", "讨厌", "失望", "垃圾", "不好", "问题", "失败"]
    pos = sum(text.count(w) for w in positive_words)
    neg = sum(text.count(w) for w in negative_words)

    raw_pos = 0.5 + 0.3 * pos - 0.25 * neg + float(np.random.uniform(-0.05, 0.05))
    raw_neg = 0.5 + 0.3 * neg - 0.25 * pos + float(np.random.uniform(-0.05, 0.05))
    raw_neu = 0.2
    total = raw_pos + raw_neu + raw_neg
    p_score, n_score, neg_score = raw_pos/total, raw_neu/total, raw_neg/total

    scores = {"positive": round(p_score, 4), "neutral": round(n_score, 4), "negative": round(neg_score, 4)}
    label = max(scores, key=scores.get)
    return {
        "label": label,
        "scores": scores,
        "confidence": round(scores[label], 4),
    }