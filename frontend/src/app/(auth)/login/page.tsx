"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  IdCard,
  LifeBuoy,
  Lock,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { Alert, Button, Card, FormField, Input, Spinner } from "@/components/ui";
import { BrandCrest } from "@/components/portal/brand-crest";
import { SluMark } from "@/components/portal/slu-mark";
import { ThemeToggle } from "@/components/portal/theme-toggle";
import { clientApi } from "@/lib/api";
import type { LoginRequest } from "@/types/api";

/**
 * Login page - Client Component for form handling.
 *
 * `useSearchParams()` requires a Suspense boundary during prerendering,
 * so the form lives in `LoginForm` and the page wraps it.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-surface">
          <Spinner size="lg" label="Loading sign-in form" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

/**
 * Ancillary signposting rendered beneath the sign-in form.
 *
 * Rendered as plain information rather than `href="#"` links: the portal ships no activation or
 * help-desk routes, and a dead link is worse than a clearly labelled panel.
 */
const SUPPORT_ITEMS = [
  {
    icon: UserRoundCheck,
    title: "First-time activation",
    description: "Initial portal setup for new students",
  },
  {
    icon: LifeBuoy,
    title: "Registrar help desk",
    description: "Account and enrolment inquiries",
  },
] as const;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only same-origin, path-absolute targets are honoured. Without this, /login?redirect=https://evil
  // hands a student who has just typed real university credentials straight to an attacker's page.
  const requested = searchParams.get("redirect");
  const redirect =
    requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/dashboard";

  const [idNumber, setIdNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  /** One-click login as the seeded demo account (no legacy portal, no password). */
  const DEV_ID_NUMBER = "0000-0001";
  const showDevLogin = process.env.NEXT_PUBLIC_DEV_LOGIN === "true";

  const handleDevLogin = async () => {
    if (!showDevLogin) return;
    setError(null);
    setLoading(true);
    try {
      setIdNumber(DEV_ID_NUMBER);
      setPassword("dev-bypass");
      await clientApi.post("/auth/dev-login", { idNumber: DEV_ID_NUMBER });
      router.push(redirect);
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        setError(apiErr.message || "Dev login failed.");
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const body: LoginRequest = { idNumber, password };
      await clientApi.post("/auth/login", body);
      router.push(redirect);
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        if (apiErr.status === 401) {
          setError("Invalid ID number or password");
        } else if (apiErr.status === 502) {
          setError("Unable to connect to the legacy portal. Please try again later.");
        } else {
          setError(apiErr.message || "Login failed. Please try again.");
        }
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <div className="flex justify-end px-gutter-mobile pt-space-sm sm:px-gutter">
        <ThemeToggle />
      </div>

      <main className="flex flex-1 justify-center px-gutter-mobile py-space-md sm:px-gutter lg:items-center lg:py-space-xl">
        <div className="flex w-full max-w-md flex-col gap-space-md lg:max-w-[30rem]">
          <Card
            variant="elevated"
            padding="none"
            className="flex flex-col gap-space-md p-space-md lg:p-space-lg"
          >
            {/* Institutional identity header */}
            <header className="flex flex-col gap-space-sm">
              <div className="flex items-center gap-space-sm lg:flex-col lg:items-center lg:gap-space-xs lg:text-center">
                <BrandCrest
                  title="Saint Louis University seal"
                  className="size-11 shrink-0 lg:size-16"
                />
                <div className="flex min-w-0 flex-col lg:items-center">
                  <span className="text-label-sm uppercase tracking-widest text-secondary">
                    Saint Louis University
                  </span>
                  <span className="font-mono text-data-code text-on-surface-variant">
                    iSLU Student Information System
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-space-xs lg:items-center lg:text-center">
                <h1 className="font-display text-headline-lg-mobile tracking-tight text-primary lg:text-headline-lg">
                  SLU Student Portal
                </h1>
                <p className="text-body-sm text-on-surface-variant lg:hidden">
                  Enter your institutional credentials to reach your dashboard, grades and class
                  schedule.
                </p>
              </div>

              {/*
                Mobile-only brand panel. The prototype uses a generated campus photograph; this app
                ships no remote imagery, so the same visual weight comes from a token-styled primary
                panel with the inline shield mark as a watermark.
              */}
              <div className="relative h-24 overflow-hidden rounded-lg bg-linear-to-br from-primary to-primary-container lg:hidden">
                <SluMark className="pointer-events-none absolute -right-1 -bottom-4 size-24 text-primary-fixed-dim/20" />
                <div className="absolute inset-0 flex items-end bg-linear-to-t from-primary/80 via-primary/20 to-transparent p-space-sm">
                  <span className="flex items-center gap-space-xs text-label-sm text-on-primary">
                    <ShieldCheck aria-hidden="true" className="size-4" />
                    Official Institutional Gateway
                  </span>
                </div>
              </div>
            </header>

            {/*
              Security advisory. Responsive `order` puts it above the form at >=1024px (desktop
              prototype) and below the form on smaller screens (mobile prototype) from one node.
            */}
            <div className="order-4 flex items-start gap-space-sm rounded-lg bg-surface-container p-space-md lg:order-2 lg:bg-surface-container-low lg:p-space-sm">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-tertiary-container"
              />
              <p className="text-body-sm text-on-surface-variant">
                <span className="font-semibold text-primary">Official student access only.</span>{" "}
                Sign-in attempts are logged and reviewed by SLU IT Security. Never share your
                institutional credentials.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="order-3 flex flex-col gap-space-md">
              {error && <Alert variant="danger">{error}</Alert>}

              <FormField
                id="idNumber"
                label="Student ID Number"
                required
                helper="As printed on your SLU SmartCard or registration voucher."
                labelAction={
                  <span className="font-mono text-data-code text-secondary">YYYY-XXXXX</span>
                }
              >
                <Input
                  id="idNumber"
                  name="idNumber"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  disabled={loading}
                  placeholder="YYYY-XXXXX"
                  leftIcon={<IdCard className="size-5" />}
                  className="h-12 rounded-lg bg-surface-container-low font-mono text-data-tabular"
                />
              </FormField>

              <FormField id="password" label="Password" required>
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  placeholder="Enter your institutional password"
                  leftIcon={<Lock className="size-5" />}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="inline-flex size-8 items-center justify-center rounded-sm text-secondary transition-colors hover:bg-surface-container hover:text-primary focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  }
                  className="h-12 rounded-lg bg-surface-container-low"
                />
              </FormField>

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={loading}
                rightIcon={<ArrowRight aria-hidden="true" className="size-4" />}
                className="mt-space-xs rounded-lg font-semibold tracking-wide"
              >
                Sign in
              </Button>

              {/* Demo bypass: one-click login as the seeded demo account.
                   Shown only when NEXT_PUBLIC_DEV_LOGIN=true, so it can be enabled in prod too. */}
              {showDevLogin && (
                <Button
                  type="button"
                  size="lg"
                  fullWidth
                  loading={loading}
                  onClick={handleDevLogin}
                  variant="secondary"
                  className="mt-space-xs rounded-lg font-semibold tracking-wide"
                >
                  Dev login as Demo Student (0000-0001)
                </Button>
              )}

              {loading && (
                <p role="status" className="text-center text-body-sm text-on-surface-variant">
                  Signing in…
                </p>
              )}
            </form>

            {/* Session guidance + transport indicator */}
            <div className="order-5 flex flex-col gap-space-sm">
              <p className="text-center text-body-sm text-on-surface-variant">
                Forgot your password? Contact the Registrar office to request a reset.
              </p>
              <div className="flex items-center justify-center gap-space-xs rounded-lg bg-surface-container-low px-space-sm py-space-xs text-secondary">
                <Lock aria-hidden="true" className="size-3.5" />
                <span className="font-mono text-data-code">
                  Encrypted session · sign out when finished
                </span>
              </div>
            </div>
          </Card>

          <section
            aria-label="Student support"
            className="grid grid-cols-1 gap-space-sm sm:grid-cols-2 lg:flex lg:items-center lg:justify-center lg:gap-space-lg lg:rounded-lg lg:border lg:border-outline-variant lg:bg-surface-container-lowest lg:p-space-sm lg:shadow-card"
          >
            {SUPPORT_ITEMS.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-space-sm rounded-lg bg-surface-container-low p-space-sm lg:items-center lg:rounded-none lg:bg-transparent lg:p-0"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-container-high text-primary lg:size-auto lg:bg-transparent"
                >
                  <item.icon className="size-4" />
                </span>
                <div className="flex flex-col">
                  <span className="text-label-md font-semibold text-primary">{item.title}</span>
                  <span className="text-body-sm text-on-surface-variant lg:hidden">
                    {item.description}
                  </span>
                </div>
              </div>
            ))}
          </section>
        </div>
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-lowest px-gutter-mobile py-space-md lg:px-margin">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-space-sm text-center lg:flex-row lg:text-left">
          <span className="text-label-sm text-secondary">
            © Saint Louis University (Baguio City, Philippines). All rights reserved.
          </span>
          <span className="font-mono text-data-code text-on-surface-variant">
            Official use only · monitored access
          </span>
        </div>
      </footer>
    </div>
  );
}



