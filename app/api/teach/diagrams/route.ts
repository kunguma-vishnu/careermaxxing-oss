import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runDiagrams, modelFor, type Provider, type TeachProject, type UsageInfo } from '@/lib/ai';
import { isAIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';

export const runtime = 'nodejs';
export const maxDuration = 120;

/**
 * Generate Mermaid diagrams for one project of a completed teach run.
 * Free (the teach credit already covered the project); one small model call
 * per project keeps requests within free-tier token budgets. Results are
 * cached back onto the teach_runs row.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  bindAITelemetryUser(user.id);

  const body = await req.json().catch(() => null);
  const teachRunId = body?.teach_run_id;
  const index = Number(body?.project_index);
  if (!teachRunId || Number.isNaN(index)) {
    return NextResponse.json({ error: 'Missing teach run or project.' }, { status: 400 });
  }

  const { data: run } = await supabase
    .from('teach_runs')
    .select('id, content')
    .eq('id', teachRunId)
    .single();
  if (!run) return NextResponse.json({ error: 'Teach run not found.' }, { status: 404 });

  const projects = run.content as TeachProject[];
  const project = projects?.[index];
  if (!project) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });

  if (project.diagrams) {
    return NextResponse.json({ diagrams: project.diagrams, cached: true });
  }

  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;

  try {
    const diagrams = await runDiagrams(project, (u, p, a) => {
      usage = u;
      servedByProvider = p;
      attemptCount = a;
    });
    projects[index] = { ...project, diagrams };
    await supabase.from('teach_runs').update({ content: projects }).eq('id', run.id);
    {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'diagrams',
        runId: run.id,
        primaryProvider: servedByProvider ?? 'unknown',
        primaryModel: model,
        provider: servedByProvider ?? 'unknown',
        model,
        attempt: attemptCount,
        fallbackUsed: false,
        usage,
        success: true,
        durationMs: Date.now() - startedAt,
      });
    }
    return NextResponse.json({ diagrams });
  } catch (err) {
    console.error('diagrams failed:', err);
    {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'diagrams',
        runId: run.id,
        primaryProvider: servedByProvider ?? 'unknown',
        primaryModel: model,
        provider: servedByProvider ?? 'unknown',
        model,
        attempt: attemptCount,
        fallbackUsed: false,
        usage,
        success: false,
        errorCategory: isAIError(err) ? err.category : 'unknown',
        durationMs: Date.now() - startedAt,
      });
    }
    return NextResponse.json({ error: 'Diagram generation failed. Try again.' }, { status: 502 });
  }
}
