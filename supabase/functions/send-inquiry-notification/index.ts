import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@^4.6.6";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

// Same limits as the database rule for contact inquiries.
const inquirySchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(30).nullish(),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(2000),
});

// Visitors' text goes into an HTML email, so it must never be read as markup.
const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { error: "Invalid inquiry", fields: z.flattenError(parsed.error).fieldErrors },
        400,
      );
    }
    const { name, email, phone, subject, message } = parsed.data;

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Contact Form <onboarding@resend.dev>",
        to: ["yichenue@gmail.com"],
        subject: `New Contact Inquiry: ${subject.replace(/[\r\n]+/g, " ")}`,
        html: `
          <h1>New Contact Form Submission</h1>
          <p>You have received a new inquiry from your website contact form.</p>

          <h2>Contact Details:</h2>
          <ul>
            <li><strong>Name:</strong> ${escapeHtml(name)}</li>
            <li><strong>Email:</strong> ${escapeHtml(email)}</li>
            <li><strong>Phone:</strong> ${phone ? escapeHtml(phone) : "Not provided"}</li>
            <li><strong>Subject:</strong> ${escapeHtml(subject)}</li>
          </ul>

          <h2>Message:</h2>
          <p style="background-color: #f5f5f5; padding: 15px; border-radius: 5px;">${escapeHtml(message).replace(/\n/g, "<br>")}</p>

          <hr>
          <p style="color: #666; font-size: 12px;">This email was sent from your website contact form. Treat any links in the message with care.</p>
        `,
      }),
    });

    if (!emailResponse.ok) {
      // Log the status only: never the visitor's details.
      console.error("Inquiry notification email failed with status", emailResponse.status);
      return json({ error: "Failed to send notification" }, 502);
    }

    return json({ success: true }, 200);
  } catch (error) {
    console.error(
      "Error in send-inquiry-notification function:",
      error instanceof Error ? error.name : "unknown error",
    );
    return json({ error: "Failed to send notification" }, 500);
  }
});
