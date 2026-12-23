import React from 'react';

export default function WelcomeScreen() {
  return (
    <div className="welcome-screen">
      <div className="welcome-logo">🤖</div>
      <h1 className="welcome-title">PDF RAG Chat Assistant</h1>
      <p className="welcome-desc">
        An advanced retrieval-augmented chatbot that answers questions based solely on the documents you upload. Completely secure, private, and powered by local models.
      </p>

      <div className="welcome-features">
        <div className="feature-card">
          <strong>📤 Upload PDF</strong>
          <span>Drag & drop documents to parse text chunks and generate embeddings.</span>
        </div>
        <div className="feature-card">
          <strong>🔍 Semantic RAG</strong>
          <span>Performs similarity searches using FAISS vectors to extract precise answers.</span>
        </div>
        <div className="feature-card">
          <strong>🧠 Conversation Memory</strong>
          <span>Maintains dialogue logs in SQLite and recalls previous context.</span>
        </div>
        <div className="feature-card">
          <strong>⚡ Real-time Stream</strong>
          <span>Displays streaming tokens, source citations, and query timings.</span>
        </div>
      </div>
    </div>
  );
}
