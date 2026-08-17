'use client';

import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Wallet, ArrowUp, ExternalLink, Bell, Hand,
  ImagePlus, ImageIcon, Pencil, Trash2,
  AlertTriangle, Send,
} from 'lucide-react';
import { ref, onChildAdded, push, onValue, get, update, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import {
  useAppStore, t, SITE_NAME,
  type ChatMessage as ChatMessageType,
  type UserData,
  type Language,
  type UserRole,
} from '@/lib/store';
import { RoleBadge } from '@/components/shared/app-shell';
import { NotificationBanner } from '@/components/dashboard/notification-banner';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

// ---------- Constants ----------
const STAFF_ROLES: UserRole[] = ['staff', 'moderator', 'admin', 'high_management', 'developer'];
const MAX_MESSAGES = 80;

// ---------- Helpers ----------
function formatRupiah(n: number): string {
  return 'Rp.' + n.toLocaleString('id-ID');
}

function formatTime(ts: number): string {
  return format(ts, 'HH:mm');
}

// ---------- ChatMessage (memoized) ----------
interface ChatMessageProps {
  msg: ChatMessageType;
  isOwn: boolean;
  canModerate: boolean;
  lang: Language;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onImageClick: (url: string) => void;
  isEditing: boolean;
  isDeleteConfirm: boolean;
  onEditSave: (id: string, newText: string) => void;
  onEditCancel: () => void;
  onDeleteConfirm: () => void;
  onDeleteCancel: () => void;
}

const ChatMessage = memo(function ChatMessage({
  msg, isOwn, canModerate, lang,
  onEdit, onDelete, onImageClick,
  isEditing, isDeleteConfirm,
  onEditSave, onEditCancel,
  onDeleteConfirm, onDeleteCancel,
}: ChatMessageProps) {
  const [hovered, setHovered] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);

  const showActions = hovered && (isOwn || canModerate) && !isEditing && !isDeleteConfirm;

  const getEditValue = useCallback(() => {
    return editInputRef.current?.value.trim() || '';
  }, []);

  const handleEditKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = getEditValue();
      if (val) onEditSave(msg.id, val);
    } else if (e.key === 'Escape') {
      onEditCancel();
    }
  }, [msg.id, onEditSave, onEditCancel, getEditValue]);

  return (
    <div
      className={cn('chat-msg group flex gap-2.5', isOwn && 'flex-row-reverse')}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Avatar className={cn('w-8 h-8 shrink-0', isOwn && 'order-1')}>
        <AvatarFallback className={cn(
          'text-xs font-bold',
          isOwn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
        )}>
          {(msg.displayName || msg.username).substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className={cn('max-w-[75%] space-y-1 min-w-0', isOwn && 'text-right')}>
        {/* Name + role + time */}
        <div className={cn('flex items-center gap-1.5', isOwn && 'justify-end')}>
          <span className="text-xs font-semibold text-primary truncate">
            {msg.displayName || msg.username}
          </span>
          {msg.role && msg.role !== 'user' && <RoleBadge role={msg.role} />}
          <span className="text-[10px] text-muted-foreground shrink-0">
            {formatTime(msg.timestamp)}
          </span>
        </div>

        {/* Edit mode */}
        {isEditing ? (
          <div className={cn(
            'inline-block rounded-2xl px-3 py-2 bg-secondary',
            isOwn && 'rounded-tr-md',
            !isOwn && 'rounded-tl-md',
          )}>
            <Input
              key={`edit-${msg.id}`}
              ref={editInputRef}
              defaultValue={msg.message}
              onKeyDown={handleEditKeyDown}
              className="h-7 text-sm"
              autoFocus
            />
            <div className="flex gap-1 mt-1.5">
              <Button
                size="sm" variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => { const v = getEditValue(); if (v) onEditSave(msg.id, v); }}
              >
                {t(lang, 'save')}
              </Button>
              <Button
                size="sm" variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={onEditCancel}
              >
                {t(lang, 'cancel')}
              </Button>
            </div>
          </div>
        ) : (
          /* Message bubble */
          <div className="relative inline-block">
            <div className={cn(
              'inline-block rounded-2xl px-3.5 py-2 text-sm break-words',
              isOwn
                ? 'bg-primary text-primary-foreground rounded-tr-md'
                : 'bg-secondary text-secondary-foreground rounded-tl-md',
            )}>
              {msg.message}
              {msg.imageUrl && (
                <div
                  className="chat-img-wrap mt-1.5"
                  onClick={() => onImageClick(msg.imageUrl)}
                >
                  <img src={msg.imageUrl} alt="" loading="lazy" />
                </div>
              )}
              {msg.edited && (
                <span className="text-[10px] opacity-60 ml-1">(edited)</span>
              )}
            </div>

            {/* Hover actions */}
            {showActions && (
              <div className={cn(
                'absolute top-0 flex gap-0.5',
                isOwn ? '-left-14' : '-right-14',
              )}>
                <button
                  onClick={() => onEdit(msg.id)}
                  className="w-7 h-7 flex items-center justify-center rounded-md bg-card border border-border hover:bg-accent transition-colors shadow-sm"
                  title={t(lang, 'editMessage')}
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  onClick={() => onDelete(msg.id)}
                  className="w-7 h-7 flex items-center justify-center rounded-md bg-card border border-border hover:bg-destructive/10 hover:text-destructive transition-colors shadow-sm"
                  title={t(lang, 'deleteMessage')}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Delete confirmation */}
            {isDeleteConfirm && (
              <div className={cn(
                'absolute top-full mt-1 p-2.5 rounded-lg bg-card border border-border shadow-lg z-10',
                isOwn ? 'right-0' : 'left-0',
              )}>
                <p className="text-xs text-muted-foreground whitespace-nowrap mb-1.5">
                  {t(lang, 'deleteMessage')}?
                </p>
                <div className="flex gap-1.5">
                  <Button
                    size="sm" variant="destructive"
                    className="h-6 px-2.5 text-xs"
                    onClick={onDeleteConfirm}
                  >
                    {t(lang, 'delete')}
                  </Button>
                  <Button
                    size="sm" variant="ghost"
                    className="h-6 px-2.5 text-xs"
                    onClick={onDeleteCancel}
                  >
                    {t(lang, 'cancel')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

// ---------- DashboardPage ----------
export default function DashboardPage() {
  const { user, setMainTab } = useAppStore();
  const lang: Language = user?.language || 'id';

  // Firebase state
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [activeSenderCount, setActiveSenderCount] = useState(0);
  const [senderInactive, setSenderInactive] = useState(false);
  const [unreadNotif, setUnreadNotif] = useState(false);

  // UI state
  const [newMsg, setNewMsg] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const initialLoadDone = useRef(false);
  const deleteConfirmIdRef = useRef<string | null>(null);

  const isStaffPlus = userData ? STAFF_ROLES.includes(userData.role) : false;

  // ---------- Firebase listeners ----------

  // Live user data (balance, role)
  useEffect(() => {
    if (!user) return;
    const unsub = onValue(ref(db, `users/${user.username}`), (snap) => {
      if (snap.exists()) setUserData(snap.val() as UserData);
    });
    return () => unsub();
  }, [user]);

  // Global senders active count
  useEffect(() => {
    const unsub = onValue(ref(db, 'globalSenders'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        let count = 0;
        for (const key of Object.keys(data)) {
          if (data[key].status === 'active') count++;
        }
        setActiveSenderCount(count);
      } else {
        setActiveSenderCount(0);
      }
    });
    return () => unsub();
  }, []);

  // Global sender status check
  useEffect(() => {
    const unsub = onValue(ref(db, 'globalSenderStatus'), (snap) => {
      setSenderInactive(snap.val() === 'inactive');
    });
    return () => unsub();
  }, []);

  // Initial chat load (last 80 messages)
  useEffect(() => {
    const chatRef = ref(db, 'globalChat');
    get(chatRef).then((snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: ChatMessageType[] = [];
        for (const [id, val] of Object.entries(data)) {
          list.push({ ...(val as Omit<ChatMessageType, 'id'>), id });
        }
        list.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(list.slice(-MAX_MESSAGES));
        initialLoadDone.current = true;
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'instant' }), 100);
      } else {
        initialLoadDone.current = true;
      }
    });
  }, []);

  // New chat messages (real-time)
  useEffect(() => {
    const chatRef = ref(db, 'globalChat');
    const unsub = onChildAdded(chatRef, (snap) => {
      if (!initialLoadDone.current) return;
      const val = snap.val() as Omit<ChatMessageType, 'id'>;
      setMessages((prev) => {
        if (prev.some((m) => m.id === snap.key)) return prev;
        const updated = [...prev, { ...val, id: snap.key || '' }];
        if (updated.length > MAX_MESSAGES) return updated.slice(-MAX_MESSAGES);
        return updated;
      });
    });
    return () => unsub();
  }, []);

  // Unread notifications
  useEffect(() => {
    if (!user) return;
    const unsub = onValue(ref(db, 'notifications'), (snap) => {
      const data = snap.val();
      if (!data) { setUnreadNotif(false); return; }
      let hasUnread = false;
      for (const key of Object.keys(data)) {
        const n = data[key];
        if (
          !n.read &&
          (n.targetUsers === 'all' ||
            (Array.isArray(n.targetUsers) && n.targetUsers.includes(user.username)))
        ) {
          hasUnread = true;
          break;
        }
      }
      setUnreadNotif(hasUnread);
    });
    return () => unsub();
  }, [user]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (initialLoadDone.current) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  // ---------- Handlers ----------

  const sendMessage = useCallback(async () => {
    if (!user || !newMsg.trim()) return;
    const dName = userData?.displayName || user.displayName || user.username;
    const role = userData?.role || user.role || 'user';
    await push(ref(db, 'globalChat'), {
      username: user.username,
      displayName: dName,
      message: newMsg.trim(),
      imageUrl: '',
      timestamp: Date.now(),
      role,
      edited: false,
    });
    setNewMsg('');
  }, [user, userData, newMsg]);

  const sendImageMessage = useCallback(async () => {
    if (!user || !imageUrl.trim()) return;
    const dName = userData?.displayName || user.displayName || user.username;
    const role = userData?.role || user.role || 'user';
    await push(ref(db, 'globalChat'), {
      username: user.username,
      displayName: dName,
      message: '',
      imageUrl: imageUrl.trim(),
      timestamp: Date.now(),
      role,
      edited: false,
    });
    setImageUrl('');
    setShowImageInput(false);
  }, [user, userData, imageUrl]);

  const handleEditStart = useCallback((id: string) => {
 setEditingMsgId(id);
    setDeleteConfirmId(null);
  }, []);

  const handleEditSave = useCallback(async (id: string, newText: string) => {
    if (!newText) return;
    await update(ref(db, `globalChat/${id}`), { message: newText, edited: true });
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, message: newText, edited: true } : m)),
    );
    setEditingMsgId(null);
  }, []);

  const handleEditCancel = useCallback(() => {
    setEditingMsgId(null);
  }, []);

  const handleDeleteStart = useCallback((id: string) => {
    setEditingMsgId(null);
    setDeleteConfirmId(id);
    deleteConfirmIdRef.current = id;
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    const id = deleteConfirmIdRef.current;
    if (!id) return;
    await remove(ref(db, `globalChat/${id}`));
    setMessages((prev) => prev.filter((m) => m.id !== id));
    deleteConfirmIdRef.current = null;
    setDeleteConfirmId(null);
  }, []);

  const handleDeleteCancel = useCallback(() => {
    deleteConfirmIdRef.current = null;
    setDeleteConfirmId(null);
  }, []);

  const handleImageClick = useCallback((url: string) => {
    setExpandedImage(url);
  }, []);

  // ---------- Derived ----------
  const displayName = userData?.displayName || user?.displayName || user?.username || 'User';
  const balance = userData?.balance ?? user?.balance ?? 0;

  // ---------- Render ----------
  return (
    <div className="flex flex-col gap-3 h-[calc(100dvh-8.5rem)] md:h-[calc(100dvh-6.5rem)]">
      {/* Header */}
      <div className="flex items-start justify-between shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Hand className="w-7 h-7 text-primary" />
            Halo, {displayName}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t(lang, 'greeting')} {SITE_NAME}
          </p>
        </div>
        <button
          onClick={() => setMainTab('notifikasi')}
          className="relative p-2 rounded-lg hover:bg-secondary transition-colors mt-1"
          aria-label={t(lang, 'notifications')}
        >
          <Bell className="w-5 h-5 text-muted-foreground" />
          {unreadNotif && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-destructive rounded-full ring-2 ring-background" />
          )}
        </button>
      </div>

      {/* Notification Banner */}
      <div className="shrink-0">
        <NotificationBanner />
      </div>

      {/* Balance Card */}
      <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/10 to-transparent shrink-0">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="w-5 h-5 text-primary" />
            {t(lang, 'balanceLabel')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-primary">{formatRupiah(balance)}</p>
          <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <div className="flex items-center gap-1.5">
              <Send className="w-4 h-4" />
              <span>
                {t(lang, 'globalSenderActive')}:{' '}
                <strong className="text-foreground">{activeSenderCount}</strong>
              </span>
            </div>
            {senderInactive && (
              <div className="flex items-center gap-1 text-destructive text-xs font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{t(lang, 'inactive')}</span>
              </div>
            )}
          </div>
          <div className="mt-3 p-3 rounded-lg bg-primary/5 border border-primary/10">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
              <Wallet className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{t(lang, 'topUpInfo')}</span>
              <a
                href="https://t.me/SamuVloezz"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
              >
                @SamuVloezz <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-muted-foreground">- {t(lang, 'realDev')}</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Global Chat */}
      <Card className="border-2 border-primary/20 flex-1 min-h-0 flex flex-col overflow-hidden">
        <CardHeader className="pb-2 shrink-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Send className="w-5 h-5 text-primary" />
            {t(lang, 'chatGlobal')}
          </CardTitle>
        </CardHeader>
        <div className="flex-1 min-h-0 flex flex-col px-4 pb-4">
          {/* Messages */}
          <ScrollArea className="flex-1 custom-scrollbar">
            <div className="space-y-3 pb-2">
              {messages.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-8">
                  {t(lang, 'noMessages')}
                </p>
              )}
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  msg={msg}
                  isOwn={msg.username === user?.username}
                  canModerate={isStaffPlus}
                  lang={lang}
                  onEdit={handleEditStart}
                  onDelete={handleDeleteStart}
                  onImageClick={handleImageClick}
                  isEditing={editingMsgId === msg.id}
                  isDeleteConfirm={deleteConfirmId === msg.id}
                  onEditSave={handleEditSave}
                  onEditCancel={handleEditCancel}
                  onDeleteConfirm={handleDeleteConfirm}
                  onDeleteCancel={handleDeleteCancel}
                />
              ))}
              <div ref={chatEndRef} />
            </div>
          </ScrollArea>

          {/* Input area */}
          <div className="shrink-0 pt-2 border-t border-border space-y-2">
            {showImageInput && (
              <div className="flex gap-2">
                <Input
                  placeholder={t(lang, 'photoUrl')}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendImageMessage()}
                  className="flex-1 h-9 text-sm"
                />
                <Button
                  onClick={sendImageMessage}
                  disabled={!imageUrl.trim()}
                  size="icon"
                  className="shrink-0 h-9 w-9"
                >
                  <ImageIcon className="w-4 h-4" />
                </Button>
              </div>
            )}
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                className={cn('shrink-0 h-9 w-9', showImageInput && 'text-primary')}
                onClick={() => setShowImageInput((prev) => !prev)}
              >
                <ImagePlus className="w-4 h-4" />
              </Button>
              <Input
                placeholder={t(lang, 'typeMessage')}
                value={newMsg}
                onChange={(e) => setNewMsg(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                className="flex-1 h-9 text-sm"
              />
              <Button
                onClick={sendMessage}
                disabled={!newMsg.trim()}
                size="icon"
                className="shrink-0 h-9 w-9"
              >
                <ArrowUp className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Expanded Image Overlay */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setExpandedImage(null)}
        >
          <img
            src={expandedImage}
            alt=""
            className="max-w-[80vw] max-h-[80vh] rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
