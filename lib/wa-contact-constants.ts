// Konstanta nomor WhatsApp resmi Markaz Tikrar Indonesia (MTI) yang mengirim pesan sistem (WatZap).
// File ini bebas dari import Node/DB sehingga aman di-import oleh Client Component maupun Server Component.

export const MTI_WA_DIGITS = '628138884240';
export const MTI_WA_DISPLAY = '0813-8884-240';
export const MTI_WA_RAW_LOCAL = '08138884240';
export const MTI_WA_E164 = '+62 813-8884-240';
export const MTI_WA_E164_COMPACT = '+628138884240';
export const MTI_WA_CONTACT_NAME = 'Admin Markaz Tikrar Indonesia (MTI)';
export const MTI_WA_LINK = `https://wa.me/${MTI_WA_DIGITS}`;
export const MTI_WA_GREET_TEXT =
  "Assalamu'alaikum Admin MTI, saya sudah menyimpan nomor resmi Markaz Tikrar Indonesia (0813-8884-240).";
export const MTI_WA_GREET_LINK = `https://wa.me/${MTI_WA_DIGITS}?text=${encodeURIComponent(MTI_WA_GREET_TEXT)}`;
export const MTI_WA_VCF_PATH = '/api/public/mti-contact';
