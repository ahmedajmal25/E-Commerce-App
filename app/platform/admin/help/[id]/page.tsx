import QuestionPage from "@/components/operations/admin/QuestionPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuestionPage id={encodeURIComponent(id)} />;
}
