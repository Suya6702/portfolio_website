# Selected AI Projects

## Project 1: MatchSense AI — Hybrid Retrieval & Explainable Candidate Matching
- **Slug:** `matchsense-ai`
- **Category:** Applied AI · Retrieval Systems
- **Summary:** Four-stage retrieval pipeline (BM25 sparse retrieval, MiniLM dense vector search, Reciprocal Rank Fusion, and cross-encoder reranking) benchmarked across 8,200 job postings.
- **Benchmarks:** Recall@5: 0.94, MRR: 0.91, nDCG@10: 0.88, Precision@10: 0.81.
- **Tiered Latency Strategy:** 15ms P95 BM25-only for autocomplete vs. 131ms P95 hybrid + reranker for deep screening.
- **Serving & Output:** Serves structured JSON outputs (matched skills, gaps, confidence score) via FastAPI to a recruiter-facing dashboard.
- **Stack:** Python, FastAPI, BM25, MiniLM, Reciprocal Rank Fusion (RRF), Cross-Encoder Reranking, Structured JSON.

## Project 2: Gym AI Chat Coach — Domain-Specific RAG Chatbot
- **Slug:** `gym-ai-chat-coach`
- **Category:** RAG · Full-Stack AI
- **Summary:** LangChain RAG pipeline ingesting structured gym domain knowledge (exercise library, nutrition plans, recovery protocols) into a vector store with multi-turn session memory via conversation buffers.
- **Personalization:** Connects to a gym management MySQL backend to inject member-specific data (workout history, progress, membership tier).
- **Prompt Engineering:** Uses system role prompts, few-shot Q&A examples, and output format constraints.
- **Stack:** Python, LangChain, Vector Store, MySQL, Conversation Buffers, Prompt Engineering.

## Project 3: Emotion Detection AI — Multi-Class Facial Expression Classifier
- **Slug:** `emotion-detection-ai`
- **Category:** Computer Vision · Deep Learning
- **Summary:** Transfer-learned CNN classifying 7 facial emotion categories from static images and video frames, trained with data augmentation (horizontal flip, random rotation, brightness jitter).
- **Inference Pipeline:** Two-stage inference pipeline (facial detection followed by CNN classification) exposed via FastAPI returning per-face labels and confidence scores.
- **Stack:** Python, Transfer Learning, CNN, Computer Vision, Data Augmentation, FastAPI.

## Additional AI Projects
- **Plant Disease Detection AI:** EfficientNet transfer learning classifier across 15+ disease categories with a modular retraining pipeline, deployed via FastAPI.
- **AI Document Summarizer:** LLM-based PDF summarization pipeline with configurable prompts and async FastAPI endpoints for concurrent requests.
- **AI Career Match System:** Sentence-Transformers embedding recommender ranking career paths by cosine similarity, served via FastAPI.
