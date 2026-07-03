from typing import List, Optional, Dict
from pydantic import BaseModel, Field


class SuccessResp(BaseModel):
    success: bool = True


class ErrorResp(BaseModel):
    success: bool = False
    error: str


class LoginReq(BaseModel):
    username: str
    password: str


class RegisterReq(BaseModel):
    username: str
    email: Optional[str] = ""
    password: str


class AuthResp(BaseModel):
    success: bool = True
    token: str
    username: str
    role: str = "user"


class FaceBBox(BaseModel):
    x1: int; y1: int; x2: int; y2: int
    confidence: float


class FaceLandmark(BaseModel):
    points: List[List[float]]


class FaceDetectResp(BaseModel):
    success: bool = True
    face_count: int
    faces: List[Dict] = []
    image_width: int
    image_height: int


class FaceAlignResp(BaseModel):
    success: bool = True
    aligned_image_url: str
    face_count: int


class FaceAnalyzeResp(BaseModel):
    success: bool = True
    face_count: int
    faces: List[Dict] = []
    raw_image_url: str


class FaceExtractResp(BaseModel):
    success: bool = True
    face_count: int
    embeddings: List[List[float]] = []


class FaceCompareResp(BaseModel):
    success: bool = True
    similarity: float
    distance: float
    is_match: bool


class FaceRegisterResp(BaseModel):
    success: bool = True
    message: str
    database_count: int


class FaceSearchResp(BaseModel):
    success: bool = True
    results: List[Dict] = []


class FaceBatchResp(BaseModel):
    success: bool = True
    results: List[Dict] = []


class DatabaseListResp(BaseModel):
    success: bool = True
    count: int
    items: List[Dict] = []


class VoiceSynthReq(BaseModel):
    text: str = Field(..., description="要合成的文字内容")
    speaker_id: str = "default"
    speed: float = 1.0
    pitch: float = 0.0


class VoiceSynthResp(BaseModel):
    success: bool = True
    audio_url: str
    duration_seconds: float
    sample_rate: int = 24000


class VoiceCloneResp(BaseModel):
    success: bool = True
    speaker_id: str
    message: str


class OCRBlock(BaseModel):
    text: str
    bbox: List[List[float]]
    confidence: float


class OCRResp(BaseModel):
    success: bool = True
    text: str
    blocks: List[OCRBlock] = []
    language: str = "zh"


class SentimentReq(BaseModel):
    text: str


class SentimentResp(BaseModel):
    success: bool = True
    label: str
    scores: Dict[str, float]
    confidence: float