import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, Square, X, Send, Upload } from 'lucide-react';

interface AudioRecorderProps {
  onSend: (blob: Blob, durationSeconds: number, fileName: string | null, burnAfterListen: boolean) => void;
  onCancel: () => void;
}

export function AudioRecorder({ onSend, onCancel }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recordButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    recordButtonRef.current?.focus();
    return () => {
      stopRecording(true);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('A gravação de áudio não está disponível neste navegador ou ligação (requer HTTPS).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setPreviewBlob(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        setFileName(null); // Gravado agora, não tem nome de ficheiro
      };

      mr.start();
      setIsRecording(true);
      setDuration(0);
      setWaveform([]);

      const ctx = new AudioContext();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateWaveform = () => {
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        for (let i = 0; i < 24; i++) {
          const idx = Math.floor((i / 24) * dataArray.length);
          bars.push(dataArray[idx] / 255);
        }
        setWaveform(bars);
        rafRef.current = requestAnimationFrame(updateWaveform);
      };
      updateWaveform();

      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } catch (err) {
      const name = (err as Error)?.name;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') setError('Acesso ao microfone recusado. Verifica as permissões do navegador.');
      else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') setError('Não foi encontrado nenhum microfone neste dispositivo.');
      else if (name === 'NotReadableError') setError('O microfone está a ser usado por outra aplicação.');
      else setError('Não foi possível aceder ao microfone. Tenta novamente.');
    }
  };

  const stopRecording = (silent = false) => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') mediaRecorderRef.current.stop();
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    if (audioContextRef.current) { audioContextRef.current.close(); audioContextRef.current = null; }
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (!silent) setIsRecording(false);
  };

  const handleDiscard = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewBlob(null); setPreviewUrl(null); setDuration(0); setWaveform([]); setFileName(null);
    onCancel();
  };

  const handleSend = () => {
    if (previewBlob) {
      onSend(previewBlob, duration, fileName, false);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) { setError('Formato inválido: escolhe um ficheiro de áudio.'); return; }
    const blob = new Blob([await file.arrayBuffer()], { type: file.type });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onloadedmetadata = () => {
      setPreviewBlob(blob); setPreviewUrl(url); setDuration(Math.ceil(audio.duration) || 0);
      setFileName(file.name); // GUARDA O NOME ORIGINAL DO FICHEIRO
    };
    audio.onerror = () => { setError('Não foi possível carregar o ficheiro de áudio.'); URL.revokeObjectURL(url); };
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60); const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="ds-glass rounded-md p-3">
      {error && <p role="alert" className="mb-3 font-sans text-[13px] text-cyber-red">{error}</p>}

      {isRecording && !previewUrl && (
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 1, repeat: Infinity }} className="h-3 w-3 rounded-full bg-cyber-red" />
            <span className="font-sans text-[15px] text-cyber-red">A gravar</span>
            <span className="font-mono text-sm text-cyber-text-dim">{formatTime(duration)}</span>
          </div>
          <div className="flex h-12 items-center gap-0.5">
            {waveform.map((h, i) => (<motion.div key={i} className="w-1 rounded-full bg-cyber-green" animate={{ height: `${Math.max(h * 48, 4)}px` }} transition={{ duration: 0.05 }} />))}
          </div>
          <button type="button" onClick={() => stopRecording(false)} className="ds-btn-danger flex min-h-11 items-center gap-2 font-sans text-[15px]">
            <Square size={18} aria-hidden="true" /> Parar
          </button>
        </div>
      )}

      {previewUrl && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 flex-1 items-center gap-0.5 overflow-hidden">
              {Array.from({ length: 40 }).map((_, i) => (<div key={i} className="w-1 shrink-0 rounded-full bg-cyber-green/40" style={{ height: `${Math.sin(i * 0.5) * 15 + 20}px` }} />))}
            </div>
            <span className="shrink-0 font-mono text-xs text-cyber-text-dim">{formatTime(duration)}</span>
          </div>

          {/* NOVO: PREVIEW DE ÁUDIO VISÍVEL */}
          <audio src={previewUrl} controls className="w-full h-10 custom-audio-player" />

          {fileName && <p className="truncate font-sans text-[13px] text-cyber-text-dim">Ficheiro: {fileName}</p>}

          <div className="flex gap-3 mt-2">
            <button type="button" onClick={handleDiscard} className="ds-btn-secondary flex min-h-11 flex-1 items-center justify-center gap-2 font-sans text-[15px]">
              <X size={18} aria-hidden="true" /> Descartar
            </button>
            <button type="button" onClick={handleSend} className="ds-btn-primary flex min-h-11 flex-1 items-center justify-center gap-2 font-sans text-[15px]">
              <Send size={18} aria-hidden="true" /> Enviar
            </button>
          </div>
        </div>
      )}

      {!isRecording && !previewUrl && (
        <div className="flex flex-col items-center gap-3">
          <div className="flex gap-3">
            <button ref={recordButtonRef} type="button" aria-label="Gravar áudio" onClick={startRecording} className="ds-btn-primary flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap px-4 font-sans text-[15px]">
              <Mic size={18} aria-hidden="true" /> Gravar
            </button>
            <button type="button" aria-label="Anexar ficheiro de áudio" onClick={() => fileInputRef.current?.click()} className="ds-btn-secondary flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap px-4 font-sans text-[15px]">
              <Upload size={18} aria-hidden="true" /> Ficheiro
            </button>
            <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileSelect} className="hidden" />
          </div>
          <button type="button" onClick={onCancel} className="ds-btn-ghost w-full">Cancelar</button>
        </div>
      )}
    </div>
  );
}
