import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { ImageUploader } from '@/components/ImageUploader';
import { getImageUrl, deleteStorageFile, uploadBackgroundImage } from '@/lib/media';
import type { UserProfile } from '@/types';
import { PROFILE_COLUMNS } from '@/lib/columns';
import { hasAiConsent } from '@/lib/aiConsent';
import { matchesDeleteConfirmation } from '@/lib/deleteConfirmation';
import { applyMode, getStoredMode, setStoredMode, type ThemeMode } from '@/lib/themeMode';
import { SettingsShell } from '@/components/settings/SettingsShell';
import { SettingsMenu, type SettingsView } from '@/components/settings/SettingsMenu';
import { SettingsGeneral } from '@/components/settings/SettingsGeneral';
import { SettingsOtherViews } from '@/components/settings/SettingsOtherViews';

type DashBgMode = 'default' | 'clean';

interface SettingsScreenProps {
  profile: UserProfile | null;
  onClose: () => void;
  onSignOut: () => void;
  onAccountDeleted: () => void;
  theme: 'default' | 'overide';
  onSetTheme: (theme: 'default' | 'overide') => void;
  onProfileUpdated: () => void;
}

export function SettingsScreen({ profile, onClose, onSignOut, onAccountDeleted, theme, onSetTheme, onProfileUpdated }: SettingsScreenProps) {
  const reduceMotion = useReducedMotion();
  const [view, setView] = useState<SettingsView>('menu');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');

  // Perfil
  const [profileDisplayName, setProfileDisplayName] = useState(profile?.display_name || '');
  const [profileAvatarUrl, setProfileAvatarUrl] = useState('');
  const [pendingAvatarBlob, setPendingAvatarBlob] = useState<Blob | null>(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [aiConsentActive, setAiConsentActive] = useState(() => hasAiConsent());
  const [mode, setMode] = useState<ThemeMode>(() => getStoredMode());
  const [bgError, setBgError] = useState('');

  const handleSetMode = (nextMode: ThemeMode) => {
    setMode(nextMode);
    setStoredMode(nextMode);
    applyMode(nextMode);
  };

  // Fundo do Dashboard
  const [dashBgUrl, setDashBgUrl] = useState<string | null>(null);
  const [dashBgMode, setDashBgMode] = useState<DashBgMode>('default');
  const [dashBgApplyToChats, setDashBgApplyToChats] = useState(false);
  const [showDashBgPicker, setShowDashBgPicker] = useState(false);
  const [dashBgSaving, setDashBgSaving] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAccountEmail(data.user?.email || ''));
    if (profile?.avatar_path) {
      getImageUrl(profile.avatar_path).then((url) => { if (url) setProfileAvatarUrl(url); });
    }
    if (profile?.dashboard_bg_path) {
      getImageUrl(profile.dashboard_bg_path).then((url) => { if (url) setDashBgUrl(url); });
    }
    if (profile) {
      supabase
        .from('profiles')
        .select(PROFILE_COLUMNS.settings)
        .eq('id', profile.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            setDashBgApplyToChats(data.dashboard_bg_apply_to_chats || false);
            setDashBgMode((data.dashboard_bg_mode as DashBgMode) || 'default');
          }
        });
    }
  }, [profile?.avatar_path, profile?.dashboard_bg_path, profile?.id]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (showAvatarPicker) setShowAvatarPicker(false);
      else if (showDashBgPicker) setShowDashBgPicker(false);
      else if (deleteConfirm) {
        if (!deleting) {
          setDeleteConfirm(false);
          setDeletePhrase('');
          setDeleteError('');
        }
      }
      else if (view !== 'menu') setView('menu');
      else onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [view, onClose, showAvatarPicker, showDashBgPicker, deleteConfirm, deleting]);

  const saveProfile = async () => {
    if (!profile) return;
    setProfileSaving(true);
    try {
      let avatarPath = profile.avatar_path;
      if (pendingAvatarBlob) {
        const { uploadAvatar } = await import('@/lib/media');
        avatarPath = await uploadAvatar(profile.id, pendingAvatarBlob);
      }
      await supabase
        .from('profiles')
        .update({ display_name: profileDisplayName.trim() || null, avatar_path: avatarPath })
        .eq('id', profile.id);
      setPendingAvatarBlob(null);
      setProfileSaved(true);
      onProfileUpdated();
      setTimeout(() => setProfileSaved(false), 2000);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleDashBgUpload = async (blob: Blob) => {
    if (!profile) return;
    setShowDashBgPicker(false);
    setBgError('');
    setDashBgSaving(true);
    try {
      const path = await uploadBackgroundImage(profile.id, blob);
      const { error } = await supabase
        .from('profiles')
        .update({ dashboard_bg_path: path, dashboard_bg_mode: dashBgMode })
        .eq('id', profile.id);
      if (error) throw error;
      const url = await getImageUrl(path);
      if (url) setDashBgUrl(url);
      onProfileUpdated();
    } catch {
      setBgError('Não foi possível guardar o fundo. Tenta outra vez.');
    } finally {
      setDashBgSaving(false);
    }
  };

  const handleDashBgRemove = async () => {
    if (!profile || !profile.dashboard_bg_path) return;
    setBgError('');
    setDashBgSaving(true);
    try {
      await deleteStorageFile(profile.dashboard_bg_path);
      const { error } = await supabase.from('profiles').update({ dashboard_bg_path: null }).eq('id', profile.id);
      if (error) throw error;
      setDashBgUrl(null);
      onProfileUpdated();
    } catch {
      setBgError('Não foi possível repor o fundo. Tenta outra vez.');
    } finally {
      setDashBgSaving(false);
    }
  };

  const handleSetDashBgMode = async (mode: DashBgMode) => {
    setDashBgMode(mode);
    if (!profile) return;
    await supabase.from('profiles').update({ dashboard_bg_mode: mode }).eq('id', profile.id);
    onProfileUpdated();
  };

  const toggleApplyToChats = async () => {
    if (!profile) return;
    const next = !dashBgApplyToChats;
    setDashBgApplyToChats(next);
    await supabase.from('profiles').update({ dashboard_bg_apply_to_chats: next }).eq('id', profile.id);
    onProfileUpdated();
  };

  const submitFeedback = async (type: 'bug' | 'suggestion') => {
    if (!feedbackText.trim()) return;
    await supabase.from('feedback').insert({
      user_id: profile?.id || null,
      type,
      message: feedbackText.trim(),
      contact_email: feedbackEmail.trim() || null,
    });
    setFeedbackSent(true);
    setFeedbackText('');
    setFeedbackEmail('');
    setTimeout(() => { setFeedbackSent(false); setView('menu'); }, 2000);
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Sessão inválida.');
      const { error } = await supabase.functions.invoke('delete-account', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      await supabase.auth.signOut();
      onAccountDeleted();
    } catch {
      setDeleteError('Não foi possível eliminar a conta. Tenta outra vez.');
      setDeleting(false);
    }
  };

  const openDeleteModal = () => {
    setDeleteError('');
    setDeletePhrase('');
    setDeleteConfirm(true);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteConfirm(false);
    setDeleteError('');
    setDeletePhrase('');
  };

  const viewTitles: Record<SettingsView, string> = {
    menu: 'Definições', geral: 'Geral', perfil: 'Perfil', conta: 'Conta', sobre: 'Sobre',
    termos: 'Termos e privacidade', bug: 'Reportar um problema', sugestao: 'Enviar sugestão',
  };

  return (
    <SettingsShell title={viewTitles[view]} onBack={view === 'menu' ? onClose : () => setView('menu')}>
      <AnimatePresence mode="wait">
        {view === 'menu' && (
          <motion.div key="menu" className="flex min-h-full flex-col" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
            <SettingsMenu hasAccount={Boolean(profile)} onSelect={setView} />
          </motion.div>
        )}

        {view === 'geral' && (
          <motion.div key="geral" className="flex min-h-full flex-col" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
            <SettingsGeneral
              profile={profile}
              theme={theme}
              onSetTheme={onSetTheme}
              mode={mode}
              onSetMode={handleSetMode}
              aiConsentActive={aiConsentActive}
              onAiConsentChange={setAiConsentActive}
              dashBgUrl={dashBgUrl}
              dashBgMode={dashBgMode}
              dashBgApplyToChats={dashBgApplyToChats}
              dashBgSaving={dashBgSaving}
              bgError={bgError}
              onChooseImage={() => { setBgError(''); setShowDashBgPicker(true); }}
              onResetImage={handleDashBgRemove}
              onToggleApplyToChats={toggleApplyToChats}
              onSetDashBgMode={handleSetDashBgMode}
            />
          </motion.div>
        )}

        {view !== 'menu' && view !== 'geral' && (
          <motion.div key={view} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
            <SettingsOtherViews
              view={view}
              profile={profile}
              profileDisplayName={profileDisplayName}
              setProfileDisplayName={setProfileDisplayName}
              profileAvatarUrl={profileAvatarUrl}
              onPickAvatar={() => setShowAvatarPicker(true)}
              profileSaving={profileSaving}
              profileSaved={profileSaved}
              onSaveProfile={saveProfile}
              accountEmail={accountEmail}
              feedbackSent={feedbackSent}
              feedbackText={feedbackText}
              setFeedbackText={setFeedbackText}
              feedbackEmail={feedbackEmail}
              setFeedbackEmail={setFeedbackEmail}
              onSubmitFeedback={submitFeedback}
              onSignOut={onSignOut}
              deleteConfirm={deleteConfirm}
              setDeleteConfirm={(open) => { if (open) openDeleteModal(); else closeDeleteModal(); }}
              deleting={deleting}
              deleteError={deleteError}
              onDeleteAccount={handleDeleteAccount}
              deletePhrase={deletePhrase}
              setDeletePhrase={setDeletePhrase}
              onCloseDeleteModal={closeDeleteModal}
              deletePhraseIsValid={matchesDeleteConfirmation(deletePhrase)}
            />
          </motion.div>
        )}
      </AnimatePresence>
      {showAvatarPicker && (
        <ImageUploader
          onSend={(blob) => {
            setPendingAvatarBlob(blob);
            setProfileAvatarUrl(URL.createObjectURL(blob));
            setShowAvatarPicker(false);
          }}
          onCancel={() => setShowAvatarPicker(false)}
        />
      )}
      {showDashBgPicker && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowDashBgPicker(false)}>
          <motion.div onClick={(event) => event.stopPropagation()} className="w-full max-w-sm">
            <ImageUploader onSend={handleDashBgUpload} onCancel={() => setShowDashBgPicker(false)} />
          </motion.div>
        </motion.div>
      )}
    </SettingsShell>
  );
}
