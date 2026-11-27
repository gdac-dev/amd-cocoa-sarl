import { ProductForm } from "@/components/ui/ProductForm";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { getTranslation } from "@/lib/translations";

export default async function AdminEditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getTranslation();
  const categories = await prisma.category.findMany();
  const product = await prisma.product.findUnique({ where: { id } });

  if (!product) notFound();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{t("admin.edit_product_title")}</h1>
        <p className="text-cocoa-500">{t("admin.edit_product_desc")}</p>
      </div>
      <ProductForm categories={categories} cancelUrl="/admin/products" initialData={product} />
    </div>
  );
}
