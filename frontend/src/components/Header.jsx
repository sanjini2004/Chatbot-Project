import React from 'react';

export default function Header() {
  return (
    <header className="chat-header">
      <div className="header-title-container">
        <h2 className="header-title">Interactive PDF RAG Assistant</h2>
        <p className="header-subtitle">Ask questions based only on your uploaded PDF files</p>
      </div>
    </header>
  );
}
