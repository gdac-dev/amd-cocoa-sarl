import { NextResponse } from "next/server";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  message: z.string().min(10),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validatedData = contactSchema.parse(body);

    // Save to database
    await prisma.contactMessage.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone,
        message: validatedData.message,
      },
    });

    // Send email notifications via Resend
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
    const adminEmail = process.env.ADMIN_EMAIL || "arsenedemenou@gmail.com";

    if (apiKey) {
      const resend = new Resend(apiKey);

      // Email #1: Notify Admin
      await resend.emails.send({
        from: `AMD Cocoa Sarl <${fromEmail}>`,
        to: [adminEmail],
        subject: `📩 New Inquiry from ${validatedData.name}`,
        html: `
          <div style="font-family: 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background: #f5ede0;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background: #f5ede0; padding: 40px 0;">
              <tr><td align="center">
                <table width="520" cellpadding="0" cellspacing="0" style="background: #fdfaf6; border-radius: 14px; overflow: hidden; border: 1px solid #e8d9c8; box-shadow: 0 4px 16px rgba(0,0,0,0.08);">
                  <tr>
                    <td style="background: #3b1f0a; padding: 24px 32px; text-align: center;">
                      <h1 style="color: #d4a853; margin: 0; font-size: 22px; letter-spacing: 3px; font-weight: 900;">AMD COCOA</h1>
                      <p style="color: #a07850; margin: 6px 0 0; font-size: 12px; letter-spacing: 1px;">NEW CONTACT FORM SUBMISSION</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 32px 36px;">
                      <h2 style="color: #3b1f0a; margin: 0 0 20px; font-size: 20px;">New message from ${validatedData.name}</h2>
                      <table width="100%" style="font-size: 14px; color: #5a3825;">
                        <tr><td style="padding: 8px 0; font-weight: 600; width: 90px;">Name:</td><td style="padding: 8px 0;">${validatedData.name}</td></tr>
                        <tr><td style="padding: 8px 0; font-weight: 600;">Email:</td><td style="padding: 8px 0;"><a href="mailto:${validatedData.email}" style="color: #9c6644;">${validatedData.email}</a></td></tr>
                        <tr><td style="padding: 8px 0; font-weight: 600;">Phone:</td><td style="padding: 8px 0;">${validatedData.phone || "Not provided"}</td></tr>
                      </table>
                      <div style="margin-top: 20px; background: #fff; border-left: 4px solid #d4a853; padding: 16px 20px; border-radius: 0 8px 8px 0;">
                        <p style="color: #a07850; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; margin: 0 0 8px;">Message</p>
                        <p style="color: #3b1f0a; font-size: 14px; line-height: 1.6; margin: 0; white-space: pre-line;">${validatedData.message}</p>
                      </div>
                      <div style="margin-top: 24px; text-align: center;">
                        <a href="mailto:${validatedData.email}?subject=Re: Your inquiry to AMD Cocoa Sarl" style="display: inline-block; background: #3b1f0a; color: #d4a853; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 14px;">Reply to ${validatedData.name}</a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style="background: #f0e6d8; padding: 16px 36px; text-align: center; border-top: 1px solid #e8d9c8;">
                      <p style="color: #a07850; font-size: 11px; margin: 0;">© ${new Date().getFullYear()} AMD Cocoa Sarl. All rights reserved.</p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </div>
        `,
        text: `New contact from ${validatedData.name} (${validatedData.email})\nPhone: ${validatedData.phone || "N/A"}\n\nMessage:\n${validatedData.message}`,
      });

      // Email #2: Confirmation to User
      await resend.emails.send({
        from: `AMD Cocoa Sarl <${fromEmail}>`,
        to: [validatedData.email],
        subject: `✅ We've received your message! — AMD Cocoa Sarl`,
        html: `
          <div style="font-family: 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background: #f5ede0;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background: #f5ede0; padding: 40px 0;">
              <tr><td align="center">
                <table width="520" cellpadding="0" cellspacing="0" style="background: #fdfaf6; border-radius: 14px; overflow: hidden; border: 1px solid #e8d9c8; box-shadow: 0 4px 16px rgba(0,0,0,0.08);">
                  <tr>
                    <td style="background: #3b1f0a; padding: 24px 32px; text-align: center;">
                      <h1 style="color: #d4a853; margin: 0; font-size: 22px; letter-spacing: 3px; font-weight: 900;">AMD COCOA</h1>
                      <p style="color: #a07850; margin: 6px 0 0; font-size: 12px; letter-spacing: 1px;">PREMIUM COCOA PRODUCTS</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 32px 36px;">
                      <h2 style="color: #3b1f0a; margin: 0 0 12px; font-size: 20px;">Hello ${validatedData.name},</h2>
                      <p style="color: #7a5c3f; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
                        Thank you for reaching out to AMD Cocoa Sarl! We have carefully received your message and our team will get back to you within <strong>24–48 hours</strong>.
                      </p>
                      <div style="background: #fff; border-left: 4px solid #d4a853; padding: 16px 20px; border-radius: 0 8px 8px 0;">
                        <p style="color: #a07850; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; margin: 0 0 8px;">Your message</p>
                        <p style="color: #3b1f0a; font-size: 14px; line-height: 1.6; margin: 0; white-space: pre-line;">${validatedData.message}</p>
                      </div>
                      <p style="color: #7a5c3f; font-size: 14px; line-height: 1.6; margin: 24px 0 0;">
                        Best regards,<br/><strong>The AMD Cocoa Sarl Team</strong>
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="background: #f0e6d8; padding: 16px 36px; text-align: center; border-top: 1px solid #e8d9c8;">
                      <p style="color: #a07850; font-size: 11px; margin: 0;">© ${new Date().getFullYear()} AMD Cocoa Sarl. All rights reserved.</p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </div>
        `,
        text: `Hello ${validatedData.name},\n\nThank you for reaching out to AMD Cocoa Sarl! We have received your message and will get back to you within 24-48 hours.\n\nYour message:\n"${validatedData.message}"\n\nBest regards,\nThe AMD Cocoa Sarl Team`,
      });

      console.log(`[CONTACT] ✓ Emails sent — admin: ${adminEmail}, user: ${validatedData.email}`);
    } else {
      console.warn("[CONTACT] ⚠️ RESEND_API_KEY not set — emails not sent, message saved to DB only.");
    }

    return NextResponse.json({ message: "success" });
  } catch (error: any) {
    console.error("Contact Form Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to submit" },
      { status: 400 }
    );
  }
}
