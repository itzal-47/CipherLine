import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, LogIn } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { saveParticipantCreds } from '@/lib/device';
import { joinRoomSecure } from '@/lib/participant';
import { getJoinToken } from '@/lib/roomCrypto';
import { getRoomSecret, saveRoomSecret } from '@/lib/roomKeys';

interface JoinScreenProps {
  nickname: string;
  onBack: () => void;
  onChannelJoined: (
    roomId: string,
    roomCode: string,
    participantId: string,
    secret: string | null,
    isPermanent: boolean,
    cryptoVersion: 1 | 2,
  ) => void;
  onExpired: (roomCode: string, roomId: string | null, isOwner: boolean, hasOwner: boolean) => void;
  userId?: string;
  initialCode?: string;
  initialSecret?: string | null;
}

export function JoinScreen({ nickname, onBack, onChannelJoined, onExpired, userId, initialCode, initialSecret }: JoinScreenProps) {
  const [code, setCode] = useState(initialCode || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const reduceMotion = useReducedMotion();

  const sanitizeCode = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');

  const handleJoin = async () => {
    if (loading) return;
    const trimmed = sanitizeCode(code);
    if (!trimmed) {
      setError('Introduz o código da sala.');
      return;
    }

    setError('');
    setLoading(true);

    const { data: roomData, error: roomErr } = await supabase.rpc('find_room_by_code', {
      p_code: trimmed,
    });

    if (roomErr || !roomData || roomData.length === 0) {
      const { data: expiredRoom } = await supabase.rpc('find_room_by_code_any', { p_code: trimmed });
      if (expiredRoom && expiredRoom.length > 0) {
        const expired = (expiredRoom as { id?: string; is_owner?: boolean; has_owner?: boolean }[])[0];
        onExpired(trimmed, expired?.id ?? null, expired?.is_owner ?? false, expired?.has_owner ?? false);
        setLoading(false);
        return;
      }
      setError('Sala não encontrada. Verifica o código e tenta novamente.');
      setLoading(false);
      return;
    }

    const room = roomData[0];
    const isPermanent = room.is_permanent ?? false;

    // Gatilho de inatividade: verifica antes de deixar entrar.
    const { data: wasWiped } = await supabase.rpc('check_and_wipe_if_inactive', {
      p_room_id: room.id,
    });
    if (wasWiped) {
      const ownerId = room.owner_id as string | null | undefined;
      onExpired(trimmed, room.id, Boolean(userId && ownerId === userId), ownerId != null);
      setLoading(false);
      return;
    }

    // Entrada segura — a RPC trata de reconexão, device_id, user_id
    // e devolve o segredo único que será exigido nas escritas.
    let joined;
    let usedJoinSecret = false;
    try {
      const storedSecret = initialSecret || getRoomSecret(trimmed);
      usedJoinSecret = Boolean(storedSecret);
      const joinToken = storedSecret ? await getJoinToken(trimmed, storedSecret) : null;
      joined = await joinRoomSecure(trimmed, nickname, userId || null, joinToken);
    } catch (err) {
      const message = (err as Error).message || '';
      setError(message.includes('JOIN_TOKEN_INVALIDO')
        ? (usedJoinSecret ? 'O link de convite é inválido.' : 'Esta sala exige um link de convite.')
        : message || 'Não foi possível entrar na sala. Tenta novamente.');
      setLoading(false);
      return;
    }

    saveParticipantCreds(trimmed, nickname, joined.participantId, joined.secret);
    if (initialSecret) saveRoomSecret(trimmed, initialSecret);
    onChannelJoined(joined.roomId, trimmed, joined.participantId, joined.secret, isPermanent, joined.cryptoVersion);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-5 py-5 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        aria-label="Voltar"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"
      >
        <ArrowLeft size={20} aria-hidden="true" />
      </button>

      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
        className="m-auto flex w-full max-w-sm flex-col py-8"
      >
        <header className="mb-6">
          <h1 className="font-sans text-2xl font-semibold text-cyber-text">Entrar numa sala</h1>
          <p className="mt-2 font-sans text-[14px] leading-relaxed text-cyber-text-dim">
            Introduz o código para continuares.
          </p>
        </header>

        <section className="ds-glass rounded-lg p-5 sm:p-6">
          <label htmlFor="join-room-code" className="mb-2 block font-sans text-[14px] text-cyber-text">
            Código da sala
          </label>
          <input
            id="join-room-code"
            name="room-code"
            type="text"
            value={code}
            onChange={(event) => setCode(sanitizeCode(event.target.value))}
            readOnly={Boolean(initialSecret)}
            onKeyDown={(event) => { if (event.key === 'Enter') void handleJoin(); }}
            maxLength={24}
            placeholder="Código da sala"
            autoComplete="off"
            autoCapitalize="characters"
            inputMode="text"
            spellCheck={false}
            className="ds-field w-full font-mono text-center text-xl font-medium uppercase tracking-normal text-cyber-text placeholder:font-sans placeholder:text-base placeholder:normal-case placeholder:tracking-normal placeholder:text-cyber-text-faint focus:outline-none focus-visible:ring-2 focus-visible:ring-cyber-green/50"
          />

          {initialSecret && (
            <p className="mt-3 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
              Convite com chave de acesso detetado.
            </p>
          )}

          {error && <p role="alert" className="mt-3 font-sans text-[14px] leading-relaxed text-cyber-red">{error}</p>}

          <button
            type="button"
            onClick={() => void handleJoin()}
            disabled={loading}
            className="ds-btn-primary mt-5 flex h-12 min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green disabled:cursor-wait disabled:opacity-60"
          >
            {!loading && <LogIn size={18} aria-hidden="true" />}
            {loading ? 'A entrar…' : 'Entrar'}
          </button>
        </section>
      </motion.main>
    </div>
  );
}
