import { AppShell } from "@/components/AppShell";
import { requireOnboardedUser } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireOnboardedUser();
  return (
    <AppShell userId={user.id} userName={user.name ?? user.email}>
      {children}
    </AppShell>
  );
}
