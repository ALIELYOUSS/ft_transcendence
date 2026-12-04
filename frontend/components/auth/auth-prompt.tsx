type AuthPromptProps = {
  question: string;
  linkText: string;
  href: string;
};

// "Don't have an account? Sign up" / "Already have an account? Sign in"
export function AuthPrompt({ question, linkText, href }: AuthPromptProps) {
  return (
    <p className="text-center text-xs text-black/55">
      {question}{' '}
      <a
        href={href}
        className="font-medium text-[var(--color-role-amber)] underline underline-offset-2 hover:text-black focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)]"
      >
        {linkText}
      </a>
    </p>
  );
}
