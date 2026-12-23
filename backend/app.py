import json, os, threading, uuid
from flask import Flask, Response, jsonify, request
from werkzeug.utils import secure_filename
import rag
from config import Config
from database import Database
from logger import logger

app = Flask(__name__)
app.config.from_object(Config)
os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
db = Database()
rag.load()
if os.getenv("SKIP_STARTUP") != "1":
    threading.Thread(target=rag.startup, args=(db,), daemon=True).start()

@app.post("/chat")
def chat():
    data = request.get_json(silent=True) or {}
    message = str(data.get("message") or "").strip()
    if not message:
        return jsonify(error="Message parameter is required."), 400
    session_id = str(data.get("session_id") or "").strip() or str(uuid.uuid4())
    events = rag.stream_answer(message[:4000], db.get_chats_by_session(session_id))

    if not data.get("stream", True):
        parts = list(events)
        errors = [p["content"] for p in parts if p["type"] == "error"]
        if errors:
            return jsonify(error=errors[0]), 503
        answer = "".join(p["content"] for p in parts if p["type"] == "token")
        db.add_chat(session_id, message, answer)
        return jsonify(session_id=session_id, answer=answer)

    def stream():
        answer = []
        yield f"data: {json.dumps({'type': 'session_id', 'content': session_id})}\n\n"
        for chunk in events:
            if chunk["type"] == "token":
                answer.append(chunk["content"])
            elif chunk["type"] == "meta" and "".join(answer).strip():
                # save before the client reacts to completion
                db.add_chat(session_id, message, "".join(answer))
            yield f"data: {json.dumps(chunk)}\n\n"

    return Response(stream(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

@app.post("/upload")
def upload():
    file = request.files.get("file")
    if not file or not file.filename:
        return jsonify(error="No file selected."), 400
    if not file.filename.lower().endswith(".pdf"):
        return jsonify(error="Only PDF files are supported."), 400
    name = secure_filename(file.filename)
    if not name.lower().endswith(".pdf"):
        name = f"{uuid.uuid4().hex}.pdf"
    path = os.path.join(Config.UPLOAD_FOLDER, name)
    file.save(path)
    if not rag.add_pdf(path):
        return jsonify(error=f"Could not index '{name}'. It may be scanned or the model is still loading."), 500
    db.add_document(name)
    return jsonify(message=f"Document '{name}' successfully uploaded and indexed.", filename=name)

@app.errorhandler(413)
def too_large(_):
    return jsonify(error="PDF is larger than 25 MB."), 413

@app.get("/history")
def history_list():
    return jsonify(sessions=db.get_sessions())

@app.route("/history/<session_id>", methods=["GET", "DELETE"])
def session_chats(session_id):
    if request.method == "DELETE":
        if db.delete_session(session_id):
            return jsonify(message="Session deleted.")
        return jsonify(error="Failed to delete session."), 500
    return jsonify(chats=db.get_chats_by_session(session_id))

@app.get("/status")
def system_status():
    docs = db.get_documents()
    return jsonify(**rag.status, selected_model=Config.LLM_MODEL, documents=docs,
                   documents_count=len(docs), has_index=rag.has_index())

@app.get("/health")
def health():
    return jsonify(ok=True)
