'use client';

import { useEffect, useRef, useState } from 'react';

let mermaidLoading: Promise<unknown> | null = null;

function loadMermaid(): Promise<unknown> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const w = window as unknown as { mermaid?: { initialize: (c: object) => void } };
  if (w.mermaid) return Promise.resolve(w.mermaid);
  if (!mermaidLoading) {
    mermaidLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.1/mermaid.min.js';
      script.onload = () => {
        w.mermaid!.initialize({
          startOnLoad: false,
          theme: 'base',
          themeVariables: {
            background: '#ffffff',
            primaryColor: '#F7F7F9',
            primaryTextColor: '#0F172A',
            primaryBorderColor: '#4F46E5',
            lineColor: '#5b6577',
            secondaryColor: '#E2E2E8',
            tertiaryColor: '#EEEEF2',
          },
        });
        resolve(w.mermaid);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return mermaidLoading;
}

let renderCount = 0;

export default function Mermaid({ code, title }: { code: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await loadMermaid()) as {
          render: (id: string, code: string) => Promise<{ svg: string }>;
        };
        const { svg } = await mermaid.render(`mmd-${++renderCount}`, code.trim());
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <div className="rounded-lg border border-hairline bg-white p-4 shadow-sm">
      <p className="readout mb-2 text-slate">{title}</p>
      {failed ? (
        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-sage">{code}</pre>
      ) : (
        <div ref={ref} className="overflow-x-auto [&_svg]:mx-auto [&_svg]:max-w-full" />
      )}
    </div>
  );
}
