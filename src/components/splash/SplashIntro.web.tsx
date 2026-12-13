import React, { useEffect, useRef, useState } from 'react';

interface SplashIntroProps {
  /** Fired when the opening animation has played out. */
  onDone: () => void;
}

/**
 * Web opening animation — the EXACT document from public/splash.html
 * (user-provided "Welcome to Civic AI" intro), rendered in a fixed
 * same-origin iframe:
 *  - the document is byte-for-byte the provided code (style + markup + script);
 *  - the iframe scopes its styles/scripts (dark bg, overflow hidden, rAF
 *    loop) so nothing leaks into the app, and unmounting destroys it all;
 *  - exits after the loading bar completes (100% at ~4.05s) + a beat;
 *    a click restarts the animation (the document's own behavior), so the
 *    exit is rescheduled to let the restarted run finish;
 *  - if the file can't be fetched, the app opens immediately (fail-open).
 */
export default function SplashIntro({ onDone }: SplashIntroProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [doc, setDoc] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Fetch the exact splash document (served from public/).
  useEffect(() => {
    let alive = true;
    fetch('splash.html')
      .then((r) => r.text())
      .then((t) => {
        if (alive) setDoc(t);
      })
      .catch(() => {
        if (alive) setDoc(''); // fetch failed — fail-open below
      });
    return () => {
      alive = false;
    };
  }, []);

  // Exit timer — starts once the document has loaded inside the iframe.
  useEffect(() => {
    if (doc === null) return;
    if (doc === '') {
      doneRef.current(); // fail-open: open the app right away
      return;
    }
    if (!loaded) return;

    let timer = setTimeout(() => doneRef.current(), 4300);
    const reschedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => doneRef.current(), 4300);
    };

    // Same-origin iframe: hear the document's own click-to-restart.
    const win = iframeRef.current?.contentWindow;
    win?.addEventListener('click', reschedule);

    return () => {
      clearTimeout(timer);
      win?.removeEventListener('click', reschedule);
    };
  }, [doc, loaded]);

  return (
    <div style={styles.host}>
      {doc ? (
        <iframe
          ref={iframeRef}
          srcDoc={doc}
          title="Welcome to Civic AI"
          onLoad={() => setLoaded(true)}
          style={styles.iframe}
        />
      ) : null}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  host: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    // Matches the document's --bg so there is no white flash pre-load.
    background: '#070b14',
    overflow: 'hidden',
  },
  iframe: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    border: 'none',
  },
};
