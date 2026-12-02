import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Search, Plus, Hash, Lock, Archive, Pin, BellOff, MessageSquare, Trash2, Users, UserPlus, X, Check, Image as ImageIcon, Eye, EyeOff, Volume2, Sparkles, Mic, Square, ChevronLeft, ChevronRight, Zap, Copy, LayoutGrid } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { encryptText } from '@/lib/crypto';
import { getImageUrl } from '@/lib/media';
import type { UserProfile, RoomMember, PublicRoom, Friend, Story, StoryView, StoryGroup } from '@/types';
import { PROFILE_COLUMNS } from '@/lib/columns';
import { createRoomCrypto } from '@/lib/roomCrypto';
import { DECRYPT_FAILED, NO_KEY } from '@/lib/cryptoV2';
import { getRoomSecret } from '@/lib/roomKeys';
import { SECURE_READS } from '@/lib/flags';
import { RoomActionMenu } from '@/components/dashboard/RoomActionMenu';
import { useLongPress } from '@/lib/useLongPress';
import { ModalShell } from '@/components/ui/ModalShell';
import { SunSettingsIcon } from '@/components/ui/icons';
import { StoriesScreen } from '@/components/dashboard/StoriesScreen';
import { shouldShowRoom } from '@/lib/roomVisibility';
import { formatUnreadCount, getUnreadMenuLabel, mergeUnreadCounts, type RoomUnreadState, type UnreadCountRow } from '@/lib/unread';

interface DashboardScreenProps {
  profile: UserProfile;
  onSignOut: () => void;
  onJoinRoom: (roomCode: string, roomId: string, isPermanent: boolean, isOwner: boolean, hasOwner: boolean) => void;
  onCreateChannel: () => void;
  onJoinByCode: (code: string) => void;
  onOpenSettings: () => void;
  onOpenStories?: () => void;
}

type Tab = 'recentes' | 'publicos' | 'grupos' | 'privado' | 'amigos';

interface RoomPreview {
  roomId: string; roomCode: string; roomName: string; lastMessage: string; lastMessageAt: string;
  isArchived: boolean; isPinned: boolean; isMuted: boolean; isPublic: boolean; isPrivate: boolean; topic: string | null; isOwner: boolean;
  avatarPath: string | null;
  isSystemRoom: boolean;
}

export function DashboardScreen({ profile, onJoinRoom, onCreateChannel, onJoinByCode, onOpenSettings }: DashboardScreenProps) {
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<Tab>('recentes');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [rooms, setRooms] = useState<RoomMember[]>([]);
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [previews, setPreviews] = useState<Map<string, RoomPreview>>(new Map());
  const [unreadStates, setUnreadStates] = useState<Map<string, RoomUnreadState>>(new Map());
  const [unreadActionError, setUnreadActionError] = useState<string | null>(null);
  const [archivedRooms, setArchivedRooms] = useState<RoomMember[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoinCode, setShowJoinCode] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [focusMode, setFocusMode] = useState(() => localStorage.getItem('cipherline_focus') === 'true');
  const [dashboardBgUrl, setDashboardBgUrl] = useState<string | null>(null);
  const [dashBgMode, setDashBgMode] = useState<'default' | 'clean'>('default');
  const [copiedId, setCopiedId] = useState(false);
  const [roomMenu, setRoomMenu] = useState<{ roomId: string; anchor: DOMRect } | null>(null);
  const [confirmRoom, setConfirmRoom] = useState<{ id: string; kind: 'leave' | 'delete'; name: string } | null>(null);
  const [confirmRoomError, setConfirmRoomError] = useState<string | null>(null);
  const cancelRoomConfirmRef = useRef<HTMLButtonElement>(null);

  const closeRoomMenu = useCallback(() => setRoomMenu(null), []);
  const openRoomMenu = useCallback((roomId: string, anchor: DOMRect) => setRoomMenu({ roomId, anchor }), []);

  // --- AMIGOS E STORIES ---
  const [friends, setFriends] = useState<(Friend & { profile: UserProfile })[]>([]);
  const [pendingRequests, setPendingRequests] = useState<(Friend & { profile: UserProfile })[]>([]);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [myStories, setMyStories] = useState<Story[]>([]);
  const [seenStoryIds, setSeenStoryIds] = useState<Set<string>>(new Set());
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [storiesError, setStoriesError] = useState(false);
  const [showStoriesScreen, setShowStoriesScreen] = useState(false);
  
  // Cache de URLs assinadas para imagens
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  const loadImageUrl = async (path: string | null | undefined) => {
    if (!path || imageUrls[path]) return;
    const url = await getImageUrl(path);
    if (url) setImageUrls((prev) => ({ ...prev, [path]: url }));
  };

  // Viewer
  const [activeGroup, setActiveGroup] = useState<StoryGroup | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [viewersList, setViewersList] = useState<StoryView[]>([]);
  const [showViewers, setShowViewers] = useState(false);

  // Creator
  const [showStoryCreator, setShowStoryCreator] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyText, setStoryText] = useState('');
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyMediaType, setStoryMediaType] = useState<'text' | 'image' | 'audio'>('text');
  const [storyBurnTrigger, setStoryBurnTrigger] = useState<'none' | 'after_first_view' | 'after_reaction'>('none');
  const [storyUnlockAt, setStoryUnlockAt] = useState<string>('');
  const [isGlitching, setIsGlitching] = useState(false);

  // Inline Audio Recorder
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Amigos Modal
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (searchOpen || search) searchInputRef.current?.focus({ preventScroll: true });
  }, [searchOpen, search]);

  // Refs usadas pelo canal realtime. O canal e' subscrito uma unica vez
  // (deps []), por isso nao pode depender de estado que muda. As refs sao
  // sincronizadas num useEffect sem deps (corre a cada render).
  const roomIdsRef = useRef<Set<string>>(new Set());
  const loadPreviewsRef = useRef<() => Promise<void>>(async () => {});
  const loadStoriesRef = useRef<() => Promise<void>>(async () => {});
  const loadMembershipRef = useRef<() => Promise<void>>(async () => {});
  const previewDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadMembership();
    loadPublicRooms();
    loadFriends();
    loadStories();
    loadDashboardBg();
  }, []);

  // Realtime do dashboard.
  useEffect(() => {
    const dashboardChannel = supabase.channel('dashboard-realtime');
    if (!SECURE_READS) {
      dashboardChannel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload: any) => {
        const roomId = payload?.new?.room_id;
        if (!roomId || !roomIdsRef.current.has(roomId)) return;
        if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current);
        previewDebounceRef.current = setTimeout(() => {
          void loadPreviewsRef.current();
        }, 500);
      });
    }
    dashboardChannel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stories' }, () => {
        void loadStoriesRef.current();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms' }, (payload: any) => {
        const roomId = payload?.new?.id;
        if (!roomId || !roomIdsRef.current.has(roomId)) return;
        void loadMembershipRef.current();
      })
      .subscribe();
    let userSyncChannel: ReturnType<typeof supabase.channel> | null = null;
    if (SECURE_READS && profile.id) {
      userSyncChannel = supabase.channel(`user-sync-${profile.id}`)
        .on('broadcast', { event: 'sync' }, (payload) => {
          const roomId = payload?.payload?.r as string | undefined;
          if (!roomId || !roomIdsRef.current.has(roomId)) return;
          if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current);
          previewDebounceRef.current = setTimeout(() => {
            void loadPreviewsRef.current();
          }, 500);
        })
        .subscribe();
    }
    return () => {
      if (previewDebounceRef.current) {
        clearTimeout(previewDebounceRef.current);
        previewDebounceRef.current = null;
      }
      dashboardChannel.unsubscribe();
      if (userSyncChannel) userSyncChannel.unsubscribe();
    };
  }, [profile.id]);

  const loadDashboardBg = async () => {
    if (!profile.id) return;
    const { data } = await supabase.from('profiles').select(PROFILE_COLUMNS.dashboardBackground).eq('id', profile.id).maybeSingle();
    if (data?.dashboard_bg_path) {
      const url = await getImageUrl(data.dashboard_bg_path);
      setDashboardBgUrl(url);
      setDashBgMode((data.dashboard_bg_mode as 'default' | 'clean') || 'default');
    } else {
      setDashboardBgUrl(null);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(profile.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const toggleFocusMode = () => {
    const next = !focusMode;
    setFocusMode(next);
    localStorage.setItem('cipherline_focus', String(next));
  };

  const loadMembership = async () => {
    const { data } = await supabase.from('room_members').select(`*, rooms!inner(id, code, name, is_public, topic, is_permanent, expires_at, owner_id, avatar_path, is_system_room, crypto_version)`).eq('user_id', profile.id);
    if (data) {
      const active = (data as any[]).filter((r) => !r.is_archived);
      const archived = (data as any[]).filter((r) => r.is_archived);
      setRooms(active as any);
      setArchivedRooms(archived as any);

      // Carregar URLs dos avatares das salas
      for (const rm of active) {
        const roomAvatar = (rm as any).rooms?.avatar_path;
        if (roomAvatar) await loadImageUrl(roomAvatar);
      }
    }
    setLoading(false);
  };

  const loadUnreadCounts = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('get_unread_counts');
      if (error || !data) return;
      setUnreadStates((previous) => {
        const current = Array.from(previous, ([roomId, state]) => ({ ...state, roomId }));
        const rows = data as UnreadCountRow[];
        const merged = mergeUnreadCounts(current, rows);
        const knownRoomIds = new Set(merged.map((room) => room.roomId));
        for (const row of rows) {
          if (!knownRoomIds.has(row.room_id)) {
            merged.push({ roomId: row.room_id, unreadCount: Math.max(0, Number(row.unread_count) || 0), markedUnread: Boolean(row.marked_unread) });
          }
        }
        return new Map(merged.map((room) => [room.roomId, room]));
      });
    } catch {
      // Mantém as contagens locais quando a ligação falha.
    }
  }, []);

  const updateUnreadState = (roomId: string, next: RoomUnreadState) => {
    setUnreadStates((previous) => new Map(previous).set(roomId, next));
  };

  const handleToggleUnread = async (roomId: string) => {
    const current = unreadStates.get(roomId) ?? { roomId, unreadCount: 0, markedUnread: false };
    const markRead = getUnreadMenuLabel(current.unreadCount, current.markedUnread) === 'Marcar como lida';
    const next = { roomId, unreadCount: 0, markedUnread: !markRead };
    updateUnreadState(roomId, next);
    setUnreadActionError(null);
    try {
      const { error } = await supabase.rpc(markRead ? 'mark_room_read' : 'mark_room_unread', { p_room_id: roomId });
      if (error) {
        updateUnreadState(roomId, current);
        setUnreadActionError('Não foi possível actualizar o estado de leitura. Tenta novamente.');
      }
    } catch {
      updateUnreadState(roomId, current);
      setUnreadActionError('Não foi possível actualizar o estado de leitura. Tenta novamente.');
    }
    window.setTimeout(() => setUnreadActionError(null), 3000);
  };

  const loadPublicRooms = async () => {
    const { data, error } = await supabase.rpc('get_public_rooms');
    if (!error && data) setPublicRooms(data as PublicRoom[]);
  };

  const loadFriends = async () => {
    const { data } = await supabase.from('friendships').select('*').or(`user_id.eq.${profile.id},friend_id.eq.${profile.id}`);
    if (data) {
      const accepted = data.filter(f => f.status === 'accepted');
      const pending = data.filter(f => f.status === 'pending' && f.friend_id === profile.id);
      const friendIds = accepted.map(f => f.user_id === profile.id ? f.friend_id : f.user_id);
      const pendingIds = pending.map(f => f.user_id);
      const allIds = [...friendIds, ...pendingIds];
      if (allIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select(PROFILE_COLUMNS.publicProfile).in('id', allIds);
        const friendsWithProfile: (Friend & { profile: UserProfile })[] = [];
        for (const f of accepted) {
          const friendId = f.user_id === profile.id ? f.friend_id : f.user_id;
          const profileFound = profiles?.find(p => p.id === friendId);
          if (profileFound) friendsWithProfile.push({ ...f, profile: profileFound });
        }
        setFriends(friendsWithProfile);

        const pendingWithProfile: (Friend & { profile: UserProfile })[] = [];
        for (const p of pending) {
          const profileFound = profiles?.find(pr => pr.id === p.user_id);
          if (profileFound) pendingWithProfile.push({ ...p, profile: profileFound });
        }
        setPendingRequests(pendingWithProfile);
      }
    }
  };

  const loadStories = async () => {
    setStoriesLoading(true);
    setStoriesError(false);
    const { data, error } = await supabase.from('stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: true });
    if (error) {
      setStoriesError(true);
      setSeenStoryIds(new Set());
      setStoriesLoading(false);
      return;
    }
    if (data) {
      const storyIds = data.map((story) => story.id);
      if (storyIds.length > 0) {
        const { data: viewedStories, error: viewsError } = await supabase.from('story_views').select('story_id').eq('viewer_id', profile.id).in('story_id', storyIds);
        setSeenStoryIds(!viewsError && viewedStories ? new Set(viewedStories.map((view) => view.story_id)) : new Set());
      } else {
        setSeenStoryIds(new Set());
      }
      const userIds = [...new Set(data.map(s => s.user_id))];
      const { data: profiles } = userIds.length > 0
        ? await supabase.from('profiles').select(PROFILE_COLUMNS.publicProfile).in('id', userIds)
        : { data: [] };
      for (const storyProfile of profiles || []) {
        if (storyProfile.avatar_path) await loadImageUrl(storyProfile.avatar_path);
      }
      const myStoriesData = data.filter(s => s.user_id === profile.id);
      setMyStories(myStoriesData.map(s => ({ ...s, profile: profiles?.find(p => p.id === s.user_id) })));
      const others = data.filter(s => s.user_id !== profile.id);
      const groups: Record<string, StoryGroup> = {};
      others.forEach(s => {
        if (!groups[s.user_id]) {
          const profileFound = profiles?.find(p => p.id === s.user_id);
          if (!profileFound) return;
          groups[s.user_id] = { user_id: s.user_id, profile: profileFound, stories: [], has_unseen: true, is_own: false };
        }
        groups[s.user_id].stories.push(s);
      });
      setStoryGroups(Object.values(groups));

      // Carregar URLs das imagens das stories
      for (const s of data) {
        if (s.media_path) await loadImageUrl(s.media_path);
        if (s.profile?.avatar_path) await loadImageUrl(s.profile.avatar_path);
      }
    }
    setStoriesLoading(false);
  };

  // --- LOGICA DO VISUALIZADOR DE STORIES ---
  useEffect(() => {
    if (!activeGroup) return;
    const currentStory = activeGroup.stories[storyIndex];
    if (!currentStory) return;
    if (!activeGroup.is_own) {
      supabase.from('story_views').upsert({ story_id: currentStory.id, viewer_id: profile.id, is_anonymous: true }, { onConflict: 'story_id, viewer_id' }).then();
    } else {
      supabase.from('story_views').select(`*, profile:profiles(${PROFILE_COLUMNS.publicProfile})`).eq('story_id', currentStory.id).order('created_at', { ascending: false }).then(({ data }) => setViewersList((data as StoryView[]) || []));
    }
    const timer = setTimeout(() => { handleNextStory(); }, 5000);
    return () => clearTimeout(timer);
  }, [activeGroup, storyIndex]);

  const handleNextStory = () => {
    if (!activeGroup) return;
    if (storyIndex < activeGroup.stories.length - 1) setStoryIndex(prev => prev + 1);
    else { setActiveGroup(null); loadStories(); }
  };

  const handlePrevStory = () => { if (!activeGroup) return; if (storyIndex > 0) setStoryIndex(prev => prev - 1); };

  const openStoryGroup = (group: StoryGroup) => {
    const firstStory = group.stories[0];
    if (firstStory.unlock_at && new Date(firstStory.unlock_at) > new Date()) { alert('Este story está trancado no tempo. Aguarda mais um pouco.'); return; }
    setActiveGroup(group); setStoryIndex(0);
  };

  const closeStoryCreator = () => {
    setShowStoryCreator(false);
    stopRecording();
    void loadStories();
  };

  const handleStoriesBack = () => {
    if (showStoryCreator) {
      closeStoryCreator();
      return;
    }
    if (activeGroup) {
      setActiveGroup(null);
      setShowViewers(false);
      if (showStoriesScreen) void loadStoriesRef.current();
    }
    else setShowStoriesScreen(false);
  };

  const handleGhostReaction = async () => {
    if (!activeGroup) return;
    const currentStory = activeGroup.stories[storyIndex];
    setIsGlitching(true); setTimeout(() => setIsGlitching(false), 800);
    await supabase.from('story_reactions').insert({ story_id: currentStory.id, reactor_id: profile.id });
    if (currentStory.burn_trigger === 'after_reaction') { await supabase.from('stories').delete().eq('id', currentStory.id); handleNextStory(); }
  };

  // --- CRIADOR DE STORIES ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr; audioChunksRef.current = [];
      mr.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = () => { const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' }); const file = new File([blob], 'gravacao.webm', { type: 'audio/webm' }); setStoryFile(file); setStoryMediaType('audio'); };
      mr.start(); setIsRecording(true); setRecordDuration(0);
      timerRef.current = setInterval(() => setRecordDuration(d => d + 1), 1000);
    } catch { alert('Erro ao aceder ao microfone.'); }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') mediaRecorderRef.current.stop();
    // ?. em stream e' necessario: se mediaRecorderRef.current for null,
    // o ?. anterior para em undefined mas .stream.getTracks() rebenta.
    mediaRecorderRef.current?.stream?.getTracks().forEach(t => t.stop());
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
  };

  const handleSaveStory = async () => {
    if (!storyText.trim() && !storyFile) return;
    let mediaPath = null;
    if (storyFile) {
      const tempId = crypto.randomUUID(); const ext = storyFile.name.split('.').pop() || 'enc';
      const path = `stories/${profile.id}/${tempId}.${ext}`;
      await supabase.storage.from('cipherline-media').upload(path, storyFile); mediaPath = path;
    }
    const encrypted = storyText.trim() ? await encryptText(storyText.trim(), profile.id) : null;
    const unlockTime = storyUnlockAt ? new Date(storyUnlockAt).toISOString() : new Date().toISOString();
    if (editingStoryId) await supabase.from('stories').update({ content_encrypted: encrypted, media_path: mediaPath, media_type: storyMediaType, burn_trigger: storyBurnTrigger, unlock_at: unlockTime }).eq('id', editingStoryId);
    else await supabase.from('stories').insert({ user_id: profile.id, content_encrypted: encrypted, media_path: mediaPath, media_type: storyMediaType, burn_trigger: storyBurnTrigger, unlock_at: unlockTime });
    setShowStoryCreator(false); setStoryText(''); setStoryFile(null); setEditingStoryId(null); setStoryMediaType('text'); setStoryBurnTrigger('none'); setStoryUnlockAt(''); loadStories();
  };

  const handleDeleteStory = async (id: string) => {
    if (!window.confirm('Apagar este story?')) return;
    await supabase.from('stories').delete().eq('id', id);
    setActiveGroup(null); loadStories();
  };

  // --- OUTRAS AÇÕES ---
  const loadPreviews = useCallback(async () => {
    const allRooms = [...rooms, ...archivedRooms];
    if (allRooms.length === 0) return;
    const roomIds = allRooms.map(r => (r as any).rooms?.id).filter(Boolean);
    if (roomIds.length === 0) return;
    const { data: msgs } = await supabase.rpc('get_latest_messages_per_room', { p_room_ids: roomIds });
    const map = new Map<string, RoomPreview>();
    for (const rm of allRooms) {
      const roomData = (rm as any).rooms; if (!roomData) continue;
      const lastMsg = msgs?.find((m: any) => m.room_id === roomData.id);
      let previewText = 'sem mensagens'; let previewTime = '';
      if (lastMsg) {
        previewTime = lastMsg.created_at;
        if (lastMsg.message_type === 'text') { const cryptoVersion = roomData.crypto_version === 2 ? 2 : 1; const rc = createRoomCrypto({ roomCode: roomData.code, cryptoVersion, secret: getRoomSecret(roomData.code) }); const plain = await rc.decryptText(lastMsg.encrypted_content, { messageId: lastMsg.id, type: lastMsg.message_type }); previewText = plain !== DECRYPT_FAILED && plain !== NO_KEY ? plain : '🔒 Mensagem cifrada'; }
        else if (lastMsg.message_type === 'audio') previewText = '🎤 Mensagem de voz';
        else if (lastMsg.message_type === 'image') previewText = '🖼️ Imagem';
        else if (lastMsg.message_type === 'capsule') previewText = '⏳ Cápsula do tempo';
        else if (lastMsg.message_type === 'poll') previewText = '📊 Enquete';
      }
      map.set(roomData.id, {
        roomId: roomData.id, roomCode: roomData.code, roomName: roomData.name || roomData.code,
        lastMessage: previewText, lastMessageAt: previewTime, isArchived: rm.is_archived, isPinned: rm.is_pinned, isMuted: rm.is_muted,
        isPublic: roomData.is_public, isPrivate: !roomData.is_public, topic: roomData.topic, isOwner: roomData.owner_id === profile.id,
        avatarPath: roomData.avatar_path || null,
        isSystemRoom: roomData.is_system_room || false,
      });
    }
    setPreviews(map);
  }, [rooms, archivedRooms, profile.id]);

  useEffect(() => { loadPreviews(); }, [loadPreviews]);

  const roomListKey = [...rooms, ...archivedRooms].map((room) => room.room_id).join(',');
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadUnreadCounts();
    };
    refreshWhenVisible();
    const interval = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadUnreadCounts, roomListKey]);

  // Sincroniza refs do realtime com as versoes mais recentes das funcoes/estado.
  // Sem dependency array: corre a cada render (barato, sem setState). Isto
  // garante que o handler do canal (que tem deps []) usa sempre a ultima versao.
  useEffect(() => {
    roomIdsRef.current = new Set(
      [...rooms, ...archivedRooms].map((r) => (r as any).rooms?.id).filter(Boolean),
    );
    loadPreviewsRef.current = loadPreviews;
    loadStoriesRef.current = loadStories;
    loadMembershipRef.current = loadMembership;
  });

  const handleSearchFriend = async () => {
    if (!friendSearch.trim()) return;
    const { data } = await supabase.rpc('find_user_for_friend', { p_search: friendSearch.trim() });
    if (data) setSearchResults(data as UserProfile[]);
  };
  const handleAddFriend = async (friendId: string) => {
    try {
      // Evita duplicados: verifica se ja existe pedido/amizade em qualquer direcao
      const { data: existing } = await supabase
        .from('friendships')
        .select('id')
        .or(`and(user_id.eq.${profile.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${profile.id})`)
        .maybeSingle();
      if (existing) {
        alert('Ja existe um pedido ou amizade com este utilizador.');
        return;
      }
      const { error } = await supabase
        .from('friendships')
        .insert({ user_id: profile.id, friend_id: friendId, status: 'pending' });
      if (error) {
        alert('Falha ao adicionar amigo.');
        return;
      }
      setShowAddFriend(false);
      setFriendSearch('');
      setSearchResults([]);
      loadFriends();
    } catch {
      alert('Falha ao adicionar amigo.');
    }
  };
  const handleAcceptFriend = async (id: string) => { await supabase.from('friendships').update({ status: 'accepted' }).eq('id', id); loadFriends(); };
  const handleMessageFriend = async (friendId: string) => {
    const { data } = await supabase.rpc('find_or_create_dm', { p_other_user_id: friendId });
    if (data && data.length > 0) {
      const { data: room } = await supabase.from('rooms').select('owner_id').eq('id', data[0].room_id).maybeSingle();
      const ownerId = room?.owner_id;
      onJoinRoom(data[0].room_code, data[0].room_id, true, ownerId === profile.id, ownerId != null);
    }
  };
  const handleJoinPublic = async (room: PublicRoom) => {
    try {
      await supabase
        .from('room_members')
        .upsert({ room_id: room.id, user_id: profile.id, role: 'member' }, { onConflict: 'room_id, user_id' });
      // PublicRoom (RPC get_public_rooms) nao inclui is_permanent.
      // Sem isto, salas publicas temporarias ficavam marcadas como
      // permanentes no cliente e o media nunca era apagado ao sair.
      const { data } = await supabase.rpc('find_room_by_code', { p_code: room.code });
      const roomDetails = (data as { is_permanent?: boolean; owner_id?: string | null }[] | null)?.[0];
      const isPermanent = roomDetails?.is_permanent ?? false;
      const ownerId = roomDetails?.owner_id;
      onJoinRoom(room.code, room.id, isPermanent, ownerId === profile.id, ownerId != null);
    } catch {
      alert('Falha ao entrar na sala. Tenta novamente.');
    }
  };
  const handleJoinExisting = (rm: RoomMember) => {
    const r = (rm as any).rooms;
    if (!r) return;
    void (async () => {
      try {
        const { error } = await supabase.rpc('mark_room_read', { p_room_id: r.id });
        if (!error) updateUnreadState(r.id, { roomId: r.id, unreadCount: 0, markedUnread: false });
      } catch { /* A entrada na sala não depende da marcação de leitura. */ }
    })();
    onJoinRoom(r.code, r.id, r.is_permanent, r.owner_id === profile.id, r.owner_id != null);
  };

  const handleArchive = async (id: string) => {
    if (isSystemRoom(id)) return;
    await supabase.from('room_members').update({ is_archived: true }).eq('room_id', id).eq('user_id', profile.id);
    loadMembership();
  };
  const handleUnarchive = async (id: string) => { await supabase.from('room_members').update({ is_archived: false }).eq('room_id', id).eq('user_id', profile.id); loadMembership(); setShowArchived(false); };
  const handlePin = async (id: string) => { const r = rooms.find(x => (x as any).rooms?.id === id); await supabase.from('room_members').update({ is_pinned: !r?.is_pinned }).eq('room_id', id).eq('user_id', profile.id); loadMembership(); };
  const handleMute = async (id: string) => { const r = rooms.find(x => (x as any).rooms?.id === id); await supabase.from('room_members').update({ is_muted: !r?.is_muted }).eq('room_id', id).eq('user_id', profile.id); loadMembership(); };

  const isSystemRoom = (roomId: string): boolean => {
    const rm = rooms.find(x => (x as any).rooms?.id === roomId);
    return !!(rm as any)?.rooms?.is_system_room;
  };

  const handleLeaveGroup = async (id: string) => {
    if (isSystemRoom(id)) return;
    const { error } = await supabase.from('room_members').delete().eq('room_id', id).eq('user_id', profile.id);
    if (error) { setConfirmRoomError('Não foi possível sair da sala. Tenta novamente.'); return false; }
    await loadMembership();
    return true;
  };
  const handleDeleteRoom = async (id: string) => {
    if (isSystemRoom(id)) return;
    try {
      const { error } = await supabase.rpc('delete_room_secure', { p_room_id: id });
      if (error) { setConfirmRoomError('Não foi possível eliminar a sala. Só quem a criou a pode eliminar.'); return false; }
      await loadMembership();
      return true;
    } catch {
      setConfirmRoomError('Não foi possível eliminar a sala. Só quem a criou a pode eliminar.');
      return false;
    }
  };
  const handleJoinByCode = () => { if (joinCode.trim()) { onJoinByCode(joinCode.trim().toUpperCase()); setJoinCode(''); setShowJoinCode(false); } };

  const handleOpenEivorak = () => {
    const eivorakRoom = rooms.find(r => (r as any).rooms?.is_system_room);
    if (eivorakRoom) {
      handleJoinExisting(eivorakRoom);
    } else {
      alert('Sala do EiVORAK não encontrada. Tenta novamente em instantes.');
    }
  };

  const filteredRooms = rooms.filter((rm) => {
    const r = (rm as any).rooms; 
    if (!r) return false; 
    if (!shouldShowRoom(r.expires_at ?? null, !!r.is_permanent)) return false;
    
    // Esconder a sala de sistema do EiVORAK da lista (ela terá um botão dedicado)
    if (r.is_system_room) return false;
    
    const q = search.toLowerCase();
    if (q && !r.code.toLowerCase().includes(q) && !(r.topic || '').toLowerCase().includes(q)) return false;
    if (tab === 'recentes') return true; 
    if (tab === 'grupos') return !r.is_public; 
    return true;
  }).sort((a, b) => {
    const aPin = a.is_pinned ? 1 : 0, bPin = b.is_pinned ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;
    // Fallback '0' em vez de '': strings vazias ordenam ANTES de datas
    // (''.localeCompare('2026-08-31') = -1), o que colocava salas sem
    // mensagens no topo do "recentes".
    const aTime = previews.get((a as any).rooms?.id)?.lastMessageAt || '0';
    const bTime = previews.get((b as any).rooms?.id)?.lastMessageAt || '0';
    return bTime.localeCompare(aTime);
  });

  const filteredPublic = publicRooms.filter((r) => {
    const q = search.toLowerCase(); if (!q) return true;
    return r.code.toLowerCase().includes(q) || (r.topic || '').toLowerCase().includes(q);
  });

  const relativeTime = (iso: string) => {
    if (!iso) return ''; const diff = Date.now() - new Date(iso).getTime(); const min = Math.floor(diff / 60000);
    if (min < 1) return 'agora'; if (min < 60) return `${min}min`; const h = Math.floor(min / 60);
    if (h < 24) return `${h}h`; const d = Math.floor(h / 24); return d === 1 ? 'ontem' : d < 7 ? `${d}d` : new Date(iso).toLocaleDateString('pt-BR');
  };

  return (
    <div className={`relative flex h-full flex-col bg-cyber-bg transition-all duration-500 ${isGlitching ? 'invert hue-rotate-180 scale-105' : ''} ${focusMode ? 'grayscale-[50%]' : ''}`}>
      {unreadActionError && <p role="status" className="absolute bottom-[calc(16px+env(safe-area-inset-bottom))] left-4 right-4 z-[1200] rounded border border-cyber-border bg-cyber-panel px-3 py-2 font-sans text-[12px] text-cyber-text">{unreadActionError}</p>}

      {/* BACKGROUND DO DASHBOARD */}
      {dashboardBgUrl && (
        <>
          <div className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${dashboardBgUrl})`, opacity: dashBgMode === 'clean' ? 1 : 0.4 }} />
          {dashBgMode !== 'clean' && <div className="absolute inset-0 z-0 bg-cyber-bg/60 backdrop-blur-sm" />}
        </>
      )}

      {/* HEADER */}
      <header className="relative z-20 flex items-center justify-between border-b border-cyber-border bg-cyber-panel px-3 pb-2 pt-[calc(8px+env(safe-area-inset-top))]">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-cyber-green" style={{ clipPath: 'polygon(0 0,70% 0,100% 30%,100% 100%,30% 100%,0 70%)' }} />
            <span className="font-mono text-[17px] font-medium leading-5 text-cyber-text">CipherLine</span>
          </div>
          <button type="button" onClick={handleCopyId} aria-label="Copiar o meu identificador" title="Copiar o meu identificador" className="flex min-h-11 min-w-[44px] items-center gap-2 text-left text-cyber-text-dim transition-colors hover:text-cyber-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <span className="truncate font-mono text-xs">{profile.nickname}</span>
            {copiedId ? <Check size={14} aria-hidden="true" className="shrink-0 text-cyber-green" /> : <Copy size={14} aria-hidden="true" className="shrink-0" />}
          </button>
        </div>
        <nav aria-label="Acções do painel" className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Pesquisar" title="Pesquisar" className="relative flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel-2 hover:text-cyber-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Search size={22} strokeWidth={1.8} aria-hidden="true" /></button>
          <button type="button" onClick={() => setShowArchived(true)} aria-label="Arquivadas" title="Arquivadas" className="relative flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel-2 hover:text-cyber-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Archive size={22} strokeWidth={1.8} aria-hidden="true" />{archivedRooms.length > 0 && <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-cyber-green" />}</button>
          <button type="button" onClick={toggleFocusMode} aria-label="Modo foco" title="Modo foco" aria-pressed={focusMode} className={`flex h-11 w-11 items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green ${focusMode ? 'bg-cyber-amber/10 text-cyber-amber' : 'text-cyber-text-dim hover:bg-cyber-panel-2 hover:text-cyber-green'}`}><Zap size={22} strokeWidth={1.8} aria-hidden="true" /></button>
          <button type="button" onClick={onOpenSettings} aria-label="Definições" title="Definições" className="flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel-2 hover:text-cyber-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><SunSettingsIcon size={22} aria-hidden="true" /></button>
        </nav>
      </header>

      <AnimatePresence initial={false}>
        {(searchOpen || Boolean(search)) && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="relative z-20 flex items-center gap-2 overflow-hidden border-b border-cyber-border px-3 py-2">
          <input ref={searchInputRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') { setSearch(''); setSearchOpen(false); } }} placeholder="Pesquisar salas e conversas" aria-label="Pesquisar salas e conversas" className="ds-field h-12 min-w-0 flex-1" />
          <button type="button" aria-label="Limpar e fechar pesquisa" title="Limpar e fechar pesquisa" onClick={() => { setSearch(''); setSearchOpen(false); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel-2 hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><X size={20} aria-hidden="true" /></button>
        </motion.div>}
      </AnimatePresence>

      {/* STORIES BAR */}
      <div className={`relative z-10 border-b border-cyber-border px-4 py-3 ${focusMode ? 'opacity-50' : ''}`}>
        <div className="flex snap-x snap-mandatory items-start gap-[14px] overflow-x-auto pr-4 scrollbar-hide">
          <button type="button" aria-label="Adicionar story" onClick={() => { setEditingStoryId(null); setShowStoryCreator(true); }} className="flex shrink-0 snap-start flex-col items-center gap-1.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-cyber-green/50 bg-cyber-green/5 text-cyber-green"><Plus size={22} strokeWidth={1.8} /></span>
            <span className="max-w-[58px] truncate font-mono text-[11.5px] text-cyber-text-dim">A tua</span>
          </button>

          {myStories.length > 0 && (
            <button type="button" aria-label="As tuas stories" onClick={() => openStoryGroup({ user_id: profile.id, profile, stories: myStories, has_unseen: false, is_own: true })} className="flex shrink-0 snap-start flex-col items-center gap-1.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
              <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-[10px] border-[1.5px] border-cyber-border bg-cyber-panel p-[3px]">
                <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[7px] bg-cyber-panel-2">
                  {myStories[0].media_type === 'image' && myStories[0].media_path && imageUrls[myStories[0].media_path] ? <img src={imageUrls[myStories[0].media_path]} alt="" loading="lazy" className="h-full w-full object-cover" /> : profile.avatar_path && imageUrls[profile.avatar_path] ? <img src={imageUrls[profile.avatar_path]} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="font-sans text-base font-semibold text-cyber-text">{profile.nickname.slice(0, 2).toUpperCase()}</span>}
                </span>
              </span>
              <span className="max-w-[58px] truncate font-mono text-[11.5px] text-cyber-text-dim">As tuas</span>
            </button>
          )}

          {storyGroups.map((group) => (
            <button key={group.user_id} type="button" aria-label={`Story de ${group.profile.nickname}`} onClick={() => openStoryGroup(group)} className="flex shrink-0 snap-start flex-col items-center gap-1.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
              <span aria-hidden="true" className={`flex h-14 w-14 items-center justify-center rounded-[10px] border-[1.5px] bg-cyber-panel p-[3px] ${group.has_unseen ? 'border-cyber-green' : 'border-cyber-border'}`}>
                <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[7px] bg-cyber-panel-2">
                  {group.profile.avatar_path && imageUrls[group.profile.avatar_path] ? <img src={imageUrls[group.profile.avatar_path]} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="font-sans text-base font-semibold text-cyber-text">{group.profile.nickname.slice(0, 2).toUpperCase()}</span>}
                </span>
              </span>
              <span className="max-w-[58px] truncate font-mono text-[11.5px] text-cyber-text-dim">{group.profile.nickname}</span>
            </button>
          ))}

          <button type="button" aria-label="Ver todas as stories" onClick={() => setShowStoriesScreen(true)} className="flex shrink-0 snap-start flex-col items-center gap-1.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-[10px] border-[1.5px] border-cyber-border bg-cyber-green/5 text-cyber-green"><LayoutGrid size={22} strokeWidth={1.8} /></span>
            <span className="max-w-[64px] whitespace-nowrap font-mono text-[11.5px] text-cyber-text-dim">Ver todas</span>
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Conversas" className={`relative z-10 flex snap-x gap-1.5 overflow-x-auto px-4 pb-1 pt-3 scrollbar-hide ${focusMode ? 'opacity-50' : ''}`}>
        {([
          ['recentes', 'Recentes'],
          ['publicos', 'Públicos'],
          ['grupos', 'Grupos'],
          ['privado', 'Privadas'],
          ['amigos', 'Amigos'],
        ] as [Tab, string][]).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={`min-h-11 shrink-0 rounded border px-3 font-mono text-[12.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green ${tab === value ? 'border-cyber-green/40 bg-cyber-green/10 text-cyber-green' : 'border-cyber-border text-cyber-text-dim hover:text-cyber-text'}`}>{label}</button>
        ))}
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3">
        <div className="mx-auto flex max-w-2xl flex-col pb-32">
          {loading && <div role="status" className="py-8 text-center font-sans text-[13px] text-cyber-text-dim">A carregar…</div>}

          {!loading && tab === 'amigos' && (
            <div className="space-y-4">
              {pendingRequests.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[11px] text-cyber-amber">Pedidos pendentes</p>
                  {pendingRequests.map(req => (
                    <div key={req.id} className="glass clip-hud-sm p-3 flex items-center justify-between border-cyber-amber/30">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-cyber-panel flex items-center justify-center border border-cyber-border">
                          {req.profile.avatar_path ? <img src={imageUrls[req.profile.avatar_path] || ''} className="h-full w-full rounded-full object-cover" /> : <Users size={16} className="text-cyber-text-dim" />}
                        </div>
                        <div><p className="font-mono text-sm text-cyber-text">{req.profile.display_name || req.profile.nickname}</p></div>
                      </div>
                      <button onClick={() => handleAcceptFriend(req.id)} className="clip-hud-sm min-h-11 border border-cyber-green/30 bg-cyber-green/10 px-3 font-mono text-[11px] text-cyber-green hover:bg-cyber-green/20">Aceitar</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] text-cyber-text-dim">A tua lista ({friends.length})</p>
                <button onClick={() => setShowAddFriend(true)} className="flex min-h-11 items-center gap-2 font-mono text-[11px] text-cyber-cyan hover:text-cyber-green"><UserPlus size={16} aria-hidden="true" /> Adicionar</button>
              </div>
              {friends.map(f => (
                <div key={f.id} className="glass clip-hud-sm p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-cyber-panel flex items-center justify-center border border-cyber-border overflow-hidden">
                      {f.profile.avatar_path ? <img src={imageUrls[f.profile.avatar_path] || ''} className="h-full w-full object-cover" /> : <span className="font-mono text-xs text-cyber-text-dim">{f.profile.nickname.slice(0, 2).toUpperCase()}</span>}
                    </div>
                    <div><p className="font-mono text-sm text-cyber-text">{f.profile.display_name || f.profile.nickname}</p></div>
                  </div>
                  <button onClick={() => handleMessageFriend(f.profile.id)} className="clip-hud-sm flex min-h-11 items-center gap-2 border border-cyber-cyan/30 bg-cyber-cyan/10 px-3 font-mono text-[11px] text-cyber-cyan hover:bg-cyber-cyan/20"><MessageSquare size={16} aria-hidden="true" /> Mensagem</button>
                </div>
              ))}
            </div>
          )}

          {!loading && tab === 'publicos' && filteredPublic.length === 0 && <EmptyState text="Não há salas públicas por agora." />}
          {!loading && tab !== 'publicos' && tab !== 'amigos' && filteredRooms.length === 0 && <EmptyState text="Ainda não tens conversas. Cria uma sala ou entra com um código." />}

          {tab === 'publicos' && filteredPublic.map((room) => (
            <RoomItem key={room.id} name={room.code} topic={room.topic || ''} lastMessage={`${room.member_count} membros`} timestamp={relativeTime(room.created_at)} unreadCount={0} isPublic onClick={() => handleJoinPublic(room)} />
          ))}

          {tab !== 'publicos' && tab !== 'amigos' && filteredRooms.map((rm) => {
            const roomData = (rm as any).rooms; if (!roomData) return null; const preview = previews.get(roomData.id);
            return (
              <RoomItem key={rm.id} name={roomData.name || roomData.code} roomId={roomData.id} roomCode={roomData.code} topic={roomData.topic || ''} lastMessage={preview?.lastMessage || 'Sem mensagens'} timestamp={relativeTime(preview?.lastMessageAt || roomData.created_at)} unreadCount={unreadStates.get(roomData.id)?.unreadCount ?? 0} markedUnread={unreadStates.get(roomData.id)?.markedUnread ?? false} isPinned={rm.is_pinned} isMuted={rm.is_muted} isPublic={roomData.is_public} isPermanent={roomData.is_permanent} expiresAt={roomData.expires_at} isOwner={preview?.isOwner || false} isSystemRoom={preview?.isSystemRoom || false} avatarUrl={roomData.avatar_path ? imageUrls[roomData.avatar_path] : null} isMenuOpen={roomMenu?.roomId === roomData.id} onOpenMenu={(anchor: DOMRect) => openRoomMenu(roomData.id, anchor)} onClick={() => handleJoinExisting(rm)} onArchive={() => handleArchive(roomData.id)} onPin={() => handlePin(roomData.id)} onMute={() => handleMute(roomData.id)} onLeave={() => { setConfirmRoomError(null); setConfirmRoom({ id: roomData.id, kind: 'leave', name: roomData.name || roomData.code }); }} onDelete={() => { setConfirmRoomError(null); setConfirmRoom({ id: roomData.id, kind: 'delete', name: roomData.name || roomData.code }); }} />
            );
          })}
        </div>
      </div>

      {roomMenu && (() => {
        const member = rooms.find((room) => (room as any).rooms?.id === roomMenu.roomId);
        const data = (member as any)?.rooms;
        const preview = previews.get(roomMenu.roomId);
        if (!member || !data) return null;
        const unread = unreadStates.get(roomMenu.roomId) ?? { unreadCount: 0, markedUnread: false };
        return <RoomActionMenu anchor={roomMenu.anchor} roomCode={data.code} unreadCount={unread.unreadCount} markedUnread={unread.markedUnread} isPinned={member.is_pinned} isMuted={member.is_muted} isSystemRoom={!!data.is_system_room} isOwner={preview?.isOwner ?? data.owner_id === profile.id} onToggleUnread={() => handleToggleUnread(roomMenu.roomId)} onClose={closeRoomMenu} onPin={() => handlePin(roomMenu.roomId)} onMute={() => handleMute(roomMenu.roomId)} onArchive={() => handleArchive(roomMenu.roomId)} onLeave={() => handleLeaveGroup(roomMenu.roomId)} onDelete={() => handleDeleteRoom(roomMenu.roomId)} />;
      })()}

      <ModalShell open={!!confirmRoom} onClose={() => { setConfirmRoom(null); setConfirmRoomError(null); }} title={confirmRoom?.kind === 'delete' ? 'Eliminar sala?' : 'Sair da sala?'} tone="danger" initialFocusRef={cancelRoomConfirmRef} footer={<div className="flex justify-end gap-3"><button ref={cancelRoomConfirmRef} type="button" className="ds-btn-secondary min-w-28" onClick={() => { setConfirmRoom(null); setConfirmRoomError(null); }}>Cancelar</button><button type="button" className="ds-btn-danger min-w-28" onClick={async () => {
        if (!confirmRoom) return;
        const current = confirmRoom;
        setConfirmRoomError(null);
        if (current.kind === 'leave') { if (await handleLeaveGroup(current.id)) setConfirmRoom(null); }
        else if (await handleDeleteRoom(current.id)) setConfirmRoom(null);
      }}>{confirmRoom?.kind === 'delete' ? 'Eliminar' : 'Sair'}</button></div>}>
        <p className="font-sans text-[15px] leading-relaxed text-cyber-text">{confirmRoom?.kind === 'delete' ? `Vais apagar «${confirmRoom.name}» e todas as mensagens, para todos. Esta ação não pode ser desfeita.` : `Vais sair de «${confirmRoom?.name}» e deixas de ter acesso a ela.`}</p>
        {confirmRoomError && <p role="alert" className="mt-3 font-sans text-[13px] text-cyber-red">{confirmRoomError}</p>}
      </ModalShell>

      <div className="absolute bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-3">
        <motion.button initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} type="button" onClick={handleOpenEivorak} aria-label="Falar com o EiVORAK" title="Falar com o EiVORAK" className="flex h-[54px] w-[54px] items-center justify-center rounded-lg border border-cyber-green/40 bg-cyber-panel text-cyber-green hover:bg-cyber-panel-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
          <Sparkles size={24} strokeWidth={1.8} aria-hidden="true" />
        </motion.button>
        <motion.button initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} type="button" onClick={() => setShowCreate(true)} className="flex h-[54px] items-center justify-center gap-2 rounded-lg bg-cyber-green px-4 font-mono text-sm font-medium text-cyber-bg hover:bg-cyber-green-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green" title="Nova sala">
          <Plus size={20} strokeWidth={1.8} aria-hidden="true" /><span>Nova sala</span>
        </motion.button>
      </div>

      {/* MODAIS (Mantidos: Story Creator, Story Viewer, Add Friend, Create, Join, Archived) */}
      <AnimatePresence>{showStoryCreator && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={closeStoryCreator}>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass clip-hud mx-6 w-full max-w-sm border-cyber-cyan/20 p-6 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-4">
              <span className="font-mono text-sm tracking-widest text-cyber-cyan">{editingStoryId ? 'EDITAR STORY' : 'CRIAR STORY'}</span>
              <button onClick={closeStoryCreator} aria-label="Fechar criação de story" className="flex h-11 w-11 items-center justify-center text-cyber-text-dim hover:text-cyber-red"><X size={16} /></button>
            </div>
            <textarea value={storyText} onChange={e => setStoryText(e.target.value)} placeholder="O que estás a pensar?" rows={3} className="w-full bg-transparent border border-cyber-border px-3 py-2 font-mono text-sm text-cyber-text placeholder:text-cyber-text-faint focus:border-cyber-cyan/50 focus:outline-none mb-3" />
            {!isRecording ? (
              <div className="flex flex-wrap gap-2 mb-4">
                <label className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-cyber-text-dim cursor-pointer hover:text-cyber-cyan border border-cyber-border px-2 py-1">
                  <ImageIcon size={12} /> Imagem
                  <input type="file" accept="image/*" className="hidden" onChange={e => { setStoryFile(e.target.files?.[0] || null); setStoryMediaType('image'); }} />
                </label>
                <button onClick={startRecording} className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-cyber-text-dim hover:text-cyber-cyan border border-cyber-border px-2 py-1">
                  <Mic size={12} /> Gravar Áudio
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 mb-4 bg-cyber-red/10 border border-cyber-red/30 p-2">
                <div className="h-3 w-3 rounded-full bg-cyber-red animate-pulse" />
                <span className="font-mono text-xs text-cyber-red">A GRAVAR... {recordDuration}s</span>
                <button onClick={stopRecording} className="ml-auto text-cyber-red hover:text-white"><Square size={16} /></button>
              </div>
            )}
            {storyFile && <p className="font-mono text-[9px] text-cyber-cyan truncate mb-2">Anexo: {storyFile.name}</p>}
            <div className="space-y-2 mb-4">
              <div>
                <p className="font-mono text-[10px] text-cyber-text-dim mb-1">QUEIMAR STORY</p>
                <select value={storyBurnTrigger} onChange={e => setStoryBurnTrigger(e.target.value as any)} className="w-full bg-cyber-bg border border-cyber-border px-2 py-1 font-mono text-xs text-cyber-text focus:outline-none">
                  <option value="none">Nunca (Dura 24h)</option>
                  <option value="after_first_view">Após 1ª visualização</option>
                  <option value="after_reaction">Após uma reação</option>
                </select>
              </div>
              <div>
                <p className="font-mono text-[10px] text-cyber-text-dim mb-1">DESBLOQUEAR EM (OPCIONAL)</p>
                <input type="datetime-local" value={storyUnlockAt} onChange={e => setStoryUnlockAt(e.target.value)} className="w-full bg-cyber-bg border border-cyber-border px-2 py-1 font-mono text-xs text-cyber-text focus:outline-none" />
              </div>
            </div>
            <button onClick={handleSaveStory} disabled={!storyText.trim() && !storyFile} className="clip-hud-sm w-full border border-cyber-cyan/30 bg-cyber-cyan/10 px-4 py-3 font-mono text-xs tracking-widest text-cyber-cyan transition-colors hover:bg-cyber-cyan/20 disabled:opacity-30">{editingStoryId ? 'GUARDAR ALTERAÇÕES' : 'PUBLICAR'}</button>
          </motion.div>
        </motion.div>
      )}</AnimatePresence>

      <AnimatePresence>{activeGroup && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex flex-col bg-black/95 backdrop-blur-md">
          <div className="flex gap-1 px-4 pt-4 w-full">
            {activeGroup.stories.map((_, i) => (
              <div key={i} className="h-1 flex-1 bg-white/20 rounded-full overflow-hidden">
                {i === storyIndex && <motion.div className="h-full bg-white" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 5, ease: 'linear' }} />}
                {i < storyIndex && <div className="h-full bg-white" />}
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center p-4">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full overflow-hidden bg-cyber-panel border border-cyber-border">
                {activeGroup.profile?.avatar_path && <img src={imageUrls[activeGroup.profile.avatar_path] || ''} className="h-full w-full object-cover" />}
              </div>
              <span className="font-mono text-sm text-white">{activeGroup.profile?.nickname}</span>
              <span className="font-mono text-[10px] text-white/50">{relativeTime(activeGroup.stories[storyIndex].created_at)}</span>
            </div>
            <div className="flex items-center gap-3">
              {activeGroup.is_own && (
                <>
                  <button onClick={() => handleDeleteStory(activeGroup.stories[storyIndex].id)} className="text-white/70 hover:text-red-500"><Trash2 size={18} /></button>
                  {showViewers ? <button onClick={() => setShowViewers(false)} className="text-white/70 hover:text-white"><EyeOff size={18} /></button> : <button onClick={() => setShowViewers(true)} className="text-white/70 hover:text-white flex items-center gap-1 font-mono text-xs"><Eye size={18} /> {viewersList.length}</button>}
                </>
              )}
              <button aria-label="Fechar visualizador de stories" onClick={handleStoriesBack} className="flex h-11 w-11 items-center justify-center text-white/70 hover:text-white"><X size={20} /></button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 relative group" onClick={() => { if(!showViewers) handleNextStory(); }}>
            <button onClick={(e) => { e.stopPropagation(); handlePrevStory(); }} className={`absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-black/50 rounded-full text-white transition-opacity ${storyIndex === 0 ? 'opacity-0' : 'opacity-100 hover:bg-black/80'}`}><ChevronLeft size={24} /></button>
            <button onClick={(e) => { e.stopPropagation(); handleNextStory(); }} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-black/50 rounded-full text-white transition-opacity opacity-100 hover:bg-black/80"><ChevronRight size={24} /></button>
            <div className="relative max-w-md w-full flex flex-col items-center justify-center" onClick={(e) => e.stopPropagation()}>
              {activeGroup.stories[storyIndex].media_type === 'audio' && activeGroup.stories[storyIndex].media_path && (
                 <div className="w-full max-w-sm p-6 glass clip-hud-sm border-cyber-cyan/30 flex flex-col items-center gap-4">
                   <Volume2 size={40} className="text-cyber-cyan animate-pulse" />
                   <audio src={imageUrls[activeGroup.stories[storyIndex].media_path] || ''} controls className="w-full" autoPlay />
                 </div>
              )}
              {activeGroup.stories[storyIndex].media_type === 'image' && activeGroup.stories[storyIndex].media_path && <img src={imageUrls[activeGroup.stories[storyIndex].media_path] || ''} alt="" className="w-full rounded-lg object-contain max-h-[60vh]" />}
              {activeGroup.stories[storyIndex].content_encrypted && (
                <div className={`${activeGroup.stories[storyIndex].media_path ? 'mt-4' : 'py-12 text-center'}`}><p className="font-sans text-xl text-white drop-shadow-md">{activeGroup.stories[storyIndex].content_encrypted}</p></div>
              )}
              {!activeGroup.is_own && (
                <button onClick={(e) => { e.stopPropagation(); handleGhostReaction(); }} className="mt-8 flex items-center gap-2 px-4 py-2 border border-cyber-magenta/40 bg-cyber-magenta/10 text-cyber-magenta font-mono text-xs tracking-widest hover:bg-cyber-magenta/20 transition-all">
                  <Sparkles size={14} /> REAÇÃO FANTASMA
                </button>
              )}
            </div>
          </div>
          {showViewers && activeGroup.is_own && (
            <div className="absolute bottom-0 left-0 right-0 glass border-t border-cyber-border p-4 rounded-t-2xl bg-cyber-bg/95 backdrop-blur-xl max-h-[40vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-sm text-cyber-text tracking-widest flex items-center gap-2"><Eye size={16} /> VISUALIZAÇÕES ({viewersList.length})</span>
              </div>
              <div className="space-y-2">
                {viewersList.length === 0 && <p className="font-mono text-xs text-cyber-text-dim">Ninguém viu ainda.</p>}
                {viewersList.map(v => (
                  <div key={v.id} className="flex items-center gap-2 text-sm font-mono text-cyber-text">
                    {v.is_anonymous ? <EyeOff size={12} className="text-cyber-text-faint" /> : <Eye size={12} className="text-cyber-green" />}
                    <span>{v.is_anonymous ? 'Anónimo' : v.profile?.nickname}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}</AnimatePresence>

      <AnimatePresence>{showAddFriend && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowAddFriend(false)}>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass clip-hud mx-6 w-full max-w-sm border-cyber-green/20 p-6">
            <div className="flex items-center justify-between mb-4"><span className="font-mono text-sm tracking-widest text-cyber-green">ADICIONAR AMIGO</span><button onClick={() => setShowAddFriend(false)} className="text-cyber-text-dim hover:text-cyber-red"><X size={16} /></button></div>
            <div className="flex gap-2 mb-4">
              <input type="text" value={friendSearch} onChange={e => setFriendSearch(e.target.value)} placeholder="ID ou Nickname" className="flex-1 bg-transparent border border-cyber-border px-3 py-2 font-mono text-sm text-cyber-green focus:border-cyber-green/50 focus:outline-none" />
              <button onClick={handleSearchFriend} className="clip-hud-sm border border-cyber-green/30 bg-cyber-green/10 px-4 py-2 font-mono text-xs text-cyber-green hover:bg-cyber-green/20"><Search size={14} /></button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {searchResults.map(u => (
                <div key={u.id} className="flex items-center justify-between p-2 border border-cyber-border bg-cyber-panel/50">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-cyber-bg flex items-center justify-center border border-cyber-border">
                      {u.avatar_path ? <img src={imageUrls[u.avatar_path] || ''} className="h-full w-full rounded-full object-cover" /> : <Users size={14} className="text-cyber-text-dim" />}
                    </div>
                    <div><p className="font-mono text-xs text-cyber-text">{u.display_name || u.nickname}</p></div>
                  </div>
                  <button onClick={() => handleAddFriend(u.id)} className="font-mono text-[10px] text-cyber-cyan hover:text-cyber-green flex items-center gap-1"><UserPlus size={12} /> ADD</button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}</AnimatePresence>

      <AnimatePresence>{showCreate && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowCreate(false)}><motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass clip-hud mx-6 max-w-sm border-cyber-green/20 p-6"><p className="mb-4 font-mono text-sm tracking-widest text-cyber-green">NOVO CANAL</p><div className="space-y-2"><button onClick={() => { setShowCreate(false); onCreateChannel(); }} className="clip-hud-sm flex w-full items-center gap-3 border border-cyber-green/30 bg-cyber-green/10 px-4 py-3 font-mono text-xs tracking-widest text-cyber-green transition-colors hover:bg-cyber-green/20"><Hash size={16} />CRIAR CANAL</button><button onClick={() => { setShowCreate(false); setShowJoinCode(true); }} className="clip-hud-sm flex w-full items-center gap-3 border border-cyber-cyan/30 bg-cyber-cyan/10 px-4 py-3 font-mono text-xs tracking-widest text-cyber-cyan transition-colors hover:bg-cyber-cyan/20"><Lock size={16} />ENTRAR COM CÓDIGO</button></div><button onClick={() => setShowCreate(false)} className="mt-4 block w-full text-center font-mono text-[10px] tracking-widest text-cyber-text-faint transition-colors hover:text-cyber-red">CANCELAR</button></motion.div></motion.div>)}</AnimatePresence>

      <AnimatePresence>{showJoinCode && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowJoinCode(false)}><motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass clip-hud mx-6 max-w-sm border-cyber-cyan/20 p-6"><p className="mb-4 font-mono text-sm tracking-widest text-cyber-cyan">ENTRAR COM CÓDIGO</p><input type="text" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="CÓDIGO DO CANAL" maxLength={12} className="mb-4 w-full bg-transparent font-mono text-lg text-cyber-green placeholder-cyber-text-faint focus:outline-none" /><div className="flex gap-3"><button onClick={() => setShowJoinCode(false)} className="clip-hud-sm flex-1 border border-cyber-text-faint/30 px-4 py-3 font-mono text-xs tracking-widest text-cyber-text-dim transition-colors hover:text-cyber-text">CANCELAR</button><button onClick={handleJoinByCode} className="clip-hud-sm flex-1 border border-cyber-cyan/30 bg-cyber-cyan/10 px-4 py-3 font-mono text-xs tracking-widest text-cyber-cyan transition-colors hover:bg-cyber-cyan/20">ENTRAR</button></div></motion.div></motion.div>)}</AnimatePresence>

      {showStoriesScreen && <StoriesScreen storyGroups={storyGroups} myStories={myStories} imageUrls={imageUrls} seenStoryIds={seenStoryIds} onBack={handleStoriesBack} onOpenGroup={openStoryGroup} onAddStory={() => { setEditingStoryId(null); setShowStoryCreator(true); }} onOpenMine={() => openStoryGroup({ user_id: profile.id, profile, stories: myStories, has_unseen: false, is_own: true })} isLoading={storiesLoading} hasError={storiesError} />}

      <AnimatePresence>{showArchived && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowArchived(false)}><motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass clip-hud mx-6 max-w-sm max-h-[80vh] overflow-y-auto border-cyber-text-faint/20 p-6"><p className="mb-4 font-mono text-sm tracking-widest text-cyber-text-dim">ARQUIVADAS</p>{archivedRooms.length === 0 ? (<p className="py-4 text-center font-mono text-[10px] tracking-widest text-cyber-text-faint">NENHUMA CONVERSA ARQUIVADA</p>) : (<div className="space-y-2">{archivedRooms.map((rm) => { const roomData = (rm as any).rooms; if (!roomData) return null; return (<div key={rm.id} className="flex items-center gap-2"><span className="flex-1 truncate font-mono text-xs text-cyber-text-dim">{roomData.name || roomData.code}</span><button onClick={() => handleUnarchive(roomData.id)} className="font-mono text-[10px] tracking-widest text-cyber-cyan transition-colors hover:text-cyber-green">DESARQUIVAR</button></div>); })}</div>)}<button onClick={() => setShowArchived(false)} className="mt-4 block w-full text-center font-mono text-[10px] tracking-widest text-cyber-text-faint transition-colors hover:text-cyber-red">FECHAR</button></motion.div></motion.div>)}</AnimatePresence>
    </div>
  );
}

interface RoomItemProps {
  name: string; roomId?: string; roomCode?: string; topic: string; lastMessage: string; timestamp: string; unreadCount: number; markedUnread?: boolean;
  isPinned?: boolean; isMuted?: boolean; isPublic?: boolean; isPermanent?: boolean; expiresAt?: string | null;
  isOwner?: boolean; isSystemRoom?: boolean; avatarUrl?: string | null; isMenuOpen?: boolean;
  onOpenMenu?: (anchor: DOMRect) => void; onClick: () => void; onArchive?: () => void; onPin?: () => void;
  onMute?: () => void; onLeave?: () => void; onDelete?: () => void;
}

function RoomItem(props: RoomItemProps) {
  const reduceMotion = useReducedMotion();
  const rowRef = useRef<HTMLButtonElement>(null);
  const wasMenuOpenRef = useRef(false);
  const longPress = useLongPress({ onLongPress: () => { if (props.onOpenMenu && rowRef.current) props.onOpenMenu(rowRef.current.getBoundingClientRect()); } });
  const { handlers, consumeClick } = longPress;
  useEffect(() => {
    if (wasMenuOpenRef.current && !props.isMenuOpen) rowRef.current?.focus();
    wasMenuOpenRef.current = !!props.isMenuOpen;
  }, [props.isMenuOpen]);
  const handleClick = () => { if (!consumeClick()) props.onClick(); };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (props.onOpenMenu && ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu')) {
      event.preventDefault();
      if (rowRef.current) props.onOpenMenu(rowRef.current.getBoundingClientRect());
    }
  };
  const expiresAt = props.expiresAt ? new Date(props.expiresAt).getTime() : null;
  const remainingMs = expiresAt === null ? null : expiresAt - Date.now();
  const isExpired = remainingMs !== null && remainingMs <= 0;
  const expiresSoon = !props.isPermanent && remainingMs !== null && remainingMs > 0 && remainingMs < 24 * 60 * 60 * 1000;
  const expiryLabel = remainingMs === null ? '' : remainingMs < 60 * 60 * 1000
    ? `${Math.max(1, Math.ceil(remainingMs / 60000))} min`
    : `${Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)))} h`;
  const initials = props.name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || props.name.slice(0, 2).toUpperCase();
  const hasUnread = props.unreadCount > 0 || !!props.markedUnread;

  return (
    <motion.div layout initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative">
      <button ref={rowRef} type="button" {...(props.onOpenMenu ? handlers : {})} onClick={handleClick} onKeyDown={handleKeyDown} data-menu-open={props.isMenuOpen ? 'true' : undefined} className={`ds-room-row flex w-full cursor-pointer items-center gap-3 border-b border-cyber-border text-left transition-colors hover:bg-cyber-panel/50 ${props.isMenuOpen ? 'border-cyber-green/40 bg-cyber-panel-2' : ''} ${isExpired ? 'opacity-60' : ''}`}>
        <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-cyber-green/10 ${isExpired ? 'grayscale' : ''}`}>
          {props.avatarUrl ? <img src={props.avatarUrl} alt="" className="h-full w-full object-cover" /> : props.isSystemRoom ? <Sparkles size={21} className="text-cyber-magenta" /> : props.isPublic ? <Hash size={21} className="text-cyber-cyan" /> : <span className="font-mono text-[15px] font-medium text-cyber-green">{initials.slice(0, 2)}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 flex min-w-0 items-center gap-1.5">
            <span className={`truncate font-sans text-[15.5px] leading-5 text-cyber-text ${hasUnread ? 'font-bold' : 'font-semibold'}`}>{props.name}</span>
            {props.isPinned && <span title="Fixada" className="shrink-0"><Pin size={12} aria-label="Fixada" className="text-cyber-text-dim" /></span>}
            {props.isMuted && <span title="Silenciada" className="shrink-0"><BellOff size={12} aria-label="Silenciada" className="text-cyber-text-dim" /></span>}
          </span>
          <span className={`block truncate font-sans text-[13.5px] leading-5 ${hasUnread ? 'font-semibold text-cyber-text' : 'text-cyber-text-dim'}`}>{props.lastMessage || 'Sem mensagens'}</span>
          {(isExpired || expiresSoon) && <span className={`mt-1 inline-flex ${isExpired ? 'rounded-sm bg-cyber-panel-2 px-2 py-1 font-mono text-[11px] text-cyber-text-dim' : 'ds-chip-amber'}`}>{isExpired ? 'Expirada' : `expira em ${expiryLabel}`}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="font-mono text-[11px] text-cyber-text-dim">{props.timestamp}</span>
          {props.unreadCount > 0 && <span className={`flex h-[22px] min-w-[22px] items-center justify-center rounded px-1.5 font-mono text-[11.5px] font-semibold ${props.isMuted ? 'bg-cyber-panel-2 text-cyber-text-dim' : 'bg-cyber-green text-cyber-bg'}`}><span aria-hidden="true">{formatUnreadCount(props.unreadCount)}</span><span className="sr-only">{props.unreadCount} não lidas</span></span>}
          {props.unreadCount === 0 && props.markedUnread && <span className="flex h-[22px] min-w-[22px] items-center justify-center"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-cyber-green" /><span className="sr-only">Marcada como não lida</span></span>}
        </span>
      </button>
    </motion.div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="py-12 text-center">
      <MessageSquare size={32} aria-hidden="true" className="mx-auto mb-3 text-cyber-text-faint" />
      <p className="font-sans text-sm text-cyber-text-dim">{text}</p>
    </div>
  );
}
