import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { REFUND_POLICY_UPDATED_LABEL } from "@/lib/legal";

export default function RefundPolicyPage() {
  return (
    <LegalPage title="Refund Policy" updated={REFUND_POLICY_UPDATED_LABEL}>
      <LegalSection title="Subscriptions">
        <p>
          Outrun is billed in advance on a recurring basis (monthly or
          annually, depending on what you chose at checkout). Your
          subscription renews automatically until you cancel it.
        </p>
      </LegalSection>

      <LegalSection title="Cancelling">
        <p>
          You can cancel anytime from your Billing page — no phone call, no
          retention flow. Cancelling stops future renewals; you keep access
          to your plan&apos;s features until the end of the billing period
          you&apos;ve already paid for.
        </p>
      </LegalSection>

      <LegalSection title="Refunds">
        <p>
          Fees already paid are generally non-refundable, except where
          required by law. If something went wrong on our end — a billing
          error, a duplicate charge, or a feature you paid for that genuinely
          didn&apos;t work — contact us and we&apos;ll make it right.
        </p>
        <p>
          To request a refund, use the refund request option on your Billing
          page, or email us at the address below with your account email and
          the reason for the request. We review every request individually
          and respond within a few business days.
        </p>
        <p>
          We don&apos;t refund fees for an account we suspended or terminated
          for violating our Terms of Service or Acceptable Use rules.
        </p>
      </LegalSection>

      <LegalSection title="Free plan">
        <p>
          Outrun&apos;s Free plan has no charge, so there&apos;s nothing to
          refund — you can use it for as long as you like or upgrade
          whenever you&apos;re ready.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>Refund questions: outrunv1privacy@outlook.com.</p>
      </LegalSection>
    </LegalPage>
  );
}
