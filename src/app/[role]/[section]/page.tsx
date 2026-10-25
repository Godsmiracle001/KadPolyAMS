import { notFound, redirect } from "next/navigation";
import { currentSession } from "@/lib/auth";
import Workspace from "@/components/workspace";
export const dynamic = "force-dynamic";
const sections: Record<string, string[]> = {
  admin: [
    "dashboard",
    "students",
    "lecturers",
    "courses",
    "assignments",
    "academic-sessions",
    "enrollments",
    "attendance",
    "threshold",
    "reports",
    "profile",
  ],
  lecturer: [
    "dashboard",
    "courses",
    "record",
    "attendance",
    "reports",
    "profile",
  ],
  student: [
    "dashboard",
    "courses",
    "attendance",
    "history",
    "notices",
    "profile",
  ],
};
export default async function Page({
  params,
}: {
  params: Promise<{ role: string; section: string }>;
}) {
  const { role, section } = await params;
  if (!sections[role]?.includes(section)) notFound();
  const session = await currentSession();
  if (!session) redirect("/login");
  if (session.user.role.toLowerCase() !== role)
    redirect(`/${session.user.role.toLowerCase()}/dashboard`);
  return <Workspace role={session.user.role} section={section} />;
}
