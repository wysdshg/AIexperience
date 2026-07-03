from fastapi import APIRouter, UploadFile, File, HTTPException
from schemas import OCRResp
from services import ocr_service

router = APIRouter()


@router.post("/recognize", response_model=OCRResp)
async def ocr_recognize(image: UploadFile = File(...)):
    img_bytes = await image.read()
    if not img_bytes:
        raise HTTPException(status_code=400, detail="图片为空")
    result = await ocr_service.recognize(img_bytes)
    return OCRResp(**result)