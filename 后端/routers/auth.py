import hashlib
import json
import time
from pathlib import Path
from fastapi import APIRouter, HTTPException
from schemas import LoginReq, RegisterReq

router = APIRouter()

_USERS_FILE = Path(__file__).parent.parent / "data" / "users.json"
_USERS_FILE.parent.mkdir(parents=True, exist_ok=True)

_DEFAULTS = {
    "admin": {"password_hash": None, "role": "admin"},
    "demo":  {"password_hash": None,  "role": "user"},
}

_TOKENS = {}


def _hash(pwd: str) -> str:
    return hashlib.sha256(pwd.encode()).hexdigest()


def _load_users() -> dict:
    if _USERS_FILE.exists():
        try:
            return json.loads(_USERS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    data = {
        "admin": {"password_hash": _hash("admin123"), "role": "admin"},
        "demo":  {"password_hash": _hash("demo123"),  "role": "user"},
    }
    _USERS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


def _save_users(users: dict) -> None:
    _USERS_FILE.write_text(json.dumps(users, ensure_ascii=False, indent=2), encoding="utf-8")


_USERS = _load_users()


def _make_token(username: str) -> str:
    token = f"{username}-{int(time.time())}-{_hash(username + str(time.time()))[:16]}"
    _TOKENS[token] = username
    return token


def _resp(username, role, token):
    return {
        "success": True,
        "token": token,
        "username": username,
        "role": role,
        "user": {"username": username, "role": role},
    }


@router.post("/login")
def login(req: LoginReq):
    user = _USERS.get(req.username)
    if not user or user["password_hash"] != _hash(req.password):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    token = _make_token(req.username)
    return _resp(req.username, user["role"], token)


@router.post("/register")
def register(req: RegisterReq):
    if req.username in _USERS:
        raise HTTPException(status_code=400, detail="用户名已存在")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="密码至少6位")
    _USERS[req.username] = {"password_hash": _hash(req.password), "role": "user"}
    _save_users(_USERS)
    token = _make_token(req.username)
    return _resp(req.username, "user", token)


@router.post("/guest")
def guest():
    guest_name = f"guest_{int(time.time()) % 100000}"
    token = _make_token(guest_name)
    return _resp(guest_name, "guest", token)


@router.post("/verify")
def verify(body: dict):
    token = body.get("token", "")
    if token in _TOKENS:
        username = _TOKENS[token]
        user = _USERS.get(username)
        role = user["role"] if user else "guest"
        return {
            "success": True,
            "token": token,
            "username": username,
            "role": role,
            "user": {"username": username, "role": role},
        }
    return {"success": False, "error": "Token 无效或已过期"}