import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Careermaxxing: profile analysis and job matching';

// Generated, not a static asset, so the share image never drifts from the
// brand tokens in app/globals.css (indigo #4F46E5 on ink #0F172A).
export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: '80px',
          backgroundColor: '#0F172A',
          backgroundImage: 'radial-gradient(circle at 78% 22%, rgba(79,70,229,0.35), transparent 55%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 64,
            height: 64,
            borderRadius: 16,
            backgroundColor: '#4F46E5',
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 700,
          }}
        >
          C
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 40,
            fontSize: 64,
            fontWeight: 700,
            color: '#F7F7F9',
            letterSpacing: '-0.02em',
          }}
        >
          Careermaxxing
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 20,
            fontSize: 30,
            color: '#94A3B8',
            maxWidth: 880,
          }}
        >
          Upload your resume. Get your ATS score, every red flag ranked, and a tailored resume
          for the job you want.
        </div>
      </div>
    ),
    { ...size }
  );
}
