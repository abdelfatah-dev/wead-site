import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessagesSquare } from 'lucide-react';
import { listConversations } from '../../../services/api.js';
import { useChat } from '../../../context/ChatContext.jsx';
import ConversationList from './ConversationList.jsx';
import Thread from './Thread.jsx';
import { clearAttachmentCache } from './useAttachment.js';
import s from './messages.module.css';

// صفحة واحدة للمحادثات: القائمة + المحادثة المفتوحة (على الهاتف: واحدة في كل مرة)
export default function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { subscribe, status } = useChat();
  const [conversations, setConversations] = useState(null);
  const [state, setState] = useState({ loading: true, error: '' });
  const timer = useRef(null);

  const reload = useCallback(() => {
    listConversations()
      .then((result) => { setConversations(result.data); setState({ loading: false, error: '' }); })
      .catch((err) => setState({ loading: false, error: err.message }));
  }, []);
  const reloadSoon = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(reload, 300); }, [reload]);

  useEffect(() => { reload(); return () => clearTimeout(timer.current); }, [reload]);
  useEffect(() => subscribe((event) => {
    if (['message', 'deleted', 'conversations', 'resync', 'unread'].includes(event)) reloadSoon();
  }), [subscribe, reloadSoon]);
  useEffect(() => () => clearAttachmentCache(), []);

  return (
    <div className={s.chatContainer}>
    <div className={`${s.page} ${conversationId ? s.hasThread : ''}`}>
      <ConversationList
        conversations={conversations} loading={state.loading} error={state.error} activeId={conversationId}
        onRetry={reload} status={status}
        onOpened={(id) => { reload(); navigate(`/dashboard/messages/${id}`); }}
      />
      <div className={s.threadPane}>
        {conversationId ? (
          <Thread key={conversationId} conversationId={conversationId} onChanged={reloadSoon} />
        ) : (
          <div className={s.threadState}>
            <MessagesSquare size={40} aria-hidden="true" />
            <p>اختر محادثة من القائمة لعرض الرسائل</p>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
