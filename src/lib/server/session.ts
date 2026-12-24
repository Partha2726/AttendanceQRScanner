import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";

function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See docs/SETUP.md.`);
  return value;
}

export async function authClient() {
  const store = await cookies();
  // Sign-in cookies need HTTPS, except when running on this computer.
  const secure = (await headers()).get("x-forwarded-proto") !== "http" && process.env.NODE_ENV === "production";
  return createServerClient(setting("SUPABASE_URL"), setting("SUPABASE_PUBLISHABLE_KEY"), {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages can't write cookies. src/proxy.ts has already refreshed the session.
        }
      },
    },
  });
}

/** The signed-in Google address, or null. The token's signature is checked, not just read. */
export async function sessionEmail(): Promise<string | null> {
  const { data } = await (await authClient()).auth.getClaims();
  const claims = data?.claims;
  if (!claims?.email || !claims.app_metadata?.providers?.includes("google")) return null;
  return claims.email.trim().toLowerCase();
}
