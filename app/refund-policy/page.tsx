import type { Metadata } from 'next';
import { SUPPORT_EMAIL } from '@/lib/site';

// Statically prerendered: same content for everyone, always the public
// header — no server-side session read (see app/help/page.tsx).
export const metadata: Metadata = {
  title: 'Refund Policy | Careermaxxing',
  description: 'How refunds are handled for Careermaxxing plans, passes, and top-ups.',
  alternates: { canonical: '/refund-policy' },
};

const LAST_UPDATED = '2026-07-10';

function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm leading-relaxed text-slate">{children}</p>;
}
function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-semibold text-navy">{children}</h2>;
}
function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-warning-soft px-1.5 py-0.5 font-medium text-warning">
      [{children}: to be finalized before public launch]
    </span>
  );
}

export default function RefundPolicyPage() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">Refund Policy</h1>
      <p className="mt-2 text-xs text-mist">Last updated: {LAST_UPDATED}</p>

      <P>
        This policy covers monthly plans, 30-day passes, and credit top-ups purchased through
        Razorpay. Refunds are currently <strong className="text-ink">handled manually by support</strong>,
        case by case. There is no automatic self-service refund button in the product today.
      </P>

      <H2>Unused vs. consumed credits</H2>
      <P>
        Credits are consumed at the moment an action completes successfully (e.g. a Job Scan, a
        resume creation, a Prep Guide). If an action fails partway through, its credit is
        automatically refunded to your balance. That happens instantly and doesn't require
        contacting support. A refund request for a completed purchase is evaluated based on how
        much of the granted credit allowance remains unused; a plan/pass that has already been
        substantially used is less likely to be eligible for a full refund than one that hasn't
        been used at all.
      </P>

      <H2>Duplicate or incorrect charges</H2>
      <P>
        If you believe you were charged twice for the same purchase, or charged an incorrect
        amount, contact support with your payment reference (order id or payment id from Razorpay,
        shown in your payment confirmation) and we will investigate and correct it.
      </P>

      <H2>Failed payments</H2>
      <P>
        If a payment fails or is declined by your bank/payment method, no plan, pass, or credits are
        granted. Entitlement is only ever granted after Razorpay confirms a successful, verified
        payment. A failed payment should not result in a charge; if you see a charge for a payment
        that the app shows as failed or incomplete, contact support with your payment reference.
      </P>

      <H2>Payment succeeded but access wasn't activated</H2>
      <P>
        Plan/pass/credit activation depends on our system receiving and verifying a payment
        confirmation from Razorpay, which can take a short time after checkout. If a payment
        completed on Razorpay's side but your account doesn't reflect the new plan, pass, or
        credits after a reasonable wait, do not pay again. Contact support with your payment
        reference so we can confirm the payment and activate your entitlement manually.
      </P>

      <H2>How to request a refund</H2>
      <P>
        Email support (below) with: the email address on your account, the plan/pass/top-up you
        purchased, the approximate date, and your Razorpay payment/order reference if you have it.
        {' '}
        Once your refund request is approved, we aim to initiate the refund within 2-3 business
        days. After initiation, Razorpay&apos;s standard refund processing typically takes 5-7
        business days for the amount to reflect in your original payment method, depending on your
        bank.
      </P>

      <H2>Contact</H2>
      <P>
        {SUPPORT_EMAIL ? (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
        ) : (
          <Placeholder>support contact not yet configured</Placeholder>
        )}
      </P>
      </main>
    </>
  );
}
