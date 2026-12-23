import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import WelcomeScreen from './components/WelcomeScreen';
import ChatMessage from './components/ChatMessage';
import InputPanel from './components/InputPanel';
import Toast from './components/Toast';

export default function App() {
  const [currentSessionId, setCurrentSessionId] = useState(
    localStorage.getItem('current_session_id') || ''
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [systemStatus, setSystemStatus] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [toasts, setToasts] = useState([]);

  const messageFeedRef = useRef(null);

  // Toast notification helper
  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Scroll chat feed to bottom
  const scrollToBottom = () => {
    if (messageFeedRef.current) {
      messageFeedRef.current.scrollTop = messageFeedRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch backend status
  const fetchStatus = async () => {
    try {
      const res = await fetch('/status');
      if (!res.ok) throw new Error('Status check failed');
      const data = await res.json();
      setSystemStatus(data);
    } catch (err) {
      console.error('Error fetching system status:', err);
    }
  };

  // Fetch chat history sessions
  const fetchHistory = async () => {
    try {
      const res = await fetch('/history');
      if (!res.ok) throw new Error('History check failed');
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch (err) {
      console.error('Failed to load history list:', err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStatus();
    fetchHistory();

    if (currentSessionId) {
      loadSession(currentSessionId);
    }

    const interval = setInterval(fetchStatus, 8000);
    return () => clearInterval(interval);
  }, []);

  // Load session chats
  const loadSession = async (sessionId) => {
    setCurrentSessionId(sessionId);
    localStorage.setItem('current_session_id', sessionId);

    try {
      const res = await fetch(`/history/${sessionId}`);
      if (!res.ok) throw new Error('Failed to load chat history');
      const data = await res.json();

      const loadedMessages = [];
      if (data.chats && data.chats.length > 0) {
        data.chats.forEach((chat, idx) => {
          loadedMessages.push({
            id: `user-${idx}`,
            role: 'user',
            content: chat.question,
          });
          loadedMessages.push({
            id: `bot-${idx}`,
            role: 'bot',
            content: chat.answer,
          });
        });
      }
      setMessages(loadedMessages);
    } catch (err) {
      addToast('Error loading chat history', 'error');
      console.error(err);
    }
  };

  // Reset to new chat
  const handleNewChat = () => {
    setCurrentSessionId('');
    localStorage.removeItem('current_session_id');
    setMessages([]);
    setInput('');
  };

  // Delete chat session
  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm('Are you sure you want to delete this conversation?')) return;

    try {
      const res = await fetch(`/history/${sessionId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete session');

      addToast('Conversation deleted', 'success');

      if (currentSessionId === sessionId) {
        handleNewChat();
      }
      fetchHistory();
    } catch (err) {
      addToast('Failed to delete session', 'error');
      console.error(err);
    }
  };

  // Handle PDF file upload
  const handleFileUpload = (file) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      addToast('Only PDF files are supported.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    setUploadProgress(0);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        setUploadProgress(percent);
      }
    });

    xhr.addEventListener('load', () => {
      setUploadProgress(null);

      if (xhr.status === 200) {
        let resMessage = 'File uploaded successfully!';
        try {
          const res = JSON.parse(xhr.responseText);
          resMessage = res.message || resMessage;
        } catch (e) {}
        addToast(resMessage, 'success');
        fetchStatus();
      } else {
        let errMsg = 'Upload failed.';
        try {
          const res = JSON.parse(xhr.responseText);
          errMsg = res.error || errMsg;
        } catch (e) {}
        addToast(errMsg, 'error');
      }
    });

    xhr.addEventListener('error', () => {
      setUploadProgress(null);
      addToast('Network error occurred during upload.', 'error');
    });

    xhr.open('POST', '/upload');
    xhr.send(formData);
  };

  // Submit user query message
  const handleSendMessage = async () => {
    const text = input.trim();
    if (!text || isGenerating) return;

    setIsGenerating(true);
    setInput('');

    // Add user message
    const userMsgId = `user-${Date.now()}`;
    const botMsgId = `bot-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: text },
      {
        id: botMsgId,
        role: 'bot',
        content: '',
        statusText: 'Initializing...',
        isStreaming: true,
      },
    ]);

    let sessionToUse = currentSessionId;

    try {
      const response = await fetch('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          session_id: sessionToUse,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop(); // Keep incomplete chunk in buffer

        for (const part of parts) {
          const line = part.trim();
          if (line.startsWith('data: ')) {
            const jsonStr = line.substring(6);
            try {
              const payload = JSON.parse(jsonStr);

              if (payload.type === 'session_id') {
                if (!sessionToUse) {
                  sessionToUse = payload.content;
                  setCurrentSessionId(payload.content);
                  localStorage.setItem('current_session_id', payload.content);
                  fetchHistory();
                }
              } else if (payload.type === 'status') {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === botMsgId
                      ? { ...msg, statusText: payload.content }
                      : msg
                  )
                );
              } else if (payload.type === 'token') {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === botMsgId
                      ? {
                          ...msg,
                          statusText: '',
                          content: msg.content + payload.content,
                        }
                      : msg
                  )
                );
              } else if (payload.type === 'meta') {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === botMsgId
                      ? {
                          ...msg,
                          isStreaming: false,
                          elapsedTime: payload.elapsed_time,
                          sources: payload.sources,
                        }
                      : msg
                  )
                );
              } else if (payload.type === 'error') {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === botMsgId
                      ? { ...msg, statusText: '', error: payload.content }
                      : msg
                  )
                );
              }
            } catch (err) {
              console.error('JSON parse error on SSE stream:', err, line);
            }
          }
        }
      }
    } catch (err) {
      console.error('Stream reader exception:', err);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === botMsgId
            ? {
                ...msg,
                isStreaming: false,
                statusText: '',
                error: err.message,
              }
            : msg
        )
      );
    } finally {
      setIsGenerating(false);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === botMsgId ? { ...msg, isStreaming: false } : msg
        )
      );
      fetchHistory();
    }
  };

  return (
    <div className="app-container">
      {/* Toast Alert Banners */}
      <Toast toasts={toasts} />

      {/* Sidebar Navigation */}
      <Sidebar
        onNewChat={handleNewChat}
        onFileUpload={handleFileUpload}
        uploadProgress={uploadProgress}
        sessions={sessions}
        activeSessionId={currentSessionId}
        onSelectSession={loadSession}
        onDeleteSession={handleDeleteSession}
        systemStatus={systemStatus}
      />

      {/* Main Chat Content Area */}
      <main className="chat-container">
        <Header />

        {/* Welcome Screen or Message Feed */}
        {messages.length === 0 ? (
          <WelcomeScreen />
        ) : (
          <div className="message-feed" ref={messageFeedRef}>
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                role={msg.role}
                content={msg.content}
                statusText={msg.statusText}
                isStreaming={msg.isStreaming}
                sources={msg.sources}
                elapsedTime={msg.elapsedTime}
                error={msg.error}
              />
            ))}
          </div>
        )}

        {/* Input Controls */}
        <InputPanel
          input={input}
          setInput={setInput}
          onSend={handleSendMessage}
          onAttachClick={() => {
            const uploadBox = document.querySelector('.upload-container');
            if (uploadBox) uploadBox.click();
          }}
          onClearChat={handleNewChat}
          isGenerating={isGenerating}
        />
      </main>
    </div>
  );
}
