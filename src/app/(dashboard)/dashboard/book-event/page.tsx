import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { EventWizard } from "./_components/EventWizard";

export default async function BookEventPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-jet">
          Book assets for an event
        </h1>
        <p className="text-gray-500 mt-1">
          Reserve multiple assets at once across categories.
        </p>
      </div>

      <EventWizard />
    </div>
  );
}
