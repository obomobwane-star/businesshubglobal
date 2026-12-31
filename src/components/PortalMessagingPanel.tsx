import { MessageSquare, Send } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/authContext';
import { authFetch } from '../lib/firebase';

interface ConversationRow {
  id: number;
  subject: string;
  type: string;
  status: string;
  lastMessageAt: string;
  clientEmail?: string;
  clientName?: string;
}

interface MessageRow {
  id: number;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
  senderName: string | null;
  senderEmail: string | null;
  senderRole: string | null;
}

export function PortalMessagingPanel({ allowCreate = true }: { allowCreate?: boolean }) {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newType, setNewType] = useState<'support' | 'project' | 'contract'>('support');
  const [creating, setCreating] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  const [replyBody, setReplyBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/portal/conversations');
      const data = (await res.json()) as { conversations?: ConversationRow[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to load conversations.');
      const list = data.conversations ?? [];
      setConversations(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadThread = useCallback(async (convId: number) => {
    try {
      const res = await authFetch(`/api/portal/conversations/${convId}/messages`);
      const data = (await res.json()) as { messages?: MessageRow[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to load thread.');
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) {
      void loadThread(selectedId);
    }
  }, [selectedId, loadThread]);

  async function handleCreateConversation(e: FormEvent) {
    e.preventDefault();
    if (newSubject.trim().length < 3 || newMessage.trim().length < 2) return;
    setCreating(true);
    setError('');
    try {
      const res = await authFetch('/api/portal/conversations', {
        method: 'POST',
        body: JSON.stringify({
          subject: newSubject.trim(),
          type: newType,
          message: newMessage.trim(),
        }),
      });
      const data = (await res.json()) as { conversation?: ConversationRow; error?: string };
      if (!res.ok || !data.conversation) throw new Error(data.error || 'Could not start thread.');
      setNewSubject('');
      setNewMessage('');
      setShowNewForm(false);
      setSelectedId(data.conversation.id);
      await loadConversations();
      await loadThread(data.conversation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start conversation.');
    } finally {
      setCreating(false);
    }
  }

  async function handleSendReply(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !replyBody.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await authFetch(`/api/portal/conversations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody.trim(), isInternalNote }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to send message.');
      setReplyBody('');
      setIsInternalNote(false);
      await loadThread(selectedId);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {allowCreate && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowNewForm((p) => !p)}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer"
          >
            {showNewForm ? 'Cancel' : 'New Conversation'}
          </button>
        </div>
      )}

      {showNewForm && (
        <form onSubmit={handleCreateConversation} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Subject"
              className="sm:col-span-2 rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              required
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as 'support' | 'project' | 'contract')}
              className="rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            >
              <option value="support">Support Inquiry</option>
              <option value="project">Project Discussion</option>
              <option value="contract">Contract Question</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Write your message..."
            className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            required
          />
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-[#1E4E8C] text-white hover:bg-[#0D1C33] cursor-pointer"
          >
            {creating ? 'Sending...' : 'Start Conversation'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E5E0D6] rounded-lg bg-white overflow-hidden min-h-[420px]">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E5E0D6] divide-y divide-[#EFECE6] max-h-[520px] overflow-y-auto">
          {loading ? (
            <p className="p-5 text-sm text-[#667080]">Loading conversations...</p>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center space-y-2 text-sm text-[#667080]">
              <MessageSquare className="w-6 h-6 mx-auto text-slate-300" />
              <p>No conversations yet.</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  selectedId === conv.id ? 'bg-[#F2EFE9]' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <p className="text-sm font-semibold text-[#0D1C33] truncate">{conv.subject}</p>
                <p className="text-xs text-[#667080] mt-0.5 capitalize">
                  {conv.type}
                  {conv.clientName || conv.clientEmail ? ` · ${conv.clientName || conv.clientEmail}` : ''}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {new Date(conv.lastMessageAt).toLocaleString()}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-8 flex flex-col">
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#667080]">
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#667080]">No messages in this thread yet.</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-4 rounded-lg border text-sm ${
                        m.isInternalNote
                          ? 'bg-amber-50 border-amber-200'
                          : m.senderRole === 'client'
                          ? 'bg-[#FAF9F6] border-[#E5E0D6]'
                          : 'bg-[#0D1C33]/[0.03] border-[#D4CDC0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#667080] mb-1.5">
                        <span className="font-semibold text-[#0D1C33]">
                          {m.senderName || m.senderEmail || 'User'}
                          {m.isInternalNote ? ' · Internal Note' : ''}
                          {m.senderRole && m.senderRole !== 'client' ? ` · ${m.senderRole}` : ''}
                        </span>
                        <span className="tabular-nums">{new Date(m.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-[#364354] leading-relaxed">{m.body}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendReply} className="border-t border-[#E5E0D6] p-4 space-y-3 bg-[#FAF9F6]">
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a reply..."
                  className="w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2 text-sm"
                  required
                />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    {profile && profile.role !== 'client' && (
                      <label className="inline-flex items-center gap-2 text-xs text-[#435061] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isInternalNote}
                          onChange={(e) => setIsInternalNote(e.target.checked)}
                        />
                        Internal team note (hidden from client)
                      </label>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={sending || !replyBody.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sending ? 'Sending...' : 'Send'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
