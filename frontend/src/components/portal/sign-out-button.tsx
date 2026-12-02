"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui";
import { clientApi } from "@/lib/api";

export interface SignOutButtonProps {
  variant?: ButtonProps["variant"];
  fullWidth?: boolean;
  className?: string;
}

/**
 * Clears the httpOnly session cookie and returns to the login screen.
 * A failed logout (expired session) still navigates — the intent is to end up
 * signed out either way.
 */
export function SignOutButton({ variant = "ghost", fullWidth = false, className }: SignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const handleSignOut = async () => {
    setPending(true);
    try {
      await clientApi.post("/auth/logout", {});
    } catch {
      // Session already gone — nothing to clean up on the client.
    } finally {
      router.replace("/login");
      router.refresh();
      setPending(false);
    }
  };

  return (
    <Button
      variant={variant}
      size="sm"
      fullWidth={fullWidth}
      loading={pending}
      onClick={handleSignOut}
      leftIcon={<LogOut aria-hidden="true" className="size-4" />}
      className={className}
    >
      Sign out
    </Button>
  );
}
