import time
from config import OUTPUT_DIR


async def synthesize(text: str, speaker_id: str = "default",
                     speed: float = 1.0, pitch: float = 0.0) -> dict:
    duration = max(0.5, len(text) * 0.18 / max(0.5, speed))
    fname = f"tts_{int(time.time()*1000)}.wav"
    out_file = OUTPUT_DIR / fname
    out_file.write_bytes(b"")
    return {
        "audio_url": f"/outputs/{fname}",
        "duration_seconds": round(duration, 2),
        "sample_rate": 24000,
    }