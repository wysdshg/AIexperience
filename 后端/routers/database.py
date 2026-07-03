"""
人脸库管理路由 — 匹配前端 API 契约
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services import face_service

router = APIRouter()


@router.get("/list")
async def db_list():
    return await face_service.list_database()


class DeleteReq(BaseModel):
    name: str


@router.post("/delete")
async def db_delete(req: DeleteReq):
    ok = await face_service.delete_face(req.name)
    if not ok:
        raise HTTPException(status_code=404, detail="该条目不存在")
    return {"success": True}


@router.post("/clear")
async def db_clear():
    n = await face_service.clear_database()
    return {"success": True, "message": "已清空人脸库，共删除 " + str(n) + " 条"}