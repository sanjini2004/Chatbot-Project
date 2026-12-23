"""PDF indexing (FAISS) and streaming answers through Ollama."""
import json, os, threading, time
import faiss, numpy as np, requests
from pypdf import PdfReader
from config import Config
from logger import logger

NOT_FOUND = "I couldn't find that information in the uploaded documents."
status = {"model_status": "Loading", "model_error": ""}
_lock = threading.Lock()
_index, _chunks = None, []

def _post(path, body, **kw):
    r = requests.post(Config.OLLAMA_URL + path, json=body, timeout=(10, 300), **kw)
    r.raise_for_status()
    return r

def embed(texts):
    out = []
    for i in range(0, len(texts), 32):
        out += _post("/api/embed", {"model": Config.EMBED_MODEL, "input": texts[i:i + 32],
                                    "keep_alive": -1}).json()["embeddings"]
    v = np.array(out, dtype="float32")
    faiss.normalize_L2(v)
    return v

def split(text):
    start = 0
    while start < len(text):
        end = min(start + Config.CHUNK_SIZE, len(text))
        if end < len(text):
            space = text.rfind(" ", start + Config.CHUNK_SIZE // 2, end)
            end = space if space > 0 else end
        yield text[start:end].strip()
        if end == len(text):
            break
        start = end - Config.CHUNK_OVERLAP

def _paths():
    d = Config.FAISS_INDEX_PATH
    return os.path.join(d, "index.faiss"), os.path.join(d, "chunks.json")

def load():
    global _index, _chunks
    ip, cp = _paths()
    if os.path.exists(ip) and os.path.exists(cp):
        _index = faiss.read_index(ip)
        with open(cp, encoding="utf-8") as f:
            _chunks = json.load(f)

def has_index():
    return bool(_chunks)

def indexed_sources():
    return {c["source"] for c in _chunks}

def add_pdf(path):
    """Index a PDF, replacing any earlier version with the same name."""
    global _index, _chunks
    name = os.path.basename(path)
    try:
        new = [{"source": name, "page": n, "text": t}
               for n, page in enumerate(PdfReader(path).pages, 1)
               for t in split(" ".join((page.extract_text() or "").split())) if t]
        if not new:
            return False
        vectors = embed([c["text"] for c in new])
        with _lock:
            keep = [i for i, c in enumerate(_chunks) if c["source"] != name]
            if keep:
                old = _index.reconstruct_n(0, _index.ntotal)[keep]
                vectors = np.vstack([old, vectors])
            index = faiss.IndexFlatIP(vectors.shape[1])
            index.add(vectors)
            chunks = [_chunks[i] for i in keep] + new
            os.makedirs(Config.FAISS_INDEX_PATH, exist_ok=True)
            ip, cp = _paths()
            faiss.write_index(index, ip)
            with open(cp, "w", encoding="utf-8") as f:
                json.dump(chunks, f)
            _index, _chunks = index, chunks
        return True
    except Exception:
        logger.exception("Failed to index %s", name)
        return False

def search(question):
    if not has_index():
        return []
    q = embed([question])
    with _lock:
        _, ids = _index.search(q, Config.RETRIEVE_K)
        return [_chunks[i] for i in ids[0] if i >= 0]

def stream_answer(question, history):
    start = time.time()
    try:
        yield {"type": "status", "content": "Querying vector database..."}
        docs = search(question)
        if not docs:
            yield {"type": "token", "content": NOT_FOUND}
            yield {"type": "meta", "elapsed_time": round(time.time() - start, 2), "sources": []}
            return
        context = "\n\n".join(f"[Source: {d['source']}, Page: {d['page']}]\n{d['text']}" for d in docs)
        messages = [{"role": "system", "content":
                     "Answer using ONLY the context in the user's message. Be concise and use Markdown. "
                     f"If the context does not contain the answer, reply: {NOT_FOUND}"}]
        for h in history[-2:]:
            messages += [{"role": "user", "content": h["question"]},
                         {"role": "assistant", "content": h["answer"][:600]}]
        messages.append({"role": "user", "content": f"Context:\n{context}\n\nQuestion: {question}"})
        yield {"type": "status", "content": "Generating response..."}
        body = {"model": Config.LLM_MODEL, "messages": messages, "stream": True, "keep_alive": -1,
                "options": {"temperature": 0.1, "num_ctx": 4096, "num_predict": 400}}
        with _post("/api/chat", body, stream=True) as r:
            for line in r.iter_lines():
                if not line:
                    continue
                part = json.loads(line)
                if part.get("error"):
                    raise RuntimeError(part["error"])
                token = part.get("message", {}).get("content", "")
                if token:
                    yield {"type": "token", "content": token}
        yield {"type": "meta", "elapsed_time": round(time.time() - start, 2),
               "sources": sorted({f"{d['source']} (Page {d['page']})" for d in docs})}
    except Exception as e:
        logger.exception("Generation failed")
        yield {"type": "error", "content": f"The model service is unavailable: {e}"}

def startup(db):
    """Wait for Ollama and its models, warm them up, then index the bundled PDFs."""
    while True:
        try:
            embed(["warmup"])
            _post("/api/generate", {"model": Config.LLM_MODEL, "keep_alive": -1})
            break
        except Exception as e:
            status["model_error"] = str(e)
            time.sleep(5)
    seed = Config.SEED_DIR
    for name in sorted(os.listdir(seed)) if os.path.isdir(seed) else []:
        if name.lower().endswith(".pdf") and name not in indexed_sources():
            if add_pdf(os.path.join(seed, name)):
                db.add_document(name)
    status.update(model_status="Loaded", model_error="")
