"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function LoginPage() {
  const [csrfToken, setCsrfToken] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    // Fetch CSRF — this sets the authjs.csrf-token cookie for the browser
    fetch("/api/auth/csrf", { credentials: "include" })
      .then((r) => r.json())
      .then((data: { csrfToken: string }) => setCsrfToken(data.csrfToken))
      .catch(() => setErrorMessage("Failed to initialize login form"));

    // Show error message if redirected back from failed login
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err === "CredentialsSignin") {
      setErrorMessage("Invalid email or password");
    } else if (err) {
      setErrorMessage("Something went wrong. Please try again.");
    }
  }, []);

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl bg-white p-8 shadow-xl dark:bg-jet-light">
        <div className="mb-8 flex flex-col items-center">
          <Image
            src="https://esportunited.com/wp-content/uploads/2023/10/Orange_Text.png"
            alt="Esport United"
            width={220}
            height={60}
            className="mb-4"
            unoptimized
          />
          <h1 className="font-heading text-2xl font-bold text-jet dark:text-white">
            Sign in to your account
          </h1>
        </div>

        {errorMessage && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-center text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
            {errorMessage}
          </div>
        )}

        <form
          action="/api/auth/callback/credentials"
          method="POST"
          className="space-y-5"
        >
          <input type="hidden" name="csrfToken" value={csrfToken} />
          <input type="hidden" name="callbackUrl" value="/" />

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-jet dark:text-gray-200"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-jet outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20 dark:border-gray-600 dark:bg-jet dark:text-white"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-medium text-jet dark:text-gray-200"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-jet outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20 dark:border-gray-600 dark:bg-jet dark:text-white"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={!csrfToken}
            className="w-full rounded-lg bg-flame px-4 py-2.5 font-semibold text-white transition hover:bg-flame-hover focus:outline-none focus:ring-2 focus:ring-flame/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {csrfToken ? "Sign in" : "Loading..."}
          </button>
        </form>
      </div>
    </div>
  );
}
