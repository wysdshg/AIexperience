import time
from typing import List, Dict
import io
from PIL import Image


async def recognize(img_bytes: bytes) -> dict:
    img = Image.open(io.BytesIO(img_bytes))
    w, h = img.size
    demo_lines = [
        "AI 体验中心",
        "这是图片文字识别（OCR）的示例输出",
        "真实模型会替换此文本。",
    ]
    blocks: List[Dict] = []
    full = []
    for i, line in enumerate(demo_lines):
        y1 = int(h * 0.2) + i * int(h * 0.15)
        y2 = y1 + int(h * 0.1)
        blocks.append({
            "text": line,
            "bbox": [[0, y1], [w, y1], [w, y2], [0, y2]],
            "confidence": 0.92,
        })
        full.append(line)
    return {
        "text": "\n".join(full),
        "blocks": blocks,
        "language": "zh",
    }