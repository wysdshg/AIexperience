from fastapi import APIRouter, UploadFile, File, HTTPException
from schemas import VoiceCloneResp
from services import voice_clone_service

router = APIRouter()


@router.post("/create", response_model=VoiceCloneResp)
async def voice_clone_create(speaker_name: str, audio_sample: UploadFile = File(...)):
    audio_bytes = await audio_sample.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="音频样本为空")
    result = await voice_clone_service.create_speaker(speaker_name, audio_bytes)
    return VoiceCloneResp(**result)


@router.get("/speakers")
async def voice_clone_list():
    data = await voice_clone_service.list_speakers()
    return {"success": True, "speakers": data}