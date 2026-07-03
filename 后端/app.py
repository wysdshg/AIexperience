from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import HOST, PORT, OUTPUT_DIR

from routers import auth, face, voice_synth, voice_clone, ocr, sentiment, database

app = FastAPI(
    title="AI 体验中心 - 后端 API",
    description="人脸识别 / 声音复刻 / 声音合成 / OCR / 情感分析 - 统一后端",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

app.mount("/outputs", StaticFiles(directory=str(OUTPUT_DIR)), name="outputs")

app.include_router(auth.router, prefix="/api/auth", tags=["认证"])
app.include_router(face.router, prefix="/api/face", tags=["人脸识别"])
app.include_router(voice_synth.router, prefix="/api/voice-synth", tags=["声音合成"])
app.include_router(voice_clone.router, prefix="/api/voice-clone", tags=["声音复刻"])
app.include_router(ocr.router, prefix="/api/ocr", tags=["OCR 文字识别"])
app.include_router(sentiment.router, prefix="/api/sentiment", tags=["情感分析"])
app.include_router(database.router, prefix="/api/database", tags=["人脸库管理"])


@app.get("/api/health", tags=["系统"])
def health():
    return {"success": True, "status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host=HOST, port=PORT, reload=True)