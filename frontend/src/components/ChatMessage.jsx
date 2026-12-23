import React, { useEffect, useRef } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import Prism from 'prismjs';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-javascript';

marked.setOptions({
  breaks: true,
  gfm: true,
});

export default function ChatMessage({
  role,
  content,
  statusText,
  isStreaming,
  sources,
  elapsedTime,
  error,
}) {
  const contentRef = useRef(null);

  const escapeHtml = (str) => {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const copyToClipboard = (text, buttonEl) => {
    const write = navigator.clipboard
      ? navigator.clipboard.writeText(text)
      : new Promise((resolve, reject) => {
          const area = document.createElement('textarea');
          area.value = text;
          document.body.appendChild(area);
          area.select();
          const ok = document.execCommand('copy');
          area.remove();
          ok ? resolve() : reject(new Error('copy failed'));
        });
    write
      .then(() => {
        if (buttonEl) {
          buttonEl.textContent = 'Copied!';
          buttonEl.style.color = '#10b981';
          setTimeout(() => {
            buttonEl.textContent = 'Copy';
            buttonEl.style.color = '';
          }, 2000);
        }
      })
      .catch((err) => {
        console.error('Clipboard copy failed:', err);
      });
  };

  // Convert markdown to html and insert code container headers with Copy button
  const renderFormattedMarkdown = (markdownText) => {
    if (!markdownText) return '';
    const rawHtml = DOMPurify.sanitize(marked.parse(markdownText));
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = rawHtml;

    const preBlocks = tempDiv.querySelectorAll('pre');
    preBlocks.forEach((pre) => {
      const code = pre.querySelector('code');
      if (code) {
        let language = 'code';
        const classList = code.className.split(' ');
        for (const cls of classList) {
          if (cls.startsWith('language-')) {
            language = cls.replace('language-', '');
            break;
          }
        }

        const container = document.createElement('div');
        container.className = 'code-container';

        const header = document.createElement('div');
        header.className = 'code-header';

        const langSpan = document.createElement('span');
        langSpan.textContent = language.toUpperCase();

        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-code-btn';
        copyBtn.textContent = 'Copy';
        
        header.appendChild(langSpan);
        header.appendChild(copyBtn);

        container.appendChild(header);
        pre.parentNode.insertBefore(container, pre);
        container.appendChild(pre);
      }
    });

    return tempDiv.innerHTML;
  };

  useEffect(() => {
    if (contentRef.current && role === 'bot' && content) {
      Prism.highlightAllUnder(contentRef.current);
    }
  }, [content, role]);

  const avatar = role === 'user' ? '👤' : '🤖';

  return (
    <div className={`message-row ${role}`}>
      <div className="message-avatar">{avatar}</div>
      <div className="message-content-wrapper">
        <div className="message-bubble">
          {/* User Message */}
          {role === 'user' && <div>{content}</div>}

          {/* Assistant Message */}
          {role === 'bot' && (
            <>
              {/* Typing indicator when initiating */}
              {isStreaming && !content && !statusText && (
                <div className="typing-indicator">
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                </div>
              )}

              {/* Backend status update */}
              {statusText && (
                <div
                  className="bot-status-text"
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                    marginBottom: '4px',
                    fontStyle: 'italic',
                  }}
                >
                  {statusText}
                </div>
              )}

              {/* Error Message */}
              {error && (
                <span style={{ color: '#ef4444' }}>
                  ❌ System Error: {error}
                </span>
              )}

              {/* Bot Response Content */}
              {content && (
                <div
                  ref={contentRef}
                  className="bot-text"
                  onClick={(e) => {
                    const btn = e.target.closest('.copy-code-btn');
                    if (btn) {
                      const code = btn.closest('.code-container').querySelector('code');
                      copyToClipboard(code.textContent || '', btn);
                    }
                  }}
                  dangerouslySetInnerHTML={{
                    __html: renderFormattedMarkdown(content),
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* Meta info (Elapsed Time & Source Citations) */}
        {role === 'bot' && (elapsedTime || (sources && sources.length > 0)) && (
          <div className="message-meta">
            {elapsedTime && (
              <span className="response-time">⏱️ {elapsedTime}s</span>
            )}
          </div>
        )}

        {role === 'bot' && sources && sources.length > 0 && (
          <div className="citation-container">
            <div className="citation-header">Source Citations</div>
            <div className="citation-list">
              {sources.map((src, i) => (
                <span key={i} className="citation-chip">
                  {src}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
