import React, { useRef, useEffect } from 'react';
import { Paperclip, Trash2, Send } from 'lucide-react';

export default function InputPanel({
  input,
  setInput,
  onSend,
  onAttachClick,
  onClearChat,
  isGenerating,
}) {
  const textareaRef = useRef(null);

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = '32px';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isGenerating) {
        onSend();
      }
    }
  };

  const charCount = input.length;
  const isSendDisabled = !input.trim() || isGenerating;

  return (
    <div className="input-panel">
      <div className="input-box-wrapper">
        <textarea
          ref={textareaRef}
          id="chat-input"
          placeholder="Ask a question about the uploaded PDFs..."
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="input-actions-row">
          <div className="left-actions">
            <button
              className="action-btn"
              title="Upload PDF"
              onClick={onAttachClick}
              type="button"
            >
              <Paperclip size={18} />
            </button>
            <button
              className="action-btn"
              title="Clear conversation"
              onClick={onClearChat}
              type="button"
            >
              <Trash2 size={18} />
            </button>
          </div>

          <div className="right-actions">
            <span className="char-counter">
              {charCount} character{charCount !== 1 ? 's' : ''}
            </span>
            <button
              className="send-btn"
              title="Send message"
              disabled={isSendDisabled}
              onClick={onSend}
              type="button"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
      <div className="input-disclaimer">
        Local model response. Answers are generated using ONLY retrieved information.
      </div>
    </div>
  );
}
