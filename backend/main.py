from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.exceptions import RequestValidationError
import os
import tempfile
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from langchain_chroma import Chroma
from langchain_ollama import OllamaEmbeddings
from langchain_community.document_loaders import TextLoader, PyMuPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document

from generator import build_chain, generate_answer
from retriever import load_vector_store, Reranker, retrieve

# ─────────────────────────────────────────────
# GLOBALS — defined before lifespan
# ─────────────────────────────────────────────

PERSIST_DIR = "db/chroma_db"
vector_store = None
all_docs = []
reranker = None
chain = None
chat_history = []
ingested_files = []


def load_all_docs_from_store(vs):
    results = vs.get(include=["documents", "metadatas"])
    return [
        Document(page_content=text, metadata=meta)
        for text, meta in zip(results["documents"], results["metadatas"])
    ]


# ─────────────────────────────────────────────
# LIFESPAN
# ─────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app):
    global vector_store, all_docs, reranker, chain
    print("Starting RAG Backend....")
    if os.path.exists(PERSIST_DIR):
        print("Loading existing vector store...")
        vector_store = load_vector_store(PERSIST_DIR)
        all_docs = load_all_docs_from_store(vector_store)
        print(f"Loaded {len(all_docs)} chunks.")
    print("Loading Reranker....")
    reranker = Reranker()
    print("Loading LLM Chain (llama3.2:3b)...")
    chain = build_chain(model="llama3.2:3b")
    print("Backend Ready!!")
    yield
    print("Shutting down...")


# ─────────────────────────────────────────────
# APP
# ─────────────────────────────────────────────

app = FastAPI(title="RAG Assistant API", version="4.0", lifespan=lifespan)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request, exc):
    import traceback
    traceback.print_exc()
    print("🔴 HTTP ERROR:", exc.status_code, exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={"Access-Control-Allow-Origin": "*"},
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    import traceback
    traceback.print_exc()
    print("🔴 GENERAL ERROR:", str(exc))
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc)},
        headers={"Access-Control-Allow-Origin": "*"},
    )
# ── CORS ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Catch ALL errors and attach CORS header ──
@app.middleware("http")
async def catch_all(request: Request, call_next):
    try:
        response = await call_next(request)
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response
    except Exception as e:
        import traceback
        traceback.print_exc()   # ← prints real error to terminal
        return JSONResponse(
            status_code=500,
            content={"detail": str(e)},
            headers={"Access-Control-Allow-Origin": "*"},
        )


# ─────────────────────────────────────────────
# MODELS
# ─────────────────────────────────────────────

class ChatRequest(BaseModel):
    question: str
    initial_k: int = 6
    final_k: int = 3


class ChatResponse(BaseModel):
    answer: str
    sources: list
    history: list


class UploadResponse(BaseModel):
    message: str
    chunks_added: int
    filename: str


# ─────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────

def build_conversation_context():
    recent = chat_history[-8:]
    if not recent:
        return ""
    lines = ["Previous conversation:"]
    for turn in recent:
        role = "User" if turn["role"] == "user" else "Assistant"
        lines.append(f"{role}: {turn['content']}")
    return "\n".join(lines)


def infer_category(filename):
    name = filename.lower()
    if any(k in name for k in ["tech", "ai", "ml", "code"]):
        return "technology"
    elif any(k in name for k in ["science", "bio", "physics"]):
        return "science"
    elif any(k in name for k in ["history", "war", "ancient"]):
        return "history"
    elif any(k in name for k in ["business", "finance"]):
        return "business"
    return "general"


# ─────────────────────────────────────────────
# ENDPOINTS
# ─────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "RAG Assistant API is running"}


@app.get("/documents")
def get_documents():
    return {"files": ingested_files, "total_chunks": len(all_docs)}


@app.post("/upload", response_model=UploadResponse)
async def upload_file(file: UploadFile = File(...)):
    global vector_store, all_docs

    if not (file.filename.endswith(".pdf") or file.filename.endswith(".txt")):
        raise HTTPException(
            status_code=400, detail="Only .pdf and .txt files supported.")

    suffix = ".pdf" if file.filename.endswith(".pdf") else ".txt"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
        temp.write(await file.read())
        temp_path = temp.name

    try:
        loader = PyMuPDFLoader(temp_path) if suffix == ".pdf" else TextLoader(
            temp_path, encoding="utf-8")
        documents = loader.load()

        for doc in documents:
            doc.metadata["filename"] = file.filename
            doc.metadata["category"] = infer_category(file.filename)

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=500, chunk_overlap=50,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
        chunks = splitter.split_documents(documents)

        embedding_store = OllamaEmbeddings(model="nomic-embed-text")
        vector_store = Chroma.from_documents(
            documents=chunks,
            embedding=embedding_store,
            persist_directory=PERSIST_DIR,
            collection_metadata={"hnsw:space": "cosine"},
        )
        all_docs = load_all_docs_from_store(vector_store)

        if file.filename not in ingested_files:
            ingested_files.append(file.filename)

        return UploadResponse(
            message=f"Successfully ingested '{file.filename}'",
            chunks_added=len(chunks),
            filename=file.filename,
        )
    finally:
        os.unlink(temp_path)


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    global chat_history
    print("🔴 CHAT ENDPOINT HIT")
    print("🔴 vector_store:", vector_store)
    print("🔴 all_docs:", len(all_docs))

    if vector_store is None or not all_docs:
        raise HTTPException(
            status_code=400, detail="No documents ingested yet.")

    chat_history.append({"role": "user", "content": req.question})

    try:
        docs = retrieve(
            query=req.question,
            vector_store=vector_store,
            all_docs=all_docs,
            reranker=reranker,
            initial_k=req.initial_k,
            final_k=req.final_k,
        )
    except Exception as e:
        import traceback
        print("🔴 RETRIEVE ERROR:", str(e))
        traceback.print_exc()
        raise HTTPException(
            status_code=500, detail=f"Retrieve failed: {str(e)}")

    conversation_ctx = build_conversation_context()
    augmented_query = (
        f"{conversation_ctx}\n\nCurrent question: {req.question}"
        if conversation_ctx else req.question
    )

    try:
        answer = generate_answer(augmented_query, docs, chain)
    except Exception as e:
        import traceback
        print("🔴 GENERATE ERROR:", str(e))
        traceback.print_exc()
        raise HTTPException(
            status_code=500, detail=f"Generate failed: {str(e)}")

    sources = [
        {
            "filename":     doc.metadata.get("filename", "unknown"),
            "category":     doc.metadata.get("category", "N/A"),
            "rerank_score": doc.metadata.get("rerank_score", "N/A"),
            "preview":      doc.page_content[:150].replace("\n", " "),
        }
        for doc in docs
    ]

    chat_history.append({"role": "ai", "content": answer})

    return ChatResponse(answer=answer, sources=sources, history=chat_history[-20:])


@app.delete("/clear")
def clear_chat():
    global chat_history
    chat_history = []
    return {"message": "Chat history cleared."}
