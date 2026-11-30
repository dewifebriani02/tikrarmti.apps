'use client';

import { useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Mention {
  id: string;
  name: string;
}

interface Comment {
  id: string;
  content: string;
  mentions: Mention[];
  created_at: string;
  author_name: string;
  is_mine: boolean;
  can_delete: boolean;
}

interface MentionSuggestion {
  id: string;
  full_name: string;
}

interface TestimonialSocialProps {
  testimonialId: string;
  initialLikeCount: number;
  initialLiked: boolean;
  initialCommentCount: number;
}

const MAX_LENGTH = 500;

function renderCommentContent(content: string, mentions: Mention[]) {
  if (!mentions.length) return content;

  const escaped = mentions
    .map((m) => `@${m.name}`)
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = content.split(new RegExp(`(${escaped.join('|')})`, 'g'));

  return parts.map((part, i) =>
    mentions.some((m) => `@${m.name}` === part) ? (
      <span key={i} className="font-semibold text-emerald-700">{part}</span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function TestimonialSocial({
  testimonialId,
  initialLikeCount,
  initialLiked,
  initialCommentCount,
}: TestimonialSocialProps) {
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [liked, setLiked] = useState(initialLiked);
  const [liking, setLiking] = useState(false);

  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  const [text, setText] = useState('');
  const [pickedMentions, setPickedMentions] = useState<Mention[]>([]);
  const [suggestions, setSuggestions] = useState<MentionSuggestion[]>([]);
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const toggleLike = async () => {
    if (liking) return;
    setLiking(true);
    const prevLiked = liked;
    const prevCount = likeCount;
    // optimistic update
    setLiked(!prevLiked);
    setLikeCount(prevCount + (prevLiked ? -1 : 1));
    try {
      const res = await fetch(`/api/alumni/testimonials/${testimonialId}/like`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal');
      setLiked(data.liked);
      setLikeCount(data.count);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      toast.error('Gagal memberi love');
    } finally {
      setLiking(false);
    }
  };

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/alumni/testimonials/${testimonialId}/comments`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setComments(data.data || []);
        setCommentCount((data.data || []).length);
      }
    } catch {
      toast.error('Gagal memuat komentar');
    } finally {
      setLoadingComments(false);
    }
  };

  const toggleComments = () => {
    const next = !open;
    setOpen(next);
    if (next) loadComments();
  };

  // Current "@token" right before the caret, if any
  const getMentionToken = (value: string, caret: number) => {
    const upToCaret = value.slice(0, caret);
    const match = upToCaret.match(/(?:^|\s)@([^\s@]{0,30})$/);
    return match ? match[1] : null;
  };

  const handleTextChange = async (value: string, caret: number) => {
    setText(value.slice(0, MAX_LENGTH));
    const token = getMentionToken(value, caret);
    if (token === null) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(`/api/alumni/mention-users?q=${encodeURIComponent(token)}`);
      const data = await res.json();
      setSuggestions(res.ok ? data.data || [] : []);
    } catch {
      setSuggestions([]);
    }
  };

  const pickMention = (s: MentionSuggestion) => {
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@[^\s@]{0,30}$/, `@${s.full_name} `);
    const after = text.slice(caret);
    setText((before + after).slice(0, MAX_LENGTH));
    setPickedMentions((prev) => (prev.some((m) => m.id === s.id) ? prev : [...prev, { id: s.id, name: s.full_name }]));
    setSuggestions([]);
    setTimeout(() => el?.focus(), 0);
  };

  const sendComment = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/alumni/testimonials/${testimonialId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          mentions: pickedMentions.filter((m) => content.includes(`@${m.name}`)).map((m) => m.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim komentar');
      setComments((prev) => [...prev, data.data]);
      setCommentCount((c) => c + 1);
      setText('');
      setPickedMentions([]);
      setSuggestions([]);
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengirim komentar');
    } finally {
      setSending(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      const res = await fetch(
        `/api/alumni/testimonials/${testimonialId}/comments?commentId=${encodeURIComponent(commentId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error();
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((c) => Math.max(0, c - 1));
    } catch {
      toast.error('Gagal menghapus komentar');
    }
  };

  // Close the suggestion list when typing is cleared
  useEffect(() => {
    if (!text) setSuggestions([]);
  }, [text]);

  return (
    <div className="pt-2 border-t border-gray-50 space-y-2">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggleLike}
          disabled={liking}
          className={cn(
            'flex items-center gap-1.5 text-xs font-semibold transition-colors',
            liked ? 'text-rose-600' : 'text-gray-500 hover:text-rose-600'
          )}
          aria-pressed={liked}
        >
          <Heart className={cn('w-4 h-4', liked && 'fill-rose-600')} />
          <span>{likeCount > 0 ? likeCount : ''} Love</span>
        </button>

        <button
          type="button"
          onClick={toggleComments}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-green-800 transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{commentCount > 0 ? `${commentCount} ` : ''}Komentar</span>
        </button>
      </div>

      {open && (
        <div className="space-y-2.5">
          {loadingComments ? (
            <p className="text-[11px] text-gray-400">Memuat komentar...</p>
          ) : comments.length === 0 ? (
            <p className="text-[11px] text-gray-400">Belum ada komentar. Jadilah yang pertama.</p>
          ) : (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li key={c.id} className="rounded-xl bg-gray-50 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-gray-800">{c.author_name}</span>
                    <span className="flex items-center gap-2 text-[10px] text-gray-400">
                      {new Date(c.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        timeZone: 'Asia/Jakarta',
                      })}
                      {c.can_delete && (
                        <button
                          type="button"
                          onClick={() => deleteComment(c.id)}
                          className="text-gray-400 hover:text-red-600"
                          title="Hapus komentar"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-gray-700">
                    {renderCommentContent(c.content, c.mentions)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart)}
              placeholder="Tulis komentar... ketik @ untuk menyebut alumni"
              rows={2}
              maxLength={MAX_LENGTH}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-green-600"
            />

            {suggestions.length > 0 && (
              <ul className="absolute bottom-full left-0 z-10 mb-1 w-full max-w-xs overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        pickMention(s);
                      }}
                      className="block w-full px-3 py-2 text-left text-xs hover:bg-green-50"
                    >
                      {s.full_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] text-gray-400">{text.length}/{MAX_LENGTH}</span>
              <button
                type="button"
                onClick={sendComment}
                disabled={!text.trim() || sending}
                className="flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Mengirim...' : 'Kirim'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
