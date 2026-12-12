"use client";

import { Input } from "@/components/auth/input";
import { PasswordInput } from "@/components/auth/password-input";
import { useT } from "@/lib/i18n/client";

export function SignupFields() {
  const t = useT();
  return (
    <div className="flex w-full flex-col gap-4">
      <Input
        id="username"
        label={t("signup.username")}
        placeholder="user_example"
        autoComplete="username"
      />
      <Input
        id="email"
        label={t("auth.email")}
        type="email"
        placeholder="email@example.com"
        autoComplete="email"
      />
      <PasswordInput
        id="password"
        placeholder={t("signup.passwordPlaceholder")}
        minLength={8}
        maxLength={72}
      />
    </div>
  );
}
