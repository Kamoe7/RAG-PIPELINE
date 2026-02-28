from langchain_ollama import OllamaLLM
from langchain_core.prompts import PromptTemplate

RAG_PROMPT = PromptTemplate(
    input_variables=["context", "question"],
    template="""You are a helpful assistant. Answer using ONLY the context below.
If the answer is not found, say "I don't have enough information to answer that."
Be concise. Use previous conversation context to handle follow-up questions.

CONTEXT:
{context}

QUESTION:
{question}

ANSWER:"""
)


def format_context(docs):
    sections = []
    for i , doc in enumerate(docs):
        filename = doc.metadata.get("filename","unknown")
        rerank_score = doc.metadata.get("rerank_score","N/A")
        sections.append(f"[Source {i}: {filename} | Score: {rerank_score}]\n{doc.page_content}")
    return "\n\n---\n\n".join(sections)


def build_chain(model="llama3.2:3b"):
    llm = OllamaLLM(model=model)
    return  RAG_PROMPT | llm

def generate_answer(query,docs,chain):
    context = format_context(docs)
    return chain.invoke({"context":context ,"question":query})