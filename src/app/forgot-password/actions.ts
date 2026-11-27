"use server";

import { prisma } from "@/lib/prisma";
import { send2FACode } from "@/lib/email";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { getTranslation } from "@/lib/translations";

export async function requestPasswordReset(prevState: any, formData: FormData) {
  const { t } = await getTranslation();
  const email = formData.get("email") as string;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // Don't reveal if email exists or not
    return { success: t("errors.reset_sent") };
  }

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = new Date();
  expires.setMinutes(expires.getMinutes() + 10);

  await prisma.user.update({
    where: { id: user.id },
    data: { twoFactorCode: code, twoFactorCodeExpires: expires },
  });

  await send2FACode(email, code);
  return { success: t("errors.reset_sent"), email };
}

export async function resetPassword(prevState: any, formData: FormData) {
  const { t } = await getTranslation();
  const email = formData.get("email") as string;
  const code = formData.get("code") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (newPassword !== confirmPassword) {
    return { error: t("errors.passwords_mismatch") };
  }
  if (newPassword.length < 6) {
    return { error: t("errors.password_min") };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (
    !user ||
    user.twoFactorCode !== code ||
    !user.twoFactorCodeExpires ||
    user.twoFactorCodeExpires < new Date()
  ) {
    return { error: t("errors.invalid_or_expired_code") };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, twoFactorCode: null, twoFactorCodeExpires: null },
  });

  redirect("/login");
}
