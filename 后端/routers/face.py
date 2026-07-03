"""
人脸识别路由 — 调用 services/face_service.py 中基于 InsightFace 的真实推理
"""
from fastapi import APIRouter, UploadFile, File, Form

from services import face_service

router = APIRouter()


@router.post("/detect")
async def face_detect(image: UploadFile = File(...)):
    """人脸检测：返回检测框、关键点、置信度"""
    img_bytes = await image.read()
    return await face_service.detect_faces(img_bytes)


@router.post("/align")
async def face_align(image: UploadFile = File(...)):
    """人脸对齐：返回标准化（112×112）的人脸图像"""
    img_bytes = await image.read()
    return await face_service.align_face(img_bytes)


@router.post("/analyze")
async def face_analyze(image: UploadFile = File(...)):
    """综合分析：检测 + 对齐 + 年龄性别 + 特征向量"""
    img_bytes = await image.read()
    return await face_service.analyze_face(img_bytes)


@router.post("/extract")
async def face_extract(image: UploadFile = File(...)):
    """特征向量提取：返回图像中所有人脸的 512 维向量"""
    img_bytes = await image.read()
    return await face_service.extract_embedding(img_bytes)


@router.post("/compare")
async def face_compare(image1: UploadFile = File(...), image2: UploadFile = File(...)):
    """两张图像中人脸进行比对，返回最高相似度"""
    img1 = await image1.read()
    img2 = await image2.read()
    return await face_service.compare_faces(img1, img2)


@router.post("/register")
async def face_register(image: UploadFile = File(...), name: str = Form(...)):
    """人脸注册：将图像中置信度最高的人脸的特征向量注册到人脸库"""
    img_bytes = await image.read()
    return await face_service.register_face(img_bytes, name)


@router.post("/search")
async def face_search(image: UploadFile = File(...), top_k: int = Form(5)):
    """人脸识别：在人脸库中搜索最相似的 top_k 个人脸"""
    img_bytes = await image.read()
    return await face_service.search_face(img_bytes, top_k=top_k)


@router.post("/batch")
async def face_batch(images: list[UploadFile] = File(...)):
    """批量人脸处理：对每张图进行检测，并在人脸库非空时做库内搜索"""
    img_batch = [await img.read() for img in images]
    return await face_service.batch_process(img_batch)