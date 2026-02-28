from langchain_chroma import Chroma
from langchain_classic.retrievers import EnsembleRetriever
from langchain_ollama import OllamaEmbeddings
from langchain_community.retrievers import BM25Retriever
# from langchain.retrievers import EnsembleRetriever
from sentence_transformers import CrossEncoder
from langchain_core.documents import Document
from typing import Optional

PERSIST_DIR = 'db/chroma_db'

def load_vector_store(persist_dir):
    embedding_model = OllamaEmbeddings(model = "nomic-embed-text")
    return Chroma(
        persist_directory=persist_dir,
        embedding_function=embedding_model,
        collection_metadata={"hnsw:space":"cosine"}
    )

def build_hybrid_retriever(vector_store:Chroma, all_docs,k=6,semantic_weight=0.6):

    semantic_retriever = vector_store.as_retriever(
        search_type = "similarity",
        search_kwargs = {"k":k},
    )

    bm25_retriever = BM25Retriever.from_documents(all_docs)
    bm25_retriever.k = k

    return EnsembleRetriever(
        retrievers = [semantic_retriever,bm25_retriever],
        weights = [semantic_weight,1-semantic_weight]
    )


class Reranker:
    def __init__(self,model_name= "cross-encoder/ms-marco-MiniLM-L-6-v2"):
        print(f"Loading Reranker: {model_name}")
        self.model = CrossEncoder(model_name)

    def rerank(self,query,docs,top_k=3):
        if not docs:
            return []

        pairs = [(query,doc.page_content) for doc in docs]
        scores = self.model.predict(pairs)
        scored = sorted(zip(scores,docs) , key = lambda x: x[0] , reverse=True)
        top = []
        for score, doc in scored[:top_k]:
            doc.metadata["rerank_score"] = round(float(score),4)
            top.append(doc)
        return top

def semantic_search_with_filter(query, vector_store:Chroma, filter_dict:Optional[dict]=None,k=6):
    search_kwargs = {"k":k}
    if filter_dict:
        search_kwargs["filter"]= filter_dict
    retriever = vector_store.as_retriever(
        search_type="similarity",
        search_kwargs= search_kwargs
    )
    return retriever.invoke(query)


def retrieve(
        query:str,
        vector_store: Chroma,
        all_docs:list,
        reranker: Reranker,
        metadata_filter:Optional[dict]=None,
        initial_k=6,
        final_k = 3
):
    if metadata_filter:
        candidates = semantic_search_with_filter(
            query,vector_store,metadata_filter,k=initial_k
        )
    else:
        hybrid = build_hybrid_retriever(vector_store,all_docs,k=initial_k)
        candidates = hybrid.invoke(query)

    return reranker.rerank(query,candidates,top_k=final_k)
