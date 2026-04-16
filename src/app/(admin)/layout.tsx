import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSidebar } from "./_components/AdminSidebar";

export const metadata = {
  title: "Admin - ESU Asset Booking",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <AdminSidebar userName={session.user.name} />
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <div className="p-6 pt-16 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
