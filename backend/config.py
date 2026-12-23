import os

class Config:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    DATA_DIR = os.getenv("DATA_DIR", os.path.join(BASE_DIR, "data"))
    DB_PATH = os.path.join(DATA_DIR, "chat.db")
    UPLOAD_FOLDER = os.path.join(DATA_DIR, "uploads")
    FAISS_INDEX_PATH = os.path.join(DATA_DIR, "faiss_index")
    SEED_DIR = os.path.join(BASE_DIR, "seed_docs")
    OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
    LLM_MODEL = os.getenv("LLM_MODEL", "qwen2.5:0.5b")
    EMBED_MODEL = os.getenv("EMBED_MODEL", "all-minilm")
    CHUNK_SIZE, CHUNK_OVERLAP, RETRIEVE_K = 500, 50, 4
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024
