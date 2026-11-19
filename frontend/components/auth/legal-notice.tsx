type LegalNoticeProps = {
  action: 'signing in' | 'signing up';
};

export function LegalNotice({ action }: LegalNoticeProps) {
  return (
    <p className="text-center text-xs text-black/55">
      By {action}, you agree to our{' '}
      <a href="/terms" className="text-[var(--color-role-amber)] underline hover:text-black">
        Terms of Service
      </a>{' '}
      and{' '}
      <a href="/privacy" className="text-[var(--color-role-amber)] underline hover:text-black">
        Privacy Policy
      </a>
      .
    </p>
  );
}
