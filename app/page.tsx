import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LEGACY_REFRESH_COOKIE, REFRESH_COOKIE, SESSION_USER_COOKIE } from "@/lib/auth/cookie-names";

export const instant = false;

export default async function Home() {
  const cookieStore = await cookies();
  const tieneSesion = Boolean(cookieStore.get(REFRESH_COOKIE)?.value ||
    (cookieStore.has(SESSION_USER_COOKIE) && cookieStore.get(LEGACY_REFRESH_COOKIE)?.value));

  redirect(tieneSesion ? "/dashboard" : "/login");
}
