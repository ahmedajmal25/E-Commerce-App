import HelpThreadPage from "@/components/operations/help/HelpThreadPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HelpThreadPage id={encodeURIComponent(id)} />;
}
