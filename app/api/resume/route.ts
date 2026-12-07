import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withTimeout, TimeoutError } from '@/lib/withTimeout';
import { trackServerEvent } from '@/lib/analytics/server';

export const runtime = 'nodejs';
// Previously unset, which left this route on the platform default and meant
// a slow/pathological PDF (see cleanExtractedText below) could run until
// Vercel force-killed the function — returning a non-JSON gateway error that
// the client's `await res.json()` can't parse, leaving the upload spinner
// stuck forever. 60s is generous headroom over the internal EXTRACT_TIMEOUT_MS
// race below, which returns a friendly JSON error well before that.
export const maxDuration = 60;
const EXTRACT_TIMEOUT_MS = 45_000;

const MAX_FILE_BYTES = 8 * 1024 * 1024;

/**
 * Icon-font glyphs (Font Awesome/Material Icon subsets embedded in
 * visual-heavy templates like NovoResume) extract as private-use-area or
 * control characters — not whitespace, not letters. Left in, they inflate
 * the character count enough to pass the length check while contributing no
 * real signal, and can visually/structurally confuse the downstream model
 * prompt. Strip them before we ever look at length or send text to the model.
 */
function cleanExtractedText(raw: string): string {
  return raw
    // control chars other than \n and \t
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // private-use-area codepoints (common icon-font range)
    .replace(/[\uE000-\uF8FF]/g, '')
    // the Unicode replacement character, left behind by bad decodes
    .replace(/\uFFFD/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Two-column / icon-heavy layouts often extract with reading order scrambled
 * and short header/icon labels repeated once per column row. A rough signal
 * for "this extraction is unreliable, not just short": the proportion of the
 * text that is actual letters/digits vs. everything else (odd punctuation,
 * stray symbols left over from icon glyphs, whitespace runs).
 */
function alphanumericRatio(text: string): number {
  if (text.length === 0) return 0;
  const alnum = text.replace(/[^a-zA-Z0-9]/g, '').length;
  return alnum / text.length;
}

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'no_file' });
    return NextResponse.json({ error: 'No file received.' }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'too_large' });
    return NextResponse.json({ error: 'File is over 8 MB. Export a smaller copy.' }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  let text = '';

  async function extract(): Promise<string> {
    if (name.endsWith('.pdf')) {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      return result.text;
    }
    if (name.endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }
    if (name.endsWith('.txt')) {
      return buffer.toString('utf-8');
    }
    throw new Error('unsupported_format');
  }

  if (!name.endsWith('.pdf') && !name.endsWith('.docx') && !name.endsWith('.txt')) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'unsupported_format' });
    return NextResponse.json(
      { error: 'Unsupported format. Upload a PDF, DOCX, or .txt file.' },
      { status: 400 }
    );
  }

  const format = name.endsWith('.pdf') ? 'pdf' : name.endsWith('.docx') ? 'docx' : 'txt';

  try {
    // Visual/icon-heavy, multi-column templates can make PDF text extraction
    // pathologically slow (unpdf walking a huge number of embedded vector
    // paths). Race it against our own deadline so we always return JSON
    // instead of running until Vercel force-kills the function.
    text = await withTimeout(extract(), EXTRACT_TIMEOUT_MS, 'extraction_timeout');
  } catch (err) {
    if (err instanceof TimeoutError) {
      await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'extraction_timeout', metadata: { format } });
      return NextResponse.json(
        {
          error:
            'This file is taking too long to read. It may use a complex visual layout. Try exporting a simpler, text-based copy (or DOCX) and re-upload.',
        },
        { status: 422 }
      );
    }
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'extraction_failed', metadata: { format } });
    return NextResponse.json(
      { error: 'Could not read that file. Export it again and retry.' },
      { status: 422 }
    );
  }

  text = cleanExtractedText(text);
  if (text.length < 100) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'too_short', metadata: { format } });
    return NextResponse.json(
      { error: 'That file contains almost no text. If it is a scanned PDF, export a text-based copy.' },
      { status: 422 }
    );
  }
  // Icon-heavy / scrambled-column layouts can pass the length check while
  // being mostly unusable noise (stray symbols, orphaned icon-font glyphs,
  // merged-column fragments). Below this ratio, treat it the same as a
  // too-short extraction rather than passing garbage on to the AI call,
  // where it would either produce a low-quality analysis or, in the worst
  // case, confuse the model into a malformed/never-terminating response.
  if (alphanumericRatio(text) < 0.4) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'low_alnum_ratio', metadata: { format } });
    return NextResponse.json(
      {
        error:
          "We couldn't reliably read this resume's text. It looks like a heavily visual or icon-based template. Try exporting a simpler, single-column PDF or a DOCX copy.",
      },
      { status: 422 }
    );
  }

  const { data, error } = await supabase
    .from('resumes')
    .insert({ user_id: user.id, filename: file.name, raw_text: text })
    .select('id, filename')
    .single();

  if (error) {
    await trackServerEvent({ eventName: 'resume_upload_failed', userId: user.id, status: 'db_insert_failed', metadata: { format } });
    return NextResponse.json({ error: 'Could not save the resume.' }, { status: 500 });
  }

  await trackServerEvent({
    eventName: 'resume_upload_succeeded',
    userId: user.id,
    metadata: { format, chars: text.length },
  });

  return NextResponse.json({ id: data.id, filename: data.filename, chars: text.length });
}
