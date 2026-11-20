import { Input } from "@/components/auth/input";
import { PasswordInput } from "@/components/auth/password-input";

export function SignupFields() {
  return (
    <div className="flex w-full flex-col gap-4">
      <Input
        id="username"
        label="Username"
        placeholder="user_example"
        autoComplete="username"
      />
      <Input
        id="email"
        label="Email"
        type="email"
        placeholder="email@example.com"
        autoComplete="email"
      />
      {/* Same rules as the backend (CreateAuthDto): 8 to 72 characters */}
      <PasswordInput
        id="password"
        placeholder="Minimum 8 characters"
        minLength={8}
        maxLength={72}
      />
    </div>
  );
}
