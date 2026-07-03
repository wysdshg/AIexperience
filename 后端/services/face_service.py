"""
人脸识别服务 — 基于 InsightFace FaceAnalysis (buffalo_l)
从旧的 Flask 实现移植而来，保留核心推理逻辑：
  · 人脸检测      -> detect_faces()
  · 人脸对齐      -> align_face()
  · 综合分析（检测+对齐+年龄性别+特征向量）-> analyze_face()
  · 特征向量提取  -> extract_embedding()
  · 两张图比对     -> compare_faces()
  · 人脸库注册    -> register_face()
  · 人脸库搜索    -> search_face()
  · 批量处理      -> batch_process()
  · 人脸库列表/删除/清空 -> list_database() / delete_face() / clear_database()
"""
import io
import json
import time
import uuid
import base64
from typing import List, Dict, Optional, Tuple

import numpy as np
import cv2
from PIL import Image

from config import OUTPUT_DIR, DATA_DIR

# ===================== 全局配置（与旧实现保持一致） =====================
DET_SIZE = (640, 640)
CTX_ID = 0
THRESHOLD = 0.6
ALIGN_SIZE = 112

DB_FILE = DATA_DIR / "face_database.json"

# ===================== 模块级状态（懒加载单例） =====================
_face_model = None            # insightface.app.FaceAnalysis 实例
_face_database: Dict[str, np.ndarray] = {}   # name -> 512维特征向量


# ======================================================================
# 模型加载
# ======================================================================
def _load_insightface():
    """加载 InsightFace FaceAnalysis (buffalo_l)
    首次调用会打印日志并初始化；之后直接返回已加载的实例。"""
    global _face_model
    if _face_model is not None:
        return _face_model

    print("[InsightFace] 正在加载模型 (buffalo_l) ...")
    import insightface
    face_analysis = insightface.app.FaceAnalysis(
        name='buffalo_l',
        providers=['CPUExecutionProvider', 'CUDAExecutionProvider']
    )
    face_analysis.prepare(ctx_id=CTX_ID, det_size=DET_SIZE)
    _face_model = face_analysis
    print(f"[InsightFace] 模型加载成功 (det_size={DET_SIZE})")
    return _face_model


# ======================================================================
# 图像编解码 / 保存辅助
# ======================================================================
def _decode_image(img_bytes: bytes) -> Optional[np.ndarray]:
    """兼容多种格式的图像 → OpenCV BGR numpy array"""
    # 1) OpenCV imdecode（最快、最通用）
    try:
        np_arr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img is not None:
            return img
    except Exception as e:
        print(f"[WARN] OpenCV 解码失败: {e}")

    # 2) PIL 回退（处理 PNG/WebP/AVIF 等）
    try:
        pil_img = Image.open(io.BytesIO(img_bytes))
        if pil_img.mode != "RGB":
            pil_img = pil_img.convert("RGB")
        img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
        return img
    except Exception as e:
        print(f"[WARN] PIL 解码也失败: {e}")

    return None


def _save_to_outputs(img: np.ndarray, prefix: str = "face") -> str:
    """将 OpenCV 图像保存到 outputs/ 目录，返回供前端访问的 URL"""
    fname = f"{prefix}_{int(time.time() * 1000)}_{uuid.uuid4().hex[:6]}.jpg"
    out_path = OUTPUT_DIR / fname
    success, buffer = cv2.imencode(".jpg", img)
    if success:
        buffer.tofile(str(out_path))
    return f"/outputs/{fname}"


def _img_to_base64(img: np.ndarray) -> str:
    """将 OpenCV 图像编码为 JPEG 的 base64 字符串（不含前缀）"""
    success, buffer = cv2.imencode(".jpg", img)
    if not success:
        return ""
    return base64.b64encode(buffer.tobytes()).decode("ascii")


def _draw_faces(img: np.ndarray, faces: list) -> np.ndarray:
    """在图像上绘制检测框 + 关键点 + 标签"""
    result = img.copy()
    for i, face in enumerate(faces):
        bbox = face.bbox.astype(int).tolist()
        x1, y1, x2, y2 = bbox[0], bbox[1], bbox[2], bbox[3]

        # 检测框
        cv2.rectangle(result, (x1, y1), (x2, y2), (0, 255, 0), 2)

        # 关键点
        if hasattr(face, 'kps') and face.kps is not None:
            for point in face.kps.astype(int):
                cv2.circle(result, (int(point[0]), int(point[1])), 3, (0, 0, 255), -1)

        # 标签
        label = f"F{i}: {face.det_score:.2f}"
        cv2.putText(result, label, (x1, y1 - 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)
    return result


def _face_to_dict(face, index: int = 0) -> Dict:
    """将 InsightFace Face 对象转换为 JSON 可序列化的 dict"""
    bbox = face.bbox.astype(int).tolist()
    landmarks = face.kps.astype(int).tolist() if face.kps is not None else []

    info = {
        "index": index,
        "bbox": {
            "x1": bbox[0], "y1": bbox[1],
            "x2": bbox[2], "y2": bbox[3],
            "x": bbox[0], "y": bbox[1],
            "width": bbox[2] - bbox[0],
            "height": bbox[3] - bbox[1],
            "confidence": float(face.det_score),
        },
        "landmarks": landmarks,
        "landmarks_count": len(landmarks),
        "confidence": float(face.det_score),
    }

    if hasattr(face, 'age') and face.age is not None:
        info["age"] = int(face.age)
    if hasattr(face, 'gender') and face.gender is not None:
        info["gender"] = "female" if face.gender == 0 else "male"

    if hasattr(face, 'embedding') and face.embedding is not None:
        info["has_embedding"] = True
        info["embedding"] = face.embedding.tolist()
        info["embedding_length"] = len(face.embedding)
    else:
        info["has_embedding"] = False

    return info


# ======================================================================
# 人脸对齐
# ======================================================================
def _align_single(img: np.ndarray, face) -> Optional[np.ndarray]:
    """用 insightface.utils.face_align.norm_crop 对齐一张人脸；失败则回退裁剪。"""
    try:
        from insightface.utils.face_align import norm_crop
        aligned = norm_crop(img, face.kps, image_size=ALIGN_SIZE)
        return aligned
    except Exception:
        pass

    try:
        bbox = face.bbox.astype(int)
        x1, y1 = max(0, bbox[0]), max(0, bbox[1])
        x2, y2 = min(img.shape[1], bbox[2]), min(img.shape[0], bbox[3])
        cropped = img[y1:y2, x1:x2]
        if cropped.size == 0:
            return None
        return cv2.resize(cropped, (ALIGN_SIZE, ALIGN_SIZE))
    except Exception:
        return None


# ======================================================================
# 相似度计算
# ======================================================================
def _cosine_similarity(v1, v2) -> float:
    v1 = np.asarray(v1, dtype=np.float32)
    v2 = np.asarray(v2, dtype=np.float32)
    dot = float(np.dot(v1, v2))
    n1 = float(np.linalg.norm(v1))
    n2 = float(np.linalg.norm(v2))
    if n1 == 0 or n2 == 0:
        return 0.0
    return dot / (n1 * n2)


def _euclidean_distance(v1, v2) -> float:
    v1 = np.asarray(v1, dtype=np.float32)
    v2 = np.asarray(v2, dtype=np.float32)
    return float(np.linalg.norm(v1 - v2))


# ======================================================================
# 人脸库持久化
# ======================================================================
def _load_database() -> None:
    """从磁盘 JSON 加载人脸库"""
    global _face_database
    _face_database.clear()
    if not DB_FILE.exists():
        return
    try:
        data = json.loads(DB_FILE.read_text(encoding="utf-8"))
        for name, feat in data.get("database", {}).items():
            _face_database[name] = np.array(feat, dtype=np.float32)
        print(f"[InsightFace] 人脸库加载成功，共 {len(_face_database)} 人")
    except Exception as e:
        print(f"[WARN] 人脸库加载失败: {e}")


def _save_database() -> None:
    """将人脸库保存为 JSON"""
    try:
        payload = {
            "database": {
                k: v.tolist() if isinstance(v, np.ndarray) else list(v)
                for k, v in _face_database.items()
            },
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        }
        DB_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as e:
        print(f"[WARN] 人脸库保存失败: {e}")


def _ensure_db_loaded() -> None:
    """确保人脸库至少加载过一次（惰性加载）"""
    # 如果尚未加载过（字典为空），尝试从磁盘读取一次；之后就使用内存状态
    # 但要避免覆盖掉运行时刚注册的条目——所以仅在"从未加载过且磁盘文件存在时"加载
    global _face_database
    if len(_face_database) == 0 and DB_FILE.exists() and not getattr(
        _ensure_db_loaded, "_done", False
    ):
        _load_database()
        setattr(_ensure_db_loaded, "_done", True)


# ======================================================================
# 对外 API（由 routers/face.py 调用）
# ======================================================================

async def detect_faces(img_bytes: bytes) -> Dict:
    """人脸检测：返回检测框、关键点、置信度"""
    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "error": "图像解码失败", "count": 0, "faces": [], "face_count": 0}

    faces = model.get(img)
    result_img = _draw_faces(img, faces)
    output_url = _save_to_outputs(result_img, "detect")
    output_filename = output_url.split("/")[-1]

    face_list = [_face_to_dict(f, i) for i, f in enumerate(faces)]
    return {
        "success": True,
        "count": len(faces),
        "face_count": len(faces),
        "faces": face_list,
        "image_width": int(img.shape[1]),
        "image_height": int(img.shape[0]),
        "output_url": output_url,
        "output_filename": output_filename,
    }


async def align_face(img_bytes: bytes) -> Dict:
    """人脸对齐：返回标准化 (112x112) 的人脸图像"""
    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "error": "图像解码失败", "count": 0, "aligned_faces": [], "face_count": 0}

    faces = model.get(img)
    if not faces:
        return {"success": False, "error": "未检测到人脸", "count": 0, "aligned_faces": [], "face_count": 0}

    aligned_results = []
    for i, face in enumerate(faces):
        aligned = _align_single(img, face)
        if aligned is not None:
            url = _save_to_outputs(aligned, f"align_{i}")
            b64 = _img_to_base64(aligned)
            aligned_results.append({
                "index": i,
                "image_base64": b64,
                "output_url": url,
                "confidence": float(face.det_score),
                "size": list(aligned.shape[:2]),
            })

    return {
        "success": True,
        "count": len(aligned_results),
        "face_count": len(aligned_results),
        "aligned_faces": aligned_results,
        "align_size": ALIGN_SIZE,
    }


async def analyze_face(img_bytes: bytes) -> Dict:
    """综合分析：检测 + 对齐 + 年龄性别 + 特征向量"""
    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "error": "图像解码失败", "count": 0, "faces": [], "face_count": 0}

    faces = model.get(img)
    if not faces:
        return {"success": False, "error": "未检测到人脸", "count": 0, "faces": [], "face_count": 0}

    detect_img = _draw_faces(img, faces)
    detect_url = _save_to_outputs(detect_img, "analyze_detect")
    detect_filename = detect_url.split("/")[-1]

    face_results = []
    for i, face in enumerate(faces):
        face_info = _face_to_dict(face, i)

        aligned = _align_single(img, face)
        if aligned is not None:
            aligned_url = _save_to_outputs(aligned, f"analyze_align_{i}")
            b64 = _img_to_base64(aligned)
            face_info["aligned_image"] = {
                "image_base64": b64,
                "output_url": aligned_url,
                "size": list(aligned.shape[:2]),
            }

        if hasattr(face, "embedding") and face.embedding is not None:
            face_info["embedding"] = face.embedding.tolist()
            face_info["embedding_length"] = int(len(face.embedding))
            face_info["has_embedding"] = True
        else:
            face_info["has_embedding"] = False

        face_results.append(face_info)

    return {
        "success": True,
        "count": len(faces),
        "face_count": len(faces),
        "faces": face_results,
        "detect_image_url": detect_url,
        "detect_image_filename": detect_filename,
        "raw_image_url": detect_url,
    }


async def extract_embedding(img_bytes: bytes) -> Dict:
    """提取图像中所有人脸的 512 维特征向量"""
    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "error": "图像解码失败", "count": 0, "embeddings": [], "face_count": 0}

    faces = model.get(img)
    if not faces:
        return {"success": False, "error": "未检测到人脸", "count": 0, "embeddings": [], "face_count": 0}

    results = []
    feature_len = 512
    for i, face in enumerate(faces):
        if hasattr(face, "embedding") and face.embedding is not None:
            emb = face.embedding.tolist()
            feature_len = len(emb)
            results.append({
                "index": i,
                "embedding": emb,
                "bbox": face.bbox.astype(int).tolist(),
                "confidence": float(face.det_score),
            })

    return {
        "success": True,
        "count": len(results),
        "face_count": len(results),
        "embeddings": results,
        "feature_length": feature_len,
        "model": "ArcFace (InsightFace buffalo_l)",
    }


async def compare_faces(img1_bytes: bytes, img2_bytes: bytes) -> Dict:
    """比较两张图像中最相似的一对人脸"""
    model = _load_insightface()
    img1 = _decode_image(img1_bytes)
    img2 = _decode_image(img2_bytes)
    if img1 is None or img2 is None:
        return {"success": False, "error": "图像解码失败"}

    faces1 = model.get(img1)
    faces2 = model.get(img2)
    if not faces1 or not faces2:
        return {"success": False, "error": "其中一张图片未检测到人脸"}

    best_sim = 0.0
    best_dist = 0.0
    best_pair = (0, 0)
    all_results = []

    for i, f1 in enumerate(faces1):
        if f1.embedding is None:
            continue
        for j, f2 in enumerate(faces2):
            if f2.embedding is None:
                continue
            sim = _cosine_similarity(f1.embedding, f2.embedding)
            dist = _euclidean_distance(f1.embedding, f2.embedding)
            match = sim >= THRESHOLD
            all_results.append({
                "face1": i, "face2": j,
                "similarity": float(sim), "distance": float(dist),
                "match": bool(match),
            })
            if sim > best_sim:
                best_sim = sim
                best_dist = dist
                best_pair = (i, j)

    if not all_results:
        return {"success": False, "error": "无法提取特征向量"}

    sim_pct = int(best_sim * 100)
    if best_sim >= THRESHOLD:
        interpretation = f"高度相似 ({sim_pct}%)，很可能是同一个人"
    elif best_sim >= 0.5:
        interpretation = f"中等相似 ({sim_pct}%)，有一定可能是同一个人"
    else:
        interpretation = f"相似度较低 ({sim_pct}%)，很可能不是同一个人"

    return {
        "success": True,
        "similarity": float(best_sim),
        "distance": float(best_dist),
        "match": bool(best_sim >= THRESHOLD),
        "is_match": bool(best_sim >= THRESHOLD),
        "threshold": float(THRESHOLD),
        "image1_faces": len(faces1),
        "image2_faces": len(faces2),
        "best_pair": {"face1": best_pair[0], "face2": best_pair[1]},
        "interpretation": interpretation,
        "all_comparisons": all_results,
    }


async def register_face(img_bytes: bytes, name: str) -> Dict:
    """将输入图像中置信度最高的人脸注册到人脸库"""
    _ensure_db_loaded()
    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "message": "图像解码失败", "database_count": len(_face_database)}

    faces = model.get(img)
    if not faces:
        return {"success": False, "message": "未检测到人脸", "database_count": len(_face_database)}

    best = max(faces, key=lambda f: float(f.det_score))
    if best.embedding is None:
        return {"success": False, "message": "无法提取特征向量", "database_count": len(_face_database)}

    _face_database[name] = np.asarray(best.embedding, dtype=np.float32)
    _save_database()

    return {
        "success": True,
        "message": f"人脸注册成功：{name}，人脸库共 {len(_face_database)} 人",
        "database_count": len(_face_database),
        "face_confidence": float(best.det_score),
    }


async def search_face(img_bytes: bytes, top_k: int = 5) -> Dict:
    """在人脸库中搜索最相似的人脸（取 top_k）"""
    _ensure_db_loaded()
    if not _face_database:
        return {
            "success": False,
            "results": [],
            "top_matches": [],
            "message": "人脸库为空，请先注册",
            "database_count": 0,
            "threshold": float(THRESHOLD),
        }

    model = _load_insightface()
    img = _decode_image(img_bytes)
    if img is None:
        return {"success": False, "results": [], "message": "图像解码失败"}

    faces = model.get(img)
    if not faces:
        return {"success": False, "results": [], "message": "未检测到人脸"}

    best_face = max(faces, key=lambda f: float(f.det_score))
    if best_face.embedding is None:
        return {"success": False, "results": [], "message": "无法提取特征向量"}

    results = []
    for name, feat in _face_database.items():
        sim = _cosine_similarity(best_face.embedding, feat)
        results.append({
            "name": name,
            "similarity": float(sim),
            "match": bool(sim >= THRESHOLD),
            "distance": float(_euclidean_distance(best_face.embedding, feat)),
        })

    results.sort(key=lambda x: x["similarity"], reverse=True)
    top_matches = results[:top_k]
    best = top_matches[0] if top_matches else None

    response = {
        "success": True,
        "results": top_matches,
        "top_matches": top_matches,
        "threshold": float(THRESHOLD),
        "database_count": len(_face_database),
    }
    if best is not None:
        response["best_match"] = {"name": best["name"], "similarity": best["similarity"], "match": best["match"]}
        response["recognized"] = bool(best["match"])
    return response


async def batch_process(img_batch: List[bytes]) -> Dict:
    """批量处理：对每张图进行检测 + 人脸库搜索（若库非空）"""
    _ensure_db_loaded()
    model = _load_insightface()
    results = []

    for idx, img_bytes in enumerate(img_batch):
        try:
            img = _decode_image(img_bytes)
            if img is None:
                results.append({"index": idx, "success": False, "error": "图像解码失败"})
                continue

            faces = model.get(img)
            face_info = [_face_to_dict(f, i) for i, f in enumerate(faces)]

            detect_img = _draw_faces(img, faces)
            output_url = _save_to_outputs(detect_img, f"batch_{idx}")

            top_matches = []
            if faces and _face_database:
                best_face = max(faces, key=lambda f: float(f.det_score))
                if best_face.embedding is not None:
                    candidates = [
                        {"name": n, "similarity": float(_cosine_similarity(best_face.embedding, feat))}
                        for n, feat in _face_database.items()
                    ]
                    candidates.sort(key=lambda x: x["similarity"], reverse=True)
                    top_matches = candidates[:3]

            results.append({
                "index": idx,
                "success": True,
                "faces_count": len(faces),
                "face_count": len(faces),
                "faces": face_info,
                "output_url": output_url,
                "top_matches": top_matches,
            })
        except Exception as e:
            results.append({"index": idx, "success": False, "error": str(e)})

    return {
        "success": True,
        "total": len(results),
        "successful": sum(1 for r in results if r.get("success")),
        "results": results,
    }


async def list_database() -> Dict:
    """获取人脸库列表"""
    _ensure_db_loaded()
    names = list(_face_database.keys())
    return {
        "success": True,
        "count": len(names),
        "names": names,
        "items": [{"id": n, "name": n} for n in names],
    }


async def delete_face(name: str) -> bool:
    """从人脸库删除指定条目"""
    _ensure_db_loaded()
    if name in _face_database:
        del _face_database[name]
        _save_database()
        return True
    return False


async def clear_database() -> int:
    """清空人脸库（返回之前的条目数）"""
    _ensure_db_loaded()
    n = len(_face_database)
    _face_database.clear()
    _save_database()
    return n


# 模块加载时主动尝试加载一次库（避免首次请求时才加载导致延迟）
_ensure_db_loaded()