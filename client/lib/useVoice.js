'use client';
import { useEffect, useRef, useState } from 'react';

export function useVoice(sendFile, setToast) {
  const [recording, setRecording] = useState(false);
  const recorder = useRef(null);
  const discard = useRef(false);

  function cancel() {
    discard.current = true;
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }
  useEffect(() => cancel, []);

  async function toggle() {
    if (recording) return recorder.current.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = (recorder.current = new MediaRecorder(stream));
      const chunks = [];
      discard.current = false;
      const limit = setTimeout(() => media.state === 'recording' && media.stop(), 120000);
      media.ondataavailable = (e) => chunks.push(e.data);
      media.onstop = () => {
        clearTimeout(limit);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const extension = media.mimeType.includes('mp4') ? 'm4a' : media.mimeType.includes('ogg') ? 'ogg' : 'webm';
        if (!discard.current) sendFile(new File(chunks, `voice-${Date.now()}.${extension}`));
      };
      media.start();
      setRecording(true);
    } catch {
      setToast('Microphone not available. Allow access (localhost or HTTPS only).');
    }
  }

  return { recording, toggle, cancel };
}
