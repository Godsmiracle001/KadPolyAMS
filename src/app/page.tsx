import { redirect } from "next/navigation";
import { currentSession } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Home() {
  const session = await currentSession();
  redirect(
    session ? `/${session.user.role.toLowerCase()}/dashboard` : "/login",
  );
}
