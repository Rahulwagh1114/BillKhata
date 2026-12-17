const GRAPH_URL = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v23.0"}`;
const TEMPLATE = process.env.WHATSAPP_TEMPLATE_NAME || "invoice_document";

// Right now every business uses the shared BillKhata number.
// Later: return the business's own phoneNumberId and accessToken here.
const getCredentials = (business) => ({
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  accessToken: process.env.WHATSAPP_TOKEN,
});

const toWhatsAppNumber = (mobile) =>
  `91${String(mobile).replace(/\D/g, "").slice(-10)}`;

export const sendInvoicePdf = async ({
  business,
  mobile,
  pdfBuffer,
  fileName,
  customerName,
  invoiceNo,
  totalText,
  language,
}) => {
  const { phoneNumberId, accessToken } = getCredentials(business);

  if (!phoneNumberId || !accessToken) {
    throw new Error("WhatsApp is not configured on the server");
  }

  // 1) upload the PDF
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "application/pdf");
  form.append("file", new Blob([pdfBuffer], { type: "application/pdf" }), fileName);

  const uploadRes = await fetch(`${GRAPH_URL}/${phoneNumberId}/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });

  const media = await uploadRes.json();

  if (!uploadRes.ok) {
    throw new Error(`Upload failed: ${JSON.stringify(media.error || media)}`);
  }

  // 2) send the template in the given language
  const sendTemplate = async (langCode) => {
    const res = await fetch(`${GRAPH_URL}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toWhatsAppNumber(mobile),
        type: "template",
        template: {
          name: TEMPLATE,
          language: { code: langCode },
          components: [
            {
              type: "header",
              parameters: [
                { type: "document", document: { id: media.id, filename: fileName } },
              ],
            },
            {
              type: "body",
              parameters: [
                { type: "text", text: customerName },          // {{1}}
                { type: "text", text: invoiceNo },             // {{2}}
                { type: "text", text: business.businessName }, // {{3}}
                { type: "text", text: totalText },             // {{4}}
              ],
            },
          ],
        },
      }),
    });

    return { res, data: await res.json() };
  };

  let { res, data } = await sendTemplate(language || "en");

  // that language is not approved yet: send the English version instead
  if (!res.ok && data.error?.code === 132001 && language && language !== "en") {
    ({ res, data } = await sendTemplate("en"));
  }

  if (!res.ok) {
    throw new Error(`Send failed: ${JSON.stringify(data.error || data)}`);
  }

  return data;
};