"use client";
import { type AxiosRequestConfig, isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import apiClient, { setAccessToken } from "@/lib/api-client";
import { useAuthStore, type User } from "@/store/authStore";
import type { LoginResponse } from "@/types/api";
import { Alert } from "@/v2/components/bits";
import { trouble, v1 } from "@/v2/lib/api";

/** `_retry`: a wrong password must not look like an expired session, which is renewed and sent to the login again. */
const OWN_ANSWER = { headers: { "Content-Type": "application/x-www-form-urlencoded" }, _retry: true } as AxiosRequestConfig;

/** The same login as in the current version: whoever is signed in there does not see this screen. */
export default function LoginPage() {
  const router = useRouter(), queries = useQueryClient(), login = useAuthStore((s) => s.login);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { data } = await apiClient.post<LoginResponse>("/login", new URLSearchParams({ username: String(form.get("username")).trim().toLowerCase(), password: String(form.get("password")) }), OWN_ANSWER);
      queries.clear(); // of whoever was here before
      setAccessToken(data.access_token);
      login(data.access_token, await v1<User>("/users/me"));
      router.replace("/v2");
    } catch (problem) {
      setError(isAxiosError(problem) && problem.response?.status === 401 ? "Неверный логин или пароль" : trouble(problem));
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4">
        <h1 className="text-center text-3xl text-primary">TRACKFOLIO</h1>
        <div><label htmlFor="username" className="mb-1 block text-sm font-medium">Логин или почта</label><input id="username" name="username" required autoComplete="username" autoCapitalize="none" className="input" /></div>
        <div><label htmlFor="password" className="mb-1 block text-sm font-medium">Пароль</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
        <Alert>{error}</Alert>
        <Button type="submit" isLoading={busy} className="w-full">Войти</Button>
      </form>
    </main>
  );
}
