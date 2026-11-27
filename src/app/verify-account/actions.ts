"use server";

import { prisma } from "@/lib/prisma";
import { send2FACode } from "@/lib/email";
import { getTranslation } from "@/lib/translations";

export async function verifyAccountCode(prevState: any, formData: FormData) {
  const { t } = await getTranslation();
  const email = (formData.get("email") as string)?.trim();
  const code = (formData.get("code") as string)?.trim();

  console.log(`[VERIFY] Attempt — email: "${email}", code: "${code}"`);

  if (!email || !code) {
    return { error: t("errors.missing_email_or_code") };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return { error: t("errors.account_not_found") };
  }

  if (user.isEmailVerified) {
    // Already verified — just tell them to login
    return { alreadyVerified: true };
  }

  if (!user.twoFactorCode || !user.twoFactorCodeExpires) {
    return { error: t("errors.no_active_code") };
  }

  if (user.twoFactorCodeExpires < new Date()) {
    return { error: t("errors.code_expired") };
  }

  if (user.twoFactorCode !== code) {
    return { error: t("errors.incorrect_code") };
  }

  // ✅ Code is valid — mark as verified and clear the code
  await prisma.user.update({
    where: { id: user.id },
    data: {
      isEmailVerified: true,
      twoFactorCode: null,
      twoFactorCodeExpires: null,
    },
  });

  console.log(`[VERIFY] ✓ Account verified for ${email}`);

  // Return success with redirect info — client will handle navigation
  return { success: true, isSeller: user.isSeller };
}

export async function resendVerificationCode(prevState: any, formData: FormData) {
  const { t } = await getTranslation();
  const email = (formData.get("email") as string)?.trim();

  console.log(`[RESEND] Request for email: "${email}"`);

  if (!email) {
    return { error: t("errors.email_missing_register") };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return { error: t("errors.no_account_email") };
  }

  // If already verified, no need to resend — redirect to login
  if (user.isEmailVerified) {
    return { alreadyVerified: true };
  }

  // Generate a new fresh code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = new Date();
  expires.setMinutes(expires.getMinutes() + 15);

  await prisma.user.update({
    where: { id: user.id },
    data: { twoFactorCode: code, twoFactorCodeExpires: expires },
  });

  try {
    await send2FACode(email, code);
  } catch (emailError: any) {
    console.error("Email resend failed:", emailError.message);
    return { error: t("errors.email_send_failed") };
  }

  return { success: t("errors.resend_success") };
}
