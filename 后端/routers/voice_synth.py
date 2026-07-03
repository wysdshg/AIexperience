from fastapi import APIRouter, HTTPException
from schemas import VoiceSynthReq, VoiceSynthResp
from services import voice_synth_service

router = APIRouter()


@router.post("/synthesize", response_model=VoiceSynthResp)
async def synthesize(req: VoiceSynthReq):
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=400, detail="text 不能为空")
    result = await voice_synth_service.synthesize(
        text=req.text, speaker_id=req.speaker_id,
        speed=req.speed, pitch=req.pitch,
    )
    return VoiceSynthResp(**result)