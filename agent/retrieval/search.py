import os
from pyexpat import model
import pandas as pd
import faiss
from sentence_transformers import SentenceTransformer

#paths 

BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.dirname(
            os.path.abspath(__file__)
        )
    )
)

DATA_FILE = os.path.join(BASE_DIR, "data", "processed", "apple_support_pairs.csv")

INDEX_DIR = os.path.join(BASE_DIR, "data", "processed", "faiss_index")

INDEX_FILE = os.path.join(INDEX_DIR,"apple_support.index")

METADATA_FILE = os.path.join(INDEX_DIR, "metadata.csv")

#embedding model

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
print("Loading Embedding Model...")
model = SentenceTransformer(MODEL_NAME)
print("Embedding Model Loaded.")

#build faiss index
def build_index():
    print("\nLoading Apple Support Data")

    df = pd.read_csv(DATA_FILE)
    print("Apple Support Data Loaded.")

    df = df.dropna(subset=["customer_query"])
    df["customer_query"] = (
        df["customer_query"]
        .astype(str)
        .str.strip()
    )
    df = df[df["customer_query"] != ""]
    df = df.reset_index(drop=True)
    print(f"Queries after cleaning: {len(df)}")

#create embedding
    print("Creating embeddings for customer queries...")
    embeddings = model.encode(df["customer_query"].tolist(),show_progress_bar=True,batch_size=64, normalize_embeddings=True)
    print(f"Embeddings shape: {embeddings.shape}")

#create faiss index
    dimension = embeddings.shape[1]

    index = faiss.IndexFlatIP(dimension)
    index.add(embeddings)
    print(f"FAISS vectors:{index.ntotal}")
    
#save index and metadata
    os.makedirs(INDEX_DIR, exist_ok = True)
    
    faiss.write_index(index, INDEX_FILE)
    df.to_csv(METADATA_FILE, index=False)
    print("\nFaiss index created Successfully")
    print(f"Index saved at:n\ {INDEX_FILE}") 
    print(f"Metadata saved at: {METADATA_FILE}")
#Load existing index and metadata
def load_index():
    if not os.path.exists(INDEX_FILE) or not os.path.exists(METADATA_FILE):
        raise FileNotFoundError("FAISS index or metadata file not found. Please build the index first.")
    index = faiss.read_index(INDEX_FILE)
    metadata = pd.read_csv(METADATA_FILE)
    return index, metadata

#Search similar queries
def search_similar_queries(query, top_k=5):
    index, metadata = load_index()
    query_embedding = model.encode([query], normalize_embeddings=True)
    scores, indices = index.search(query_embedding, top_k)

    results = []

    for score, idx in zip(scores[0], indices[0]):
        if idx == -1:
            continue

        row = metadata.iloc[idx]
        results.append({
            "score": float(score),
            "customer_query": str(row["customer_query"]),
            "support_response": str(row["support_response"]),
            "similarity": score
        })
    
    return results

#Test Retrieval
if __name__ == "__main__":

    build_index()

    print("\n")
    print("=" * 70)
    print("Testing Faiss Retrieval")
    print("=" * 70)

    test_query = ("My iphone is not connecting to Wi-Fi")
    print(f"Test Query: {test_query}")

    results = search_similar_queries(test_query, top_k=5)

    for i, result in enumerate(results, start=1):

        print("\n")
        print("=" * 70)
        print(f"Result {i}:")
        print(f"Similarity Score: " f"{result['score']:.4f}")
        print(f"Customer Query: {result['customer_query']}")
        print(f"Support Response: {result['support_response']}")


    

