"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
  Tag,
} from "@pcic/ui";
import { createClient } from "../../lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleUpdatePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");

    if (password.length < 8) {
      setErrorMessage("New password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setSuccess(true);
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        {/* Brand Header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <Link href="/" className="mb-4 inline-flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-hero font-heading text-2xl font-bold text-white shadow-sm">
              P
            </span>
            <div className="text-left">
              <span className="block font-heading text-xl font-bold tracking-tight text-foreground">
                PCIC
              </span>
              <span className="block font-mono text-[0.62rem] uppercase tracking-wider text-muted-foreground">
                Developer Companion
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Tag>Set New Password</Tag>
          </div>
        </div>

        <Card className="border border-border/80 shadow-md">
          <CardHeader className="text-center">
            <CardTitle className="font-heading text-2xl">Create New Password</CardTitle>
            <CardDescription>
              Choose a strong password to secure your PCIC member account.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {success ? (
              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-6 text-center">
                <span className="mb-3 inline-grid size-12 place-items-center rounded-full bg-primary/20 text-2xl">
                  🔒
                </span>
                <h3 className="font-heading text-xl font-semibold text-foreground">
                  Password Updated
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your password has been changed successfully. Redirecting you to sign in...
                </p>
                <div className="mt-6">
                  <Link href="/login">
                    <Button className="w-full">Sign In Now</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {errorMessage && (
                  <div className="mb-4">
                    <FieldError>{errorMessage}</FieldError>
                  </div>
                )}

                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div>
                    <Label htmlFor="password" className="mt-0">
                      New Password
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="At least 8 characters"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                    />
                  </div>

                  <div>
                    <Label htmlFor="confirmPassword">Confirm New Password</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Re-enter password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={loading}
                    />
                  </div>

                  <Button type="submit" className="mt-6 w-full" disabled={loading}>
                    {loading ? "Updating password..." : "Update Password"}
                  </Button>
                </form>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
