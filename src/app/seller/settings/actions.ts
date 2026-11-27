"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { getTranslation } from "@/lib/translations";

export async function updateSellerProfile(prevState: any, formData: FormData) {
  const session = await auth();
  const { t } = await getTranslation();
  if (!session?.user?.id) return { error: t("errors.unauthorized") };

  const shopName = formData.get("shopName") as string;
  const currentPassword = formData.get("currentPassword") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: t("errors.user_not_found") };

  const updates: any = {};

  if (shopName && shopName !== user.shopName) {
    updates.shopName = shopName;
  }

  if (newPassword) {
    if (newPassword !== confirmPassword) {
      return { error: t("errors.passwords_mismatch") };
    }
    if (newPassword.length < 6) {
      return { error: t("errors.password_min") };
    }
    if (!currentPassword) {
      return { error: t("errors.current_password_required") };
    }
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      return { error: t("errors.current_password_incorrect") };
    }
    updates.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  if (Object.keys(updates).length === 0) {
    return { error: t("errors.no_changes") };
  }

  await prisma.user.update({ where: { id: user.id }, data: updates });

  revalidatePath("/seller/settings");
  return { success: t("seller.profile_updated") };
}
