import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, BellOff, BellRing, BookOpenCheck, Search, Users, X } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import ConfirmDialog from '../../../components/dashboard/ConfirmDialog.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import {
  deleteChatMessage, getChatReceipts, getConversation, getStoredUser, listMessages, markConversationRead, muteConversation, reactToChatMessage, searchMessages, sendChatMessage, uploadChatAttachment,
} from '../../../services/api.js';
import { useChat } from '../../../context/ChatContext.jsx';
import ReceiptsDialog from './ReceiptsDialog.jsx';
import MessageBubble from './MessageBubble.jsx';
import Composer from './Composer.jsx';
import { dayLabel, formatListTime, mediaDuration, newClientKey, REACTIONS, ROLE_LABELS, sameDay } from './chatUtils.js';
import s from './messages.module.css';
import Loader from '../../../components/ui/Loader.jsx';

const NEAR_BOTTOM = 120;

export default function Thread({ conversationId, onChanged }) {
  const me = String(getStoredUser()?.id || getStoredUser()?._id || '');
  const { subscribe, refreshUnread } = useChat();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState({ loading: true, error: '', older: false });
  const [replyTo, setReplyTo] = useState(null);
  const [newBelow, setNewBelow] = useState(0);
  const [membersOpen, setMembersOpen] = useState(false);
  const [muteOpen, setMuteOpen] = useState(false);
  const [search, setSearch] = useState(null); // null = مغلق
  const [highlight, setHighlight] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null); // { message, busy, error }
  const [info, setInfo] = useState(null); // رسالة نعرض من شافها
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);
  const setMute = async (duration) => {
    try {
      const result = await muteConversation(conversationId, duration);
      setConversation((current) => ({ ...current, ...result }));
      window.dispatchEvent(new CustomEvent('waed:chat-mute-changed', { detail: { conversationId, ...result } }));
      setMuteOpen(false);
      setToast({ type: 'success', text: result.muted ? 'تم كتم إشعارات المحادثة' : 'تم إلغاء كتم المحادثة' });
      onChanged?.();
    } catch (error) { setToast({ type: 'error', text: error.message }); }
  };
  const scroller = useRef(null);
  const topSentinel = useRef(null);
  const stickBottom = useRef(true);
  const restore = useRef(null);
  // واقف عند آخر المحادثة؟ بيتفك لما المستخدم يطلع لفوق بنفسه بس (مش لما كارت يكبر بعد تحميله)
  const pinned = useRef(true);
  const lastTop = useRef(0);
  const files = useRef(new Map()); // clientKey → { file, voice, duration, attachmentId }
  const readTimer = useRef(null);

  const isNearBottom = () => {
    const el = scroller.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
  };
  const scrollToBottom = (smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setNewBelow(0);
  };

  const markRead = useCallback(() => {
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      markConversationRead(conversationId).then(() => { refreshUnread(); onChanged?.(); }).catch(() => {});
    }, 600);
  }, [conversationId, refreshUnread, onChanged]);

  // دمج رسالة (من الخادم أو الحدث الفوري) مع الرسائل المحلية المعلقة بنفس clientKey
  const merge = useCallback((incoming) => {
    setMessages((list) => {
      const byId = list.findIndex((m) => String(m.id) === String(incoming.id));
      if (byId >= 0) { const next = [...list]; next[byId] = { ...list[byId], ...incoming, status: 'sent', localUrl: list[byId].localUrl }; return next; }
      const byKey = incoming.clientKey ? list.findIndex((m) => m.clientKey === incoming.clientKey) : -1;
      if (byKey >= 0) { const next = [...list]; next[byKey] = { ...incoming, status: 'sent', localUrl: list[byKey].localUrl }; return next; }
      return [...list, { ...incoming, status: 'sent' }];
    });
  }, []);

  // الحالة الأولية "تحميل"، وإعادة التحميل (بعد انقطاع الاتصال) تتم في الخلفية دون إخفاء الرسائل
  const load = useCallback(async () => {
    try {
      const [detail, page] = await Promise.all([getConversation(conversationId), listMessages(conversationId)]);
      setConversation(detail);
      setMessages(page.data.map((m) => ({ ...m, status: 'sent' })));
      setHasMore(page.hasMore);
      setState({ loading: false, error: '', older: false });
      stickBottom.current = true;
      markRead();
    } catch (err) {
      setState({ loading: false, error: err.status === 404 ? 'هذه المحادثة غير متاحة لك.' : err.message, older: false });
    }
  }, [conversationId, markRead]);

  // المكون يُعاد إنشاؤه لكل محادثة (key في الصفحة) فلا حاجة لتصفير الحالة هنا
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  // وقت مرجعي لنافذة الحذف (يتحدث كل 30 ثانية بدل حسابه أثناء العرض)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  // بعد التحميل الأول أو الرسائل الجديدة: الالتصاق بالأسفل. بعد تحميل الأقدم: الحفاظ على موضع القراءة.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (restore.current !== null) {
      el.scrollTop = el.scrollHeight - restore.current;
      restore.current = null;
    } else if (stickBottom.current) {
      el.scrollTop = el.scrollHeight;
      pinned.current = true;
    }
  }, [messages]);

  // الصور والكروت بتاخد مساحتها بعد الرسم: نفضل عند آخر رسالة طول ما المستخدم واقف عندها
  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => { if (pinned.current) el.scrollTop = el.scrollHeight; });
    [...el.children].forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [messages, state.loading]);

  const loadOlder = useCallback(async () => {
    if (!hasMore || state.older || !messages.length) return false;
    setState((st) => ({ ...st, older: true }));
    try {
      const first = messages.find((m) => m.status === 'sent');
      const page = await listMessages(conversationId, { before: first?.id });
      restore.current = scroller.current ? scroller.current.scrollHeight - scroller.current.scrollTop : null;
      stickBottom.current = false;
      setMessages((list) => [...page.data.map((m) => ({ ...m, status: 'sent' })).filter((m) => !list.some((x) => String(x.id) === String(m.id))), ...list]);
      setHasMore(page.hasMore);
      return page.hasMore;
    } catch {
      return false;
    } finally {
      setState((st) => ({ ...st, older: false }));
    }
  }, [conversationId, hasMore, messages, state.older]);

  // تحميل الأقدم تلقائيًا عند الوصول لأعلى القائمة
  useEffect(() => {
    const target = topSentinel.current;
    if (!target || !hasMore) return undefined;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && loadOlder(), { root: scroller.current, rootMargin: '200px 0px 0px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadOlder]);

  // بعد انقطاع: يضيف ما فات في مكانه، ولا يغيّر موضع القراءة ولا الرسائل التي لم تُرسل بعد
  const resync = useCallback(async () => {
    try {
      const [detail, page] = await Promise.all([getConversation(conversationId), listMessages(conversationId)]);
      stickBottom.current = isNearBottom();
      setConversation(detail);
      setMessages((list) => {
        const fresh = page.data.map((m) => ({ ...m, status: 'sent' }));
        const same = (a, b) => String(a.id) === String(b.id) || (a.clientKey && a.clientKey === b.clientKey);
        const waiting = list.filter((m) => m.status !== 'sent' && !fresh.some((x) => same(x, m)));
        const start = list.findIndex((m) => same(m, fresh[0] || {}));
        return [...(start > 0 ? list.slice(0, start).filter((m) => m.status === 'sent') : []), ...fresh, ...waiting];
      });
      if (stickBottom.current) markRead();
    } catch { /* المحاولة التالية مع عودة الاتصال */ }
  }, [conversationId, markRead]);

  // علامات القراءة والوصول تتحدث مع أحداث الأعضاء، بطلب واحد للأحداث المتقاربة
  const receiptsTimer = useRef(null);
  const refreshReceipts = useCallback(() => {
    clearTimeout(receiptsTimer.current);
    receiptsTimer.current = setTimeout(() => getChatReceipts(conversationId).then((receipts) => setConversation((c) => (c ? { ...c, receipts } : c))).catch(() => {}), 250);
  }, [conversationId]);
  useEffect(() => () => clearTimeout(receiptsTimer.current), []);

  const setReactions = useCallback((id, reactions) => {
    // تفاعل على آخر رسالة لا يخفيها أسفل الشاشة
    stickBottom.current = isNearBottom();
    setMessages((list) => list.map((m) => (String(m.id) === String(id) ? { ...m, reactions } : m)));
  }, []);

  // الأحداث الفورية
  useEffect(() => subscribe((event, data) => {
    if (event === 'resync') { if (state.error) load(); else resync(); return; }
    if (String(data?.conversationId) !== String(conversationId)) return;
    if (event === 'message') {
      const mine = String(data.message.sender?.id) === me;
      const near = isNearBottom();
      stickBottom.current = near || mine;
      merge(data.message);
      if (!mine) {
        if (near) markRead(); else setNewBelow((n) => n + 1);
      }
    } else if (event === 'deleted') {
      setMessages((list) => list.map((m) => (String(m.id) === String(data.messageId) ? { ...m, deleted: true, text: null, attachment: null } : m)));
    } else if (event === 'reaction') {
      setReactions(data.messageId, data.reactions);
    } else if (event === 'attachment') {
      // نتيجة فحص الفيروسات وصلت: تحديث حالة المرفق في الرسائل المعروضة
      setMessages((list) => list.map((m) => (m.attachment && String(m.attachment.id) === String(data.attachmentId) ? { ...m, attachment: { ...m.attachment, scanStatus: data.scanStatus } } : m)));
    } else if (event === 'read' || event === 'delivered') {
      refreshReceipts();
    } else if (event === 'conversations') {
      getConversation(conversationId).then(setConversation).catch(() => setState({ loading: false, error: 'لم تعد عضوًا في هذه المحادثة.', older: false }));
    }
  }), [subscribe, conversationId, me, merge, markRead, load, resync, refreshReceipts, state.error, setReactions]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && isNearBottom() && markRead();
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); clearTimeout(readTimer.current); };
  }, [markRead]);

  const onScroll = () => {
    const top = scroller.current?.scrollTop ?? 0;
    if (isNearBottom()) pinned.current = true;
    else if (top < lastTop.current) pinned.current = false;
    lastTop.current = top;
    if (isNearBottom()) { if (newBelow) { setNewBelow(0); markRead(); } }
  };

  // ===== الإرسال =====
  const local = (extra) => ({
    id: `local-${extra.clientKey}`, sender: { id: me, name: getStoredUser()?.name, role: getStoredUser()?.role },
    createdAt: new Date().toISOString(), text: '', attachment: null, replyTo: replyTo ? { id: replyTo.id, senderName: replyTo.sender?.name, text: replyTo.text, attachmentKind: replyTo.attachment?.kind } : null, ...extra,
  });
  const patch = (clientKey, changes) => setMessages((list) => list.map((m) => (m.clientKey === clientKey ? { ...m, ...changes } : m)));

  const deliver = async (clientKey, body) => {
    try {
      const saved = await sendChatMessage(conversationId, { ...body, clientKey });
      merge(saved);
      files.current.delete(clientKey);
      onChanged?.();
    } catch (err) {
      patch(clientKey, { status: 'failed', error: err.message });
    }
  };

  const sendText = (text) => {
    const clientKey = newClientKey();
    const replyId = replyTo?.id;
    stickBottom.current = true;
    setMessages((list) => [...list, local({ clientKey, text, status: 'sending', replyToId: replyId })]);
    setReplyTo(null);
    deliver(clientKey, { text, replyTo: replyId });
  };

  const uploadAndSend = async (clientKey) => {
    const job = files.current.get(clientKey);
    if (!job) return;
    try {
      if (!job.attachmentId) {
        patch(clientKey, { status: 'uploading', progress: 0, error: '' });
        const duration = job.duration ?? (/^(video|audio)\//.test(job.file.type) ? await mediaDuration(job.file) : undefined);
        const att = await uploadChatAttachment(conversationId, job.file, { voice: job.voice, duration, onProgress: (p) => patch(clientKey, { progress: p }) });
        job.attachmentId = att.id;
        patch(clientKey, { attachment: { ...att }, status: 'sending' });
      } else patch(clientKey, { status: 'sending', error: '' });
      await deliver(clientKey, { attachmentId: job.attachmentId, replyTo: job.replyTo });
    } catch (err) {
      patch(clientKey, { status: 'failed', error: err.message || 'تعذر رفع الملف' });
    }
  };

  const sendFile = (file, kind, { voice = false, duration } = {}) => {
    const clientKey = newClientKey();
    const localUrl = ['image', 'video', 'audio', 'voice'].includes(kind) ? URL.createObjectURL(file) : null;
    files.current.set(clientKey, { file, voice, duration, replyTo: replyTo?.id });
    stickBottom.current = true;
    setMessages((list) => [...list, local({ clientKey, status: 'uploading', progress: 0, localUrl, attachment: { id: null, kind, name: file.name, size: file.size, duration: duration || null } })]);
    setReplyTo(null);
    uploadAndSend(clientKey);
  };

  const sendVoice = ({ blob, duration, name }) => {
    const file = new File([blob], name, { type: blob.type });
    sendFile(file, 'voice', { voice: true, duration });
  };

  const retry = (message) => {
    if (files.current.has(message.clientKey)) uploadAndSend(message.clientKey);
    else { patch(message.clientKey, { status: 'sending', error: '' }); deliver(message.clientKey, { text: message.text, replyTo: message.replyToId }); }
  };
  const cancel = (message) => {
    files.current.delete(message.clientKey);
    setMessages((list) => list.filter((m) => m.clientKey !== message.clientKey || m.status === 'sent'));
  };

  const react = async (message, emoji) => {
    const before = message.reactions || [];
    // يظهر فورًا، والخادم يرسل النتيجة النهائية للجميع
    const others = before.map((r) => ({ ...r, users: r.users.filter((id) => String(id) !== me) }));
    const next = REACTIONS.map(([key]) => {
      const users = [...(others.find((r) => r.emoji === key)?.users || []), ...(key === emoji ? [me] : [])];
      return { emoji: key, count: users.length, users };
    }).filter((r) => r.count);
    setReactions(message.id, next);
    try {
      setReactions(message.id, (await reactToChatMessage(message.id, emoji)).reactions);
    } catch (error) {
      setReactions(message.id, before);
      setToast({ type: 'error', text: error.message });
    }
  };

  // الحذف بعد تأكيد داخل المنصة فقط (نفس الـAPI ونفس قواعد الصلاحية في الخادم)
  const remove = (message) => setPendingDelete({ message, busy: false, error: '' });
  const deleting = useRef(false); // يمنع الطلب المكرر حتى لو تكرر الضغط قبل إعادة الرسم
  const confirmDelete = async () => {
    if (!pendingDelete || deleting.current) return;
    deleting.current = true;
    const { message } = pendingDelete;
    setPendingDelete((p) => ({ ...p, busy: true, error: '' }));
    try {
      await deleteChatMessage(message.id);
      setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, deleted: true, text: null, attachment: null } : m)));
      setPendingDelete(null);
      setToast({ type: 'success', text: 'تم حذف الرسالة' });
      onChanged?.();
    } catch (err) {
      setPendingDelete((p) => (p ? { ...p, busy: false, error: err.message || 'تعذر حذف الرسالة. حاول مرة أخرى.' } : p));
    } finally {
      deleting.current = false;
    }
  };

  // الانتقال لرسالة (من البحث أو الاقتباس): تحميل الأقدم حتى نجدها
  const jumpTo = async (id) => {
    let tries = 0;
    let more = hasMore;
    while (!document.getElementById(`msg-${id}`) && more && tries < 15) {
      more = await loadOlder();
      tries += 1;
      await new Promise((r) => setTimeout(r, 60));
    }
    const el = document.getElementById(`msg-${id}`);
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setHighlight(String(id));
      setTimeout(() => setHighlight(null), 2000);
    }
  };

  if (state.loading && !conversation) return <div className={s.threadState}><Loader text="جاري تحميل المحادثة" /></div>;
  if (state.error) {
    return (
      <div className={s.threadState} role="alert">
        <p>{state.error}</p>
        <Link to="/dashboard/messages" className={s.secondaryBtn}>العودة للمحادثات</Link>
      </div>
    );
  }

  const group = conversation.type !== 'direct';
  const windowMs = (conversation.deleteWindowMinutes || 15) * 60000;
  const readAt = Date.parse(conversation.receipts?.readAt) || 0;
  const deliveredAt = Date.parse(conversation.receipts?.deliveredAt) || 0;
  const placeholder = conversation.type === 'halaqa' ? 'اكتب رسالة لمجموعة الحلقة...' : 'اكتب رسالتك...';

  return (
    <section className={s.thread} aria-label={`محادثة ${conversation.title}`}>
      <header className={s.threadHead}>
        <Link to="/dashboard/messages" className={`${s.iconBtn} ${s.backBtn}`} aria-label="العودة للمحادثات"><ArrowRight size={20} aria-hidden="true" /></Link>
        <span className={`${s.avatar} ${group ? s.avatarRoom : ''}`} aria-hidden="true">
          {conversation.type === 'halaqa' ? <BookOpenCheck size={18} /> : group ? <Users size={18} /> : (conversation.title || '?').trim().charAt(0)}
        </span>
        <div className={s.threadTitle}>
          <h2>{conversation.title}</h2>
          {group ? (
            <button type="button" className={s.membersBtn} onClick={() => setMembersOpen(true)}>{conversation.subtitle} · {conversation.memberCount} عضو</button>
          ) : <span className={s.subtle}>{conversation.subtitle}</span>}
        </div>
        <div className={s.threadActions}>
          <button type="button" className={s.iconBtn} onClick={() => setMuteOpen(true)} aria-label={conversation.muted ? 'إلغاء كتم المحادثة' : 'كتم المحادثة'} title={conversation.muted ? 'إلغاء الكتم' : 'كتم الإشعارات'} aria-pressed={conversation.muted}>
            {conversation.muted ? <BellOff size={19} aria-hidden="true" /> : <BellRing size={19} aria-hidden="true" />}
          </button>
          <button type="button" className={s.iconBtn} onClick={() => setSearch(search === null ? { q: '', results: null } : null)} aria-label="البحث في المحادثة" title="البحث في المحادثة" aria-pressed={search !== null}>
            {search === null ? <Search size={19} aria-hidden="true" /> : <X size={19} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {search !== null && <SearchPanel conversationId={conversationId} search={search} setSearch={setSearch} onPick={(id) => { setSearch(null); jumpTo(id); }} />}
      {conversation.muted && <div className={s.statusBanner} role="status">إشعارات هذه المحادثة مكتومة{conversation.mutedUntil ? ` حتى ${formatListTime(conversation.mutedUntil)}` : ''}.</div>}
      {conversation.status !== 'active' && <div className={s.statusBanner} role="status">{conversation.reason}</div>}

      <div className={s.messages} ref={scroller} onScroll={onScroll} aria-live="polite" aria-relevant="additions">
        <div ref={topSentinel} className={s.sentinel}>{state.older && <span className={s.spinner} aria-label="جاري تحميل الرسائل الأقدم" />}</div>
        {!messages.length && (
          <div className={s.emptyThread}>
            <p>لا توجد رسائل بعد. اكتب أول رسالة 👋</p>
            {conversation.type === 'halaqa' && <small>رسائل هذه الغرفة تصل لمعلم الحلقة ومشرفها وأولياء أمور طلابها والإدارة.</small>}
            {conversation.type === 'direct' && <small>هذه محادثة خاصة بينك وبين {conversation.title} فقط.</small>}
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const mine = String(m.sender?.id) === me;
          const showDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          const showSender = group && (!prev || showDay || String(prev.sender?.id) !== String(m.sender?.id));
          const canDelete = !m.deleted && m.status === 'sent' && ((mine && now - new Date(m.createdAt).getTime() < windowMs) || conversation.canModerate);
          return (
            <Fragment key={m.clientKey ? `${m.sender?.id}-${m.clientKey}` : String(m.id)}>
              {showDay && <div className={s.dayDivider}><span>{dayLabel(m.createdAt)}</span></div>}
              <MessageBubble
                message={m} mine={mine} showSender={showSender}
                read={mine && readAt >= Date.parse(m.createdAt)} delivered={mine && deliveredAt >= Date.parse(m.createdAt)}
                onInfo={group && mine ? setInfo : undefined}
                canDelete={canDelete} highlighted={highlight === String(m.id)}
                onReply={setReplyTo} onDelete={remove} onRetry={retry} onCancel={cancel} onJump={jumpTo} me={me} onReact={conversation.canSend ? react : undefined}
              />
            </Fragment>
          );
        })}
      </div>
      {newBelow > 0 && (
        <button type="button" className={s.newBelow} onClick={() => { scrollToBottom(true); markRead(); }}>
          <ArrowDown size={15} aria-hidden="true" />{newBelow} رسالة جديدة
        </button>
      )}

      <Composer key={conversation.id} conversation={conversation} replyTo={replyTo} onCancelReply={() => setReplyTo(null)}
        onSendText={sendText} onSendFile={(file, kind) => sendFile(file, kind)} onSendVoice={sendVoice} placeholder={placeholder} />

      {pendingDelete && (
        <ConfirmDialog
          title="حذف الرسالة؟"
          description="سيتم حذف هذه الرسالة من المحادثة وستختفي لدى جميع المشاركين."
          confirmLabel="حذف الرسالة"
          busy={pendingDelete.busy}
          error={pendingDelete.error}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      {info && <ReceiptsDialog message={info} live={conversation.receipts} onClose={() => setInfo(null)} />}
      <Toast toast={toast} onDone={clearToast} />
      {muteOpen && (
        <Modal title="كتم إشعارات المحادثة" size="sm" onClose={() => setMuteOpen(false)}>
          <div className={s.muteOptions}>
            {conversation.muted && <button type="button" className={s.secondaryBtn} onClick={() => setMute('off')}>إلغاء الكتم</button>}
            <button type="button" className={s.secondaryBtn} onClick={() => setMute('hour')}>لمدة ساعة</button>
            <button type="button" className={s.secondaryBtn} onClick={() => setMute('8hours')}>لمدة 8 ساعات</button>
            <button type="button" className={s.secondaryBtn} onClick={() => setMute('24hours')}>لمدة 24 ساعة</button>
            <button type="button" className={s.secondaryBtn} onClick={() => setMute('week')}>لمدة أسبوع</button>
            <button type="button" className={s.secondaryBtn} onClick={() => setMute('forever')}>حتى ألغي الكتم</button>
          </div>
        </Modal>
      )}

      {membersOpen && (
        <Modal title={`أعضاء ${conversation.title}`} onClose={() => setMembersOpen(false)}>
          <ul className={s.memberList}>
            {conversation.members.map((m) => (
              <li key={m.id}><span className={s.avatarSm} aria-hidden="true">{m.name.trim().charAt(0)}</span><span>{m.name}</span><small>{ROLE_LABELS[m.role]}</small></li>
            ))}
          </ul>
        </Modal>
      )}
    </section>
  );
}

function SearchPanel({ conversationId, search, setSearch, onPick }) {
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const q = search.q.trim();
    if (q.length < 2) return undefined;
    const timer = setTimeout(() => {
      setBusy(true);
      searchMessages(conversationId, q)
        .then((results) => setSearch((cur) => (cur && cur.q === search.q ? { ...cur, results } : cur)))
        .catch(() => setSearch((cur) => (cur ? { ...cur, results: [] } : cur)))
        .finally(() => setBusy(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [conversationId, search.q, setSearch]);
  const q = search.q.trim();
  return (
    <div className={s.searchPanel}>
      <label className={s.searchField}>
        <Search size={16} aria-hidden="true" />
        <input ref={input} value={search.q} onChange={(e) => setSearch({ q: e.target.value, results: null })} placeholder="ابحث في رسائل هذه المحادثة" aria-label="البحث في الرسائل" />
        {busy && <span className={s.spinner} aria-hidden="true" />}
      </label>
      {q.length >= 2 && search.results && (
        <ul className={s.searchResults}>
          {search.results.length ? search.results.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => onPick(m.id)}>
                <strong>{m.sender?.name}</strong><span>{m.text}</span><small>{formatListTime(m.createdAt)}</small>
              </button>
            </li>
          )) : <li className={s.searchEmpty}>لا توجد رسائل مطابقة</li>}
        </ul>
      )}
    </div>
  );
}
