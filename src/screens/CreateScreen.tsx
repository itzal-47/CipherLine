import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, AlertCircle, Check, Info, Lock, Loader2, Share2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { generateRoomCode } from '@/lib/crypto';
import { saveParticipantCreds } from '@/lib/device';
import { joinRoomSecure } from '@/lib/participant';
import { CopyButton } from '@/components/CopyButton';
import type { BurnConfig } from '@/types';
import { CRYPTO_V2_CREATE } from '@/lib/flags';
import { generateRoomSecret } from '@/lib/cryptoV2';
import { getRoomSecret, saveRoomSecret } from '@/lib/roomKeys';
import { InviteSheet } from '@/components/InviteSheet';
import { getJoinToken } from '@/lib/roomCrypto';
import { SECURE_READS } from '@/lib/flags';
import { watchForOtherParticipant } from '@/lib/roomData';
import type { RoomCredentials } from '@/lib/roomData';

interface CreateScreenProps {
  nickname: string;
  onBack: () => void;
  onChannelCreated: (
    roomId: string,
    roomCode: string,
    participantId: string,
    secret: string | null,
    isPermanent: boolean,
    cryptoVersion: 1 | 2,
  ) => void;
  isGuest?: boolean;
  userId?: string;
  userNickname?: string;
}

type CodeType = 'auto' | 'custom';
type Duration = 'temp' | 'permanent';
type Visibility = 'private' | 'public';

interface SegmentOption {
  label: string;
  value: string;
  disabled?: boolean;
}

function SegmentGroup({ label, value, options, onChange, tone = 'green' }: {
  label: string;
  value: string;
  options: SegmentOption[];
  onChange: (value: string) => void;
  tone?: 'green' | 'amber';
}) {
  const selectedClass = tone === 'amber'
    ? 'border-cyber-amber/50 bg-cyber-amber/10 text-cyber-amber'
    : 'border-cyber-green/50 bg-cyber-green/10 text-cyber-green';
  const idleClass = tone === 'amber'
    ? 'hover:border-cyber-amber/30'
    : 'hover:border-cyber-green/30 hover:text-cyber-text';

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-2 gap-2"
      onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const enabledOptions = options.filter((option) => !option.disabled);
        const currentIndex = enabledOptions.findIndex((option) => option.value === value);
        const offset = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        const nextIndex = (currentIndex + offset + enabledOptions.length) % enabledOptions.length;
        const nextOption = enabledOptions[nextIndex];
        if (!nextOption) return;
        onChange(nextOption.value);
        Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
          .find((button) => button.dataset.radioValue === nextOption.value)
          ?.focus();
      }}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={option.disabled || undefined}
            aria-label={option.label}
            data-radio-value={option.value}
            tabIndex={selected ? 0 : -1}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={`flex min-h-11 items-center justify-center rounded-md border px-3 py-2 text-center font-sans text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green disabled:cursor-not-allowed disabled:opacity-50 ${selected ? selectedClass : `border-cyber-border bg-cyber-panel/50 text-cyber-text-dim ${idleClass}`}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function CreateScreen({ nickname, onBack, onChannelCreated, isGuest, userId, userNickname }: CreateScreenProps) {
  const reduceMotion = useReducedMotion();
  const [codeType, setCodeType] = useState<CodeType>('auto');
  const [duration, setDuration] = useState<Duration>('temp');
  const [deadManDays, setDeadManDays] = useState<number | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [topic, setTopic] = useState('');
  const [roomName, setRoomName] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [codeStatus, setCodeStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [createdCryptoVersion, setCreatedCryptoVersion] = useState<1 | 2>(1);
  const [, setParticipantId] = useState('');
  const [status, setStatus] = useState('À espera de participantes…');
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'config' | 'creating' | 'waiting'>('config');
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const watchCancelRef = useRef<(() => void) | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (channelRef.current) channelRef.current.unsubscribe();
      watchCancelRef.current?.();
    };
  }, []);

  const checkCodeAvailability = useCallback((code: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setCodeStatus('checking');
    debounceRef.current = setTimeout(async () => {
      const { data } = await supabase.rpc('find_room_by_code', { p_code: code });
      setCodeStatus(data && data.length > 0 ? 'taken' : 'available');
    }, 500);
  }, []);

  const sanitizeCode = (raw: string): string => {
    return raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  };

  const handleCustomCodeChange = (raw: string) => {
    const sanitized = sanitizeCode(raw);
    setCustomCode(sanitized);
    if (sanitized.length < 4) {
      setCodeStatus('idle');
      if (debounceRef.current) clearTimeout(debounceRef.current);
      return;
    }
    checkCodeAvailability(sanitized);
  };

  const canCreate = () => {
    if (codeType === 'auto') return true;
    return customCode.length >= 4 && customCode.length <= 24 && codeStatus === 'available';
  };

  const handleCreate = async () => {
    setError('');
    setPhase('creating');

    const code = codeType === 'auto' ? generateRoomCode() : customCode;
    const isPermanent = isGuest ? false : duration === 'permanent';
    const burnConfig: BurnConfig = { mode: 'off', seconds: 0 };
    const isPublic = visibility === 'public';
    const cryptoVersion: 1 | 2 = !isPublic && CRYPTO_V2_CREATE ? 2 : 1;
    const secret = cryptoVersion === 2 ? generateRoomSecret() : null;
    setCreatedCryptoVersion(cryptoVersion);
    const joinToken = secret ? await getJoinToken(code, secret) : null;

    setRoomCode(code);

    const { data: room, error: roomErr } = await supabase.rpc('create_room', {
      p_code: code,
      p_is_permanent: isPermanent,
      p_owner_id: userId || null,
      p_name: roomName.trim() || null,
      p_is_public: isPublic,
      p_topic: topic || null,
      p_dead_man_switch_days: isPermanent ? deadManDays : null,
      p_default_burn_config: JSON.parse(JSON.stringify(burnConfig)),
      p_crypto_version: cryptoVersion,
      p_join_token: joinToken,
    });

    if (roomErr || !room || room.length === 0) {
      setError(roomErr?.message?.includes('JÁ EM USO') ? 'Esse código já está em uso. Escolhe outro.' : 'Não foi possível criar a sala. Tenta outra vez.');
      setPhase('config');
      return;
    }

    const createdRoom = Array.isArray(room) ? room[0] : room;

    // Entrada segura: cria/retoma participante e obtém segredo único.
    let joined;
    try {
      joined = await joinRoomSecure(code, userNickname || nickname, userId || null, joinToken);
    } catch {
      setError('Não foi possível registar a tua participação. Tenta outra vez.');
      setPhase('config');
      return;
    }

    saveParticipantCreds(code, userNickname || nickname, joined.participantId, joined.secret);
    if (secret) {
      saveRoomSecret(code, secret);
    }
    setParticipantId(joined.participantId);
    setStatus('À espera de participantes…');
    setPhase('waiting');

    if (SECURE_READS) {
      const creds: RoomCredentials = { roomId: createdRoom.id, participantId: joined.participantId, secret: joined.secret };
      watchCancelRef.current = watchForOtherParticipant(creds, () => onChannelCreated(createdRoom.id, code, joined.participantId, joined.secret, isPermanent, cryptoVersion));
    } else {
      channelRef.current = supabase.channel(`room-${createdRoom.id}`);
      channelRef.current
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'participants', filter: `room_id=eq.${createdRoom.id}` },
          (payload) => {
            if (payload.new.id !== joined.participantId) {
              onChannelCreated(createdRoom.id, code, joined.participantId, joined.secret, isPermanent, cryptoVersion);
            }
          },
        )
        .subscribe();
    }
  };

  if (phase === 'waiting') {
    return (
      <div className="flex h-full flex-col overflow-hidden px-4">
        <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-cyber-border py-2">
          <button type="button" onClick={onBack} aria-label="Voltar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1 className="font-sans text-xl font-semibold text-cyber-text">Sala criada</h1>
        </header>

        <motion.main
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-5 pb-[calc(20px+env(safe-area-inset-bottom))]"
        >
          <section className="ds-glass mx-auto w-full max-w-md rounded-lg p-5 text-center sm:p-6">
            <div className="mb-4 flex items-center justify-center gap-2 font-sans text-[15px] text-cyber-text-dim" role="status" aria-live="polite">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-cyber-green" />
              {status}
            </div>
            <p className="mb-2 font-sans text-[14px] text-cyber-text-dim">Código da sala</p>
            <h2 className="break-all font-mono text-3xl font-semibold leading-tight text-cyber-text sm:text-4xl" translate="no">
              {roomCode}
            </h2>
            {createdCryptoVersion === 2 ? (
              <>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <CopyButton
                    text={roomCode}
                    label="Copiar código"
                    copiedLabel="Copiado"
                    className="ds-btn-secondary !h-11 !min-h-11 px-4 !font-sans !text-[14px] !font-medium !tracking-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"
                    labelClassName="!text-cyber-green"
                  />
                  <div className="inline-flex h-11 min-h-11 items-center gap-2 rounded-md bg-cyber-green/10 px-3 font-sans text-[13px] text-cyber-green">
                    <Lock size={16} aria-hidden="true" /> Sala cifrada
                  </div>
                </div>
                <button type="button" onClick={() => setShowInvite(true)} className="ds-btn-primary mt-3 flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
                  <Share2 size={18} aria-hidden="true" /> Abrir convite
                </button>
                <p className="mt-3 text-left font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                  Envia o convite (link ou QR) à pessoa com quem queres falar.
                </p>
                <p className="mt-2 text-left font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                  Quem tiver o convite pode ler o histórico desta sala. Neste dispositivo, a chave fica guardada para voltares a abrir a sala.
                </p>
              </>
            ) : (
              <>
                <CopyButton
                  text={roomCode}
                  label="Copiar código"
                  copiedLabel="Copiado"
                  className="ds-btn-secondary mt-4 !h-11 !min-h-11 px-4 !font-sans !text-[14px] !font-medium !tracking-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"
                  labelClassName="!text-cyber-green"
                />
                <p className="mt-3 text-left font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                  Partilha o código com a pessoa com quem queres falar.
                </p>
              </>
            )}

            {duration === 'permanent' && !isGuest && (
              <p className="mt-3 font-sans text-[13px] text-cyber-text-dim">Sala permanente</p>
            )}
            {visibility === 'public' && !isGuest && (
              <p className="mt-1 font-sans text-[13px] text-cyber-text-dim">Sala pública</p>
            )}
          </section>

          <InviteSheet open={showInvite && createdCryptoVersion === 2 && !!getRoomSecret(roomCode)} roomCode={roomCode} secret={getRoomSecret(roomCode) ?? ''} onClose={() => setShowInvite(false)} />
        </motion.main>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden px-4">
      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-cyber-border py-2">
        <button type="button" onClick={onBack} aria-label="Voltar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1 className="font-sans text-xl font-semibold text-cyber-text">Criar sala</h1>
      </header>

      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 pb-6"
      >
        <div className="mx-auto w-full max-w-md space-y-4">
          {error && <p role="alert" className="rounded-md border border-cyber-red/30 bg-cyber-red/5 p-3 font-sans text-[14px] leading-relaxed text-cyber-red">{error}</p>}

          {isGuest && (
            <div className="ds-glass flex items-start gap-3 rounded-lg p-4">
              <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-cyber-green" />
              <p className="font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                Como convidado só podes criar salas temporárias. Cria uma conta para teres salas permanentes.
              </p>
            </div>
          )}

          <section className="ds-glass rounded-lg p-4">
            <label htmlFor="room-name" className="mb-2 block font-sans text-[14px] text-cyber-text">Nome da sala</label>
            <input id="room-name" name="room-name" type="text" value={roomName} onChange={(event) => setRoomName(event.target.value)} maxLength={60} placeholder="Ex.: Amigos ou projeto" autoComplete="off" className="ds-field w-full font-sans text-cyber-text placeholder:text-cyber-text-faint focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green/60" />
            <p className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-text-dim">Opcional. O nome aparece na sala, mas não substitui o código de acesso.</p>
          </section>

          {!isGuest && (
            <section className="ds-glass rounded-lg p-4">
              <h2 className="mb-2 font-sans text-[14px] text-cyber-text">A sala é…</h2>
              <SegmentGroup
                label="Visibilidade da sala"
                value={visibility}
                onChange={(value) => setVisibility(value as Visibility)}
                options={[{ label: 'Privada', value: 'private' }, { label: 'Pública', value: 'public' }]}
              />
              <p className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                {visibility === 'private' ? 'Só quem tem o convite ou o código pode entrar.' : 'Qualquer conta pode encontrar esta sala.'}
              </p>
              {visibility === 'public' && (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-cyber-amber/25 bg-cyber-amber/5 p-3">
                  <Info size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-cyber-amber" />
                  <p className="font-sans text-[13px] leading-relaxed text-cyber-amber">As salas públicas não são privadas: qualquer conta pode ler as mensagens.</p>
                </div>
              )}
              {visibility === 'public' && (
                <div className="mt-3">
                  <label htmlFor="room-topic" className="mb-2 block font-sans text-[14px] text-cyber-text">Descrição (opcional)</label>
                  <input id="room-topic" name="room-topic" type="text" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={100} placeholder="Sobre o que é esta sala?" autoComplete="off" className="ds-field w-full font-sans text-cyber-text placeholder:text-cyber-text-faint focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green/60" />
                </div>
              )}
            </section>
          )}

          <section className="ds-glass rounded-lg p-4">
            <h2 className="mb-2 font-sans text-[14px] text-cyber-text">Código da sala</h2>
            <SegmentGroup
              label="Tipo de código"
              value={codeType}
              onChange={(value) => setCodeType(value as CodeType)}
              options={[{ label: 'Gerar automaticamente', value: 'auto' }, { label: 'Escolher código', value: 'custom' }]}
            />
            <p className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
              {codeType === 'auto' ? 'É gerado um código para esta sala.' : 'Escolhe um código com pelo menos 4 caracteres.'}
            </p>

            {codeType === 'custom' && (
              <div className="mt-3">
                <label htmlFor="custom-room-code" className="mb-2 block font-sans text-[14px] text-cyber-text">Código personalizado</label>
                <input
                  id="custom-room-code"
                  name="custom-room-code"
                  type="text"
                  value={customCode}
                  onChange={(event) => handleCustomCodeChange(event.target.value)}
                  maxLength={24}
                  placeholder="EXEMPLO-1234"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="ds-field w-full font-mono text-lg uppercase text-cyber-text placeholder:font-sans placeholder:text-[14px] placeholder:normal-case placeholder:text-cyber-text-faint focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green/60"
                />
                <div className="mt-2 min-h-6" role="status" aria-live="polite">
                  {codeStatus === 'checking' && <span className="flex items-center gap-2 font-sans text-[13px] text-cyber-text-dim"><Loader2 size={16} aria-hidden="true" className={reduceMotion ? '' : 'animate-spin'} />A verificar…</span>}
                  {codeStatus === 'available' && <span className="flex items-center gap-2 font-sans text-[13px] text-cyber-green"><Check size={16} aria-hidden="true" />Disponível</span>}
                  {codeStatus === 'taken' && <span className="flex items-center gap-2 font-sans text-[13px] text-cyber-red"><AlertCircle size={16} aria-hidden="true" />Já em uso</span>}
                  {codeStatus === 'idle' && customCode.length > 0 && customCode.length < 4 && <span className="font-sans text-[13px] text-cyber-text-dim">O código precisa de pelo menos 4 caracteres.</span>}
                </div>
                {codeStatus === 'taken' && <p role="alert" className="mt-1 font-sans text-[13px] leading-relaxed text-cyber-red">Esse código já está em uso. Escolhe outro.</p>}
                <div className="mt-3 flex items-start gap-2 rounded-md border border-cyber-amber/25 bg-cyber-amber/5 p-3">
                  <Info size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-cyber-amber" />
                  <p className="font-sans text-[13px] leading-relaxed text-cyber-amber">Os códigos personalizados são mais fáceis de adivinhar. Escolhe algo difícil de prever.</p>
                </div>
              </div>
            )}
          </section>

          <section className="ds-glass rounded-lg p-4">
            <h2 className="mb-2 font-sans text-[14px] text-cyber-text">Duração</h2>
            <SegmentGroup
              label="Duração da sala"
              value={duration}
              onChange={(value) => setDuration(value as Duration)}
              options={[{ label: 'Temporária · 24 h', value: 'temp' }, { label: 'Permanente', value: 'permanent', disabled: isGuest }]}
            />
            <p className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
              {isGuest
                ? 'Como convidado só podes criar salas temporárias.'
                : duration === 'temp'
                  ? 'A sala expira após 24 h de inatividade.'
                  : deadManDays
                    ? `A sala será eliminada se ninguém enviar mensagens durante ${deadManDays} dias.`
                    : 'A sala fica ativa até a eliminares, mesmo vazia.'}
            </p>
          </section>

          {duration === 'permanent' && !isGuest && (
            <section className="ds-glass rounded-lg p-4">
              <h2 className="mb-2 font-sans text-[14px] text-cyber-text">Aviso de inatividade</h2>
              <SegmentGroup
                label="Prazo de eliminação por inatividade"
                value={deadManDays === null ? 'none' : String(deadManDays)}
                onChange={(value) => setDeadManDays(value === 'none' ? null : Number(value))}
                tone="amber"
                options={[{ label: 'Sem limite', value: 'none' }, { label: '30 dias', value: '30' }, { label: '90 dias', value: '90' }, { label: '180 dias', value: '180' }]}
              />
              <p className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
                {deadManDays ? `Se ninguém enviar mensagens durante ${deadManDays} dias, a sala e o seu conteúdo serão eliminados.` : 'A sala não será eliminada por inatividade.'}
              </p>
            </section>
          )}
        </div>
      </motion.main>

      <footer className="shrink-0 border-t border-cyber-border bg-cyber-bg py-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={handleCreate}
            disabled={!canCreate() || phase === 'creating'}
            className="ds-btn-primary flex h-12 min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === 'creating' ? 'A criar…' : 'Criar sala'}
          </button>
        </div>
      </footer>
    </div>
  );
}
