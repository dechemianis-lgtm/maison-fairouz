import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

type OrderPayload = {
  firstName?: unknown;
  lastName?: unknown;
  phone?: unknown;
  wilaya?: unknown;
  commune?: unknown;
  address?: unknown;
  delivery?: unknown;
  items?: unknown;
  total?: unknown;
};

function clean(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as OrderPayload;
    const firstName = clean(payload.firstName, 100);
    const lastName = clean(payload.lastName, 100);
    const phone = clean(payload.phone, 40);
    const wilaya = clean(payload.wilaya, 100);
    const commune = clean(payload.commune, 100);
    const address = clean(payload.address, 500);
    const delivery = payload.delivery === "bureau" ? "bureau" : "domicile";
    const items = payload.items;
    const total = Number(payload.total);

    if (
      !firstName ||
      !lastName ||
      !phone ||
      !wilaya ||
      !commune ||
      !address ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50 ||
      !Number.isFinite(total) ||
      total < 0
    ) {
      return NextResponse.json({ success: false, error: "Invalid order data" }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      console.error("Supabase environment variables are missing.");
      return NextResponse.json({ success: false }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const orderId = crypto.randomUUID();
    const orderCreatedAt = new Date().toISOString();
    const { error: databaseError } = await supabase
      .from("orders")
      .insert({
        id: orderId,
        first_name: firstName,
        last_name: lastName,
        phone,
        wilaya,
        commune,
        address,
        delivery,
        items,
        total,
        payment: "Paiement à la livraison",
      })
      ;

    if (databaseError) {
      console.error("Supabase order insert failed:", databaseError);
      return NextResponse.json({ success: false }, { status: 500 });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;
    let notificationSent = false;

    if (resendApiKey && emailFrom) {
      const itemSummary = JSON.stringify(items, null, 2);
      const text = [
        "Nouvelle commande Maison Fairouz",
        "",
        `Commande : ${orderId}`,
        `Date : ${orderCreatedAt}`,
        `Client : ${firstName} ${lastName}`,
        `Téléphone : ${phone}`,
        `Wilaya : ${wilaya}`,
        `Commune : ${commune}`,
        `Adresse : ${address}`,
        `Livraison : ${delivery === "bureau" ? "Bureau du transporteur" : "Domicile"}`,
        "Paiement : À la livraison",
        `Total produits : ${total} DA`,
        "",
        "Articles :",
        itemSummary,
        "",
        "Voir les commandes : https://maison-fairouz.com/admin",
      ].join("\n");

      const html = `<h1>Nouvelle commande Maison Fairouz</h1>
<p><strong>Commande :</strong> ${escapeHtml(String(orderId))}</p>
<p><strong>Date :</strong> ${escapeHtml(String(orderCreatedAt))}</p>
<h2>Client</h2>
<p>${escapeHtml(firstName)} ${escapeHtml(lastName)}<br>
Téléphone : ${escapeHtml(phone)}<br>
Wilaya : ${escapeHtml(wilaya)}<br>
Commune : ${escapeHtml(commune)}<br>
Adresse : ${escapeHtml(address)}</p>
<p><strong>Livraison :</strong> ${delivery === "bureau" ? "Bureau du transporteur" : "Domicile"}<br>
<strong>Paiement :</strong> À la livraison<br>
<strong>Total produits :</strong> ${total} DA</p>
<h2>Articles commandés</h2>
<pre>${escapeHtml(itemSummary)}</pre>
<p><a href="https://maison-fairouz.com/admin">Ouvrir l'administration</a></p>`;

      try {
        const emailResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `maison-fairouz-order-${orderId}`,
          },
          body: JSON.stringify({
            from: emailFrom,
            to: ["dechemi.anis@gmail.com"],
            subject: `Nouvelle commande Maison Fairouz — ${firstName} ${lastName}`,
            text,
            html,
          }),
        });

        if (!emailResponse.ok) {
          console.error("Resend email failed:", await emailResponse.text());
        } else {
          notificationSent = true;
        }
      } catch (emailError) {
        console.error("Resend request failed:", emailError);
      }
    } else {
      console.warn("Order saved, but email notification is not configured yet.");
    }

    return NextResponse.json({ success: true, notificationSent, orderId });
  } catch (error) {
    console.error("Order API error:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
