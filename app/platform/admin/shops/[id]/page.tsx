import ShopPage from "@/components/operations/admin/ShopPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ShopPage id={encodeURIComponent(id)} />;
}
