import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, InfoNote, Page } from '../components/ui.jsx';
import { API, getToken } from '../lib/api.js';
import { speak } from '../lib/speech.js';
import { useSpeechRecognition } from '../lib/useSpeechRecognition.js';
import { useHandGestures } from '../lib/useHandGestures.js';

const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
if (import.meta.env.VITE_TURN_URL) {
  ICE.push({ urls: import.meta.env.VITE_TURN_URL, username: import.meta.env.VITE_TURN_USER, credential: import.meta.env.VITE_TURN_PASS });
}
const newRoom = () => Math.random().toString(36).slice(2, 8);

export default function VideoCall() {
  const { user, settings } = useApp();
  const { lang } = useLang();
  const [params] = useSearchParams();
  const [roomId, setRoomId] = useState(params.get('room') || newRoom());
  const [name, setName] = useState(user?.name || '');
  const [mode, setMode] = useState(settings.lowBandwidth ? 'low' : 'normal'); // normal | low | text
  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [chat, setChat] = useState([]);
  const [msg, setMsg] = useState('');
  const [remoteCaption, setRemoteCaption] = useState('');
  const [captionsOn, setCaptionsOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [gestureOn, setGestureOn] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const mediaRef = useRef(null);
  const pendingIce = useRef([]);
  const capTimer = useRef(null);
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const chatEnd = useRef(null);

  const stt = useSpeechRecognition(lang, (text) => socketRef.current?.emit('caption', { text }));

  // gesture to speech inside the call: recognized words (one or two hands) are sent as spoken chat messages
  const gest = useHandGestures({
    videoRef: localVideo,
    enabled: joined && gestureOn && mode !== 'text' && camOn,
    onWord: (word) => {
      socketRef.current?.emit('chat', { text: word, speak: true });
      setChat((c) => [...c, { from: 'You ✋', text: word, mine: true }]);
    }
  });

  useEffect(() => { if (localVideo.current) localVideo.current.srcObject = localStream; }, [localStream, joined]);
  useEffect(() => { if (remoteVideo.current) remoteVideo.current.srcObject = remoteStream; }, [remoteStream, joined]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat]);

  // my own live captions are sent to the other person
  useEffect(() => {
    if (joined && captionsOn && stt.supported) stt.start(); else stt.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, captionsOn]);

  const closePC = () => { pcRef.current?.close(); pcRef.current = null; pendingIce.current = []; setRemoteStream(null); };

  const leave = () => {
    stt.stop();
    socketRef.current?.emit('leave-room');
    socketRef.current?.disconnect();
    socketRef.current = null;
    closePC();
    mediaRef.current?.getTracks().forEach((t) => t.stop());
    mediaRef.current = null;
    setGestureOn(false);
    setLocalStream(null); setJoined(false); setChat([]); setStatus(''); setRemoteCaption('');
  };
  useEffect(() => () => { // cleanup when leaving the page
    socketRef.current?.disconnect();
    pcRef.current?.close();
    mediaRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const join = async () => {
    setError(''); setStatus('Starting...');
    try {
      let stream = null;
      if (mode !== 'text') {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'low' ? { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 15 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } }
        });
      }
      mediaRef.current = stream;
      setLocalStream(stream);
      setCaptionsOn(mode !== 'text');

      const socket = io(API || undefined, { auth: { token: getToken() } });
      socketRef.current = socket;

      const createPC = (peerId) => {
        pcRef.current?.close();
        const pc = new RTCPeerConnection({ iceServers: ICE });
        pc.onicecandidate = (e) => e.candidate && socket.emit('signal', { to: peerId, data: { candidate: e.candidate } });
        pc.ontrack = (e) => setRemoteStream(e.streams[0]);
        pc.onconnectionstatechange = () => {
          const s = pc.connectionState;
          if (s === 'connected') {
            setStatus('Connected');
            if (mode === 'low') { // limit video bitrate for weak networks
              pc.getSenders().forEach((snd) => {
                if (snd.track?.kind !== 'video') return;
                const p = snd.getParameters();
                if (!p.encodings?.length) p.encodings = [{}];
                p.encodings[0].maxBitrate = 150000;
                snd.setParameters(p).catch(() => {});
              });
            }
          } else if (s === 'failed') setStatus('Connection failed. A TURN server may be needed on this network.');
          else if (s === 'disconnected') setStatus('Connection lost...');
        };
        stream?.getTracks().forEach((t) => pc.addTrack(t, stream));
        pcRef.current = pc;
        return pc;
      };

      socket.on('peer-joined', async ({ id, name: peerName }) => {
        setStatus(`${peerName} joined. Connecting...`);
        if (!stream) return; // text-only mode has no media connection
        const pc = createPC(id);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('signal', { to: id, data: { sdp: pc.localDescription } });
      });

      socket.on('signal', async ({ from, data }) => {
        if (!stream) return;
        const pc = pcRef.current || createPC(from);
        try {
          if (data.sdp) {
            await pc.setRemoteDescription(data.sdp);
            for (const c of pendingIce.current) await pc.addIceCandidate(c).catch(() => {});
            pendingIce.current = [];
            if (data.sdp.type === 'offer') {
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              socket.emit('signal', { to: from, data: { sdp: pc.localDescription } });
            }
          } else if (data.candidate) {
            if (pc.remoteDescription) await pc.addIceCandidate(data.candidate); else pendingIce.current.push(data.candidate);
          }
        } catch (e) { console.warn('signal error', e); }
      });

      socket.on('chat', ({ from, text, speak: say }) => {
        setChat((c) => [...c, { from, text, mine: false }]);
        if (say) speak(text, lang);
      });
      socket.on('caption', ({ text }) => {
        setRemoteCaption(text);
        clearTimeout(capTimer.current);
        capTimer.current = setTimeout(() => setRemoteCaption(''), 8000);
      });
      socket.on('peer-left', () => { closePC(); setStatus('The other person left. Waiting...'); setRemoteCaption(''); });
      socket.on('connect_error', () => setError('Cannot reach the server. Is the backend running?'));

      socket.emit('join-room', { roomId: roomId.trim(), name: name.trim() || 'Guest' }, (res) => {
        if (!res?.ok) { setError(res?.error || 'Could not join the room'); leave(); return; }
        setJoined(true);
        setStatus(res.peers.length ? 'Connecting...' : 'Waiting for the other person to join...');
      });
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Camera / microphone permission was denied. Try “Text only” mode.' : `Could not start: ${e.message}`);
      setStatus('');
    }
  };

  const sendChat = (spoken) => {
    const t = msg.trim();
    if (!t) return;
    socketRef.current?.emit('chat', { text: t, speak: spoken });
    setChat((c) => [...c, { from: 'You', text: t, mine: true }]);
    setMsg('');
  };

  const toggle = (kind) => {
    const tracks = kind === 'mic' ? mediaRef.current?.getAudioTracks() : mediaRef.current?.getVideoTracks();
    tracks?.forEach((t) => { t.enabled = !t.enabled; });
    if (kind === 'mic') setMicOn((v) => !v); else setCamOn((v) => !v);
  };

  const link = `${window.location.origin}/call?room=${roomId}`;

  if (!joined) {
    return (
      <Page title="Accessible video call" subtitle="Two-person video call with chat, live captions and spoken messages.">
        <ErrorNote msg={error} />
        <Card className="space-y-4 max-w-xl">
          <div><label htmlFor="n" className="font-semibold">Your name</label><input id="n" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div>
            <label htmlFor="r" className="font-semibold">Room code</label>
            <div className="flex gap-2"><input id="r" value={roomId} onChange={(e) => setRoomId(e.target.value)} /><Btn variant="ghost" onClick={() => setRoomId(newRoom())}>New</Btn></div>
            <p className="text-sm text-muted mt-1">Share this code (or the link after joining) with the other person.</p>
          </div>
          <div>
            <label htmlFor="m" className="font-semibold">Call mode</label>
            <select id="m" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="normal">Normal (video + audio)</option>
              <option value="low">Low bandwidth (small video, 15 fps)</option>
              <option value="text">Text only (chat + captions, no video)</option>
            </select>
          </div>
          <Btn onClick={join} disabled={!roomId.trim() || !!status} className="w-full">{status || '📞 Join call'}</Btn>
        </Card>
        <InfoNote>Open this page in two browser windows (or two devices on the same network) and use the same room code to test.</InfoNote>
      </Page>
    );
  }

  return (
    <Page title={`Room ${roomId}`} subtitle={status}>
      <ErrorNote msg={error} />
      <div className="flex flex-wrap gap-2 items-center no-print">
        <Btn variant="ghost" onClick={() => navigator.clipboard?.writeText(link)}>📋 Copy invite link</Btn>
        {mode !== 'text' && <Btn variant={micOn ? 'ghost' : 'danger'} onClick={() => toggle('mic')}>{micOn ? '🎤 Mic on' : '🔇 Mic off'}</Btn>}
        {mode !== 'text' && <Btn variant={camOn ? 'ghost' : 'danger'} onClick={() => toggle('cam')}>{camOn ? '📷 Camera on' : '🚫 Camera off'}</Btn>}
        {mode !== 'text' && <Btn variant={gestureOn ? 'primary' : 'ghost'} onClick={() => setGestureOn((v) => !v)}>✋ Gesture to speech {gestureOn ? 'on' : 'off'}</Btn>}
        <Btn variant={captionsOn ? 'primary' : 'ghost'} onClick={() => setCaptionsOn((v) => !v)} disabled={!stt.supported}>💬 My captions {captionsOn ? 'on' : 'off'}</Btn>
        <Btn variant="danger" onClick={leave}>Leave</Btn>
      </div>

      {mode !== 'text' && (
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-[60vh] mx-auto">
          <video ref={remoteVideo} autoPlay playsInline className="w-full h-full object-contain" />
          <video ref={localVideo} autoPlay playsInline muted className="mirror absolute bottom-3 right-3 w-1/4 min-w-[110px] rounded-xl border-2 border-white bg-black" />
          {gestureOn && gest.live?.label && (
            <p className="absolute top-3 left-3 bg-black/70 text-white px-3 py-1 rounded-lg text-xl">✋ {gest.live.label}{gest.live.accepted ? '' : ' ?'}</p>
          )}
          {remoteCaption && (
            <p aria-live="polite" className="absolute bottom-0 inset-x-0 bg-black/75 text-white text-2xl text-center p-3">{remoteCaption}</p>
          )}
        </div>
      )}
      {mode === 'text' && remoteCaption && <Card><p className="text-3xl" aria-live="polite">{remoteCaption}</p></Card>}
      {stt.error && <ErrorNote msg={stt.error} />}
      {gestureOn && <ErrorNote msg={gest.error} />}

      <Card className="space-y-3">
        <div className="h-48 overflow-y-auto space-y-2" aria-live="polite">
          {chat.length === 0 && <p className="text-muted">Messages appear here.</p>}
          {chat.map((c, i) => (
            <p key={i} className={`text-xl ${c.mine ? 'text-right' : ''}`}><b>{c.from}:</b> {c.text}</p>
          ))}
          <div ref={chatEnd} />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={msg} onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendChat(false)} placeholder="Type a message..." aria-label="Message" />
          <Btn onClick={() => sendChat(false)}>Send</Btn>
          <Btn variant="ghost" onClick={() => sendChat(true)}>🔊 Send &amp; speak</Btn>
        </div>
      </Card>
    </Page>
  );
}
