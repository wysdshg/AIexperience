from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = BASE_DIR / "outputs"
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"

for p in (OUTPUT_DIR, DATA_DIR, MODELS_DIR):
    p.mkdir(parents=True, exist_ok=True)

HOST = "127.0.0.1"
PORT = 5000

CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]