// Champs de la carte de connexion A-01 : numéro, adresse e-mail, code.

const FIELD =
  "mb-4 flex h-[46px] items-center gap-2.5 rounded-xl bg-neutral-100 px-3.5 text-[15px]";
const LABEL = "mb-1.5 block text-[13px] font-semibold";

interface FieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function PhoneField({ value, onChange }: FieldProps) {
  return (
    <>
      <label className={LABEL} htmlFor="phone">
        Numéro de téléphone
      </label>
      <div className={FIELD}>
        <span className="border-r border-neutral-300 pr-2.5 font-semibold">🇬🇦 +241</span>
        <input
          id="phone"
          data-testid="login-phone"
          className="w-full bg-transparent outline-none"
          inputMode="tel"
          autoComplete="tel-national"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </>
  );
}

export function EmailField({ value, onChange }: FieldProps) {
  return (
    <>
      <label className={LABEL} htmlFor="email">
        Adresse e-mail
      </label>
      <div className={FIELD}>
        <input
          id="email"
          data-testid="login-email"
          className="w-full bg-transparent outline-none"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </>
  );
}

export function CodeField({ value, onChange, sentTo }: FieldProps & { sentTo: string }) {
  return (
    <>
      <label className={LABEL} htmlFor="otp">
        Code reçu au {sentTo}
      </label>
      <input
        id="otp"
        data-testid="login-otp"
        className="mb-4 h-[46px] w-full rounded-xl bg-neutral-100 px-3.5 text-center font-mono text-lg tracking-[0.4em] outline-none"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </>
  );
}
