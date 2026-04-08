# DocBot: Intelligent PDF Chat Assistant

DocBot is a modern, production-grade AI application that enables users to have interactive conversations with their PDF documents. By leveraging **Retrieval-Augmented Generation (RAG)**, DocBot provides context-aware answers grounded specifically in the content of your uploaded files.

---

## 🚀 Key Features

- **Asynchronous PDF Ingestion**: High-performance background processing using BullMQ and Redis.
- **Intelligent RAG Pipeline**: Powered by LangChain and Google Gemini for precise context retrieval and response generation.
- **Semantic Vector Search**: Utilizes Qdrant for lightning-fast similarity searches across document embeddings.
- **Real-time Streaming**: ChatGPT-like streaming experience for instant AI feedback.
- **Modern UI/UX**: Professional dashboard built with Next.js, Tailwind CSS, and shadcn/ui.
- **Dark/Light Mode**: Full theme support with persistence via `next-themes`.
- **Robust Error Handling**: Integrated status tracking for processing, success, and failure states.

---

## 🏗️ Architecture Overview

DocBot follows a decoupled, event-driven architecture designed for scalability:

1.  **Frontend (Next.js)**: A responsive React interface for file management and chatting.
2.  **API Layer**: Serverless routes that handle uploads, document metadata, and the chat stream.
3.  **Background Worker**: A dedicated Node.js process that handles the heavy lifting of PDF parsing and vectorization.
4.  **Vector Store (Qdrant)**: Stores high-dimensional embeddings for semantic retrieval.
5.  **NoSQL Database (MongoDB)**: Manages file metadata, processing statuses, and project state.

---

## 💻 Tech Stack

### Frontend & UI
- **Framework**: Next.js 15+ (App Router)
- **Styling**: Tailwind CSS v4, shadcn/ui
- **Icons**: Lucide React
- **Themes**: next-themes

### Backend & Infrastructure
- **Runtime**: Node.js
- **Database**: MongoDB (Mongoose)
- **Vector DB**: Qdrant
- **Task Queue**: BullMQ
- **Cache/Queue Store**: Redis

### AI & NLP
- **LLM**: Google Gemini 1.5 Pro / 2.5 Flash
- **Embeddings**: Google AI (text-embedding-004 / 2-preview)
- **Orchestration**: LangChain
- **PDF Parsing**: pdf-parse

---

## 🔄 How It Works (The Pipeline)

1.  **Upload**: User uploads a PDF. The file is saved and metadata is stored in MongoDB with a `processing` status.
2.  **Queue**: An ingestion job is dispatched to a **BullMQ** queue backed by **Redis**.
3.  **Worker**: A standalone **TS Worker** picks up the job, extracts text using `pdf-parse`, and splits it into semantic chunks using LangChain.
4.  **Embeddings**: Each text chunk is converted into a vector embedding via the **Gemini API**.
5.  **Store**: Vectors and metadata are upserted into **Qdrant**. MongoDB status is updated to `completed`.
6.  **Chat**: When a user asks a question, the query is vectorized, the most relevant chunks are retrieved from Qdrant, and **Gemini** generates a grounded response.

---

## 📸 Screenshots

*(Placeholders - Add your own screenshots here)*
> ![Dashboard Dark Mode](https://via.placeholder.com/800x450?text=DocBot+Dashboard+Dark+Mode)
> ![Streaming Chat UI](https://via.placeholder.com/800x450?text=DocBot+Chat+Interface)

---

## 🛠️ Installation Guide

### 1. Prerequisites
Ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v20+)
- [Redis](https://redis.io/) (Local or Cloud)
- [Qdrant](https://qdrant.tech/) (Running via Docker or Managed)
- [MongoDB](https://www.mongodb.com/) (Compass/Local or Atlas)

### 2. Clone the Repository
```bash
git clone https://github.com Sohail52/Docbot.git
cd Docbot
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Environment Setup
Create a `.env.local` file in the root directory:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/docbot
REDIS_URL=redis://127.0.0.1:6379
QDRANT_URL=http://localhost:6333
GEMINI_API_KEY=your_google_ai_api_key_here
```

### 5. Start the Application
You need to run two separate processes:

**The Web Server:**
```bash
npm run dev
```

**The Background Worker:**
```bash
npm run worker
```

---

## 📖 Usage Guide

1.  **Select a Document**: Upload a PDF via the drag-and-drop area in the sidebar.
2.  **Wait for Processing**: The sidebar will show a loading spinner until the vectorization is finished.
3.  **Chat**: Click on the "Ready" document. Type any question in the input bar.
4.  **Context**: Use the quick suggestions like "Summarize this file" for immediate insights.

---

## 🔌 API Overview

- `POST /api/upload`: Handlers PDF file uploads.
- `GET /api/documents`: Returns a list of all documents and their statuses.
- `DELETE /api/documents/[id]`: Cleans up MongoDB, physical files, and Qdrant vectors.
- `POST /api/chat`: The RAG endpoint for streaming query responses.

---

## 🔮 Future Improvements

- [ ] Support for multiple file types (.docx, .txt, .md).
- [ ] User authentication and private document folders.
- [ ] Citation highlighting (link back to specific PDF pages).
- [ ] Multi-document querying (chat with a collection of files).

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.
