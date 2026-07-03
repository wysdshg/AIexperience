from fastapi import APIRouter, HTTPException
from schemas import SentimentReq, SentimentResp
from services import sentiment_service

router = APIRouter()


@router.post("/analyze", response_model=SentimentResp)
async def sentiment_analyze(req: SentimentReq):
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=400, detail="text 不能为空")
    result = await sentiment_service.analyze(req.text)
    return SentimentResp(**result)