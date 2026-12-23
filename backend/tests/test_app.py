import io, os, sys, tempfile
os.environ.update(DATA_DIR=tempfile.mkdtemp(), SKIP_STARTUP="1", OLLAMA_URL="http://127.0.0.1:1")
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from app import app

c = app.test_client()

def test_basic_routes():
    assert c.get("/health").json == {"ok": True}
    assert c.get("/history").json == {"sessions": []}
    assert c.get("/status").json["documents_count"] == 0

def test_validation():
    assert c.post("/chat", json={}).status_code == 400
    assert c.post("/upload", data={"file": (io.BytesIO(b"x"), "a.txt")}).status_code == 400
