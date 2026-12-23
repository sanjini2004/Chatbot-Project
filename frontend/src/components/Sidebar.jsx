import React, { useRef, useState } from 'react';
import { Trash2, MessageSquare, Upload, Plus, Bot, HardDrive, Cpu } from 'lucide-react';

export default function Sidebar({
  onNewChat,
  onFileUpload,
  uploadProgress,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  systemStatus
}) {
  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
      e.target.value = ''; // clear input selection
    }
  };

  // Model status color mapping
  const getModelIndicatorClass = () => {
    if (!systemStatus) return '';
    if (systemStatus.model_status === 'Loaded') return 'green';
    if (systemStatus.model_status === 'Loading') return 'yellow';
    return 'red';
  };

  const docsCount = systemStatus?.documents_count || 0;
  const docNames = systemStatus?.documents?.map((d) => d.filename).join(', ') || 'None';

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="brand">
        <span className="brand-icon">🤖</span>
        <h1>PDF AI Chatbot</h1>
      </div>

      {/* New Chat Action */}
      <button className="new-chat-btn" onClick={onNewChat}>
        <span>+</span> New Chat
      </button>

      {/* File Upload Zone */}
      <div
        className={`upload-container ${isDragOver ? 'dragover' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <span className="upload-icon">
          {uploadProgress !== null ? '⏳' : '📤'}
        </span>
        <p className="upload-text">
          Drag & Drop PDF or <strong>Browse</strong>
        </p>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Max 50MB</span>
        <input
          type="file"
          ref={fileInputRef}
          accept=".pdf"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {uploadProgress !== null && (
          <div className="upload-progress-bar" style={{ display: 'block' }}>
            <div
              className="upload-progress-fill"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
        )}
      </div>

      {/* History List Section */}
      <div className="history-section">
        <h2 className="history-title">Conversations</h2>
        <div className="history-list">
          {sessions && sessions.length > 0 ? (
            sessions.map((session) => (
              <div
                key={session.session_id}
                className={`history-item ${
                  session.session_id === activeSessionId ? 'active' : ''
                }`}
                onClick={() => onSelectSession(session.session_id)}
              >
                <div className="history-label">
                  <span className="history-icon">💬</span>
                  <span>{session.title || 'Conversation'}</span>
                </div>
                <button
                  className="history-delete-btn"
                  title="Delete conversation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.session_id);
                  }}
                >
                  🗑️
                </button>
              </div>
            ))
          ) : (
            <div
              style={{
                textAlign: 'center',
                padding: '20px',
                fontSize: '13px',
                color: 'var(--text-muted)',
              }}
            >
              No chat history
            </div>
          )}
        </div>
      </div>

      {/* System Status Panel */}
      <div className="status-box">
        <div className="status-row">
          <span className="status-label">LLM Model:</span>
          <span className="status-value">
            <span className={`status-indicator ${getModelIndicatorClass()}`}></span>
            <span title={systemStatus?.selected_model ? `Running model: ${systemStatus.selected_model}` : ''}>
              {systemStatus?.model_status || 'Loading...'}
            </span>
          </span>
        </div>
        <div className="status-row">
          <span className="status-label">FAISS Database:</span>
          <span className="status-value">
            <span
              className={`status-indicator ${
                systemStatus?.has_index ? 'green' : 'red'
              }`}
            ></span>
            <span>{docsCount} Document{docsCount !== 1 ? 's' : ''}</span>
          </span>
        </div>
        <div
          style={{
            fontSize: '10px',
            color: 'var(--text-muted)',
            marginTop: '4px',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
          }}
          title={docNames}
        >
          Indexed: <span style={{ color: 'var(--text-secondary)' }}>{docNames}</span>
        </div>
      </div>
    </aside>
  );
}
