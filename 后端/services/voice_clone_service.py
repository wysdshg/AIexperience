import time
from pathlib import Path
from config import MODELS_DIR

_SPEAKERS_DIR = MODELS_DIR / "speakers"
_SPEAKERS_DIR.mkdir(parents=True, exist_ok=True)


async def create_speaker(speaker_name: str, audio_bytes: bytes) -> dict:
    speaker_id = f"spk_{int(time.time()*1000)}"
    pth = _SPEAKERS_DIR / f"{speaker_id}.pth"
    pth.write_bytes(audio_bytes[:1024])
    return {"speaker_id": speaker_id, "message": f"已创建说话人: {speaker_name}"}


async def list_speakers() -> list:
    ids = [p.stem for p in _SPEAKERS_DIR.glob("*.pth")]
    ids.append("default")
    return ids