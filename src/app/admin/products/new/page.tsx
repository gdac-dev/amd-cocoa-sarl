import { ProductForm } from "@/components/ui/ProductForm";
import { prisma } from "@/lib/prisma";
import { getTranslation } from "@/lib/translations";

export default async function AdminNewProductPage() {
  const { t } = await getTranslation();
  const categories = await prisma.category.findMany();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{t("admin.add_product")}</h1>
        <p className="text-cocoa-500">{t("admin.new_product_desc")}</p>
      </div>
      <ProductForm categories={categories} cancelUrl="/admin/products" />
    </div>
  );
}
