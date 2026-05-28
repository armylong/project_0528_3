import { Navigation } from "@/components/Navigation";
import { SessionProvider } from "@/components/SessionProvider";
import { auth } from "@/../../auth";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  return (
    <SessionProvider>
      <Navigation>{children}</Navigation>
    </SessionProvider>
  );
}
