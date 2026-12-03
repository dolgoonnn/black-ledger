import { headers } from "next/headers";
import QRCode from "qrcode";

/** Absolute URL for a path on this deployment, from the request host. */
export async function absoluteUrl(path: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3100";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}${path}`;
}

/** Server-rendered QR (SVG). Printed on a paper receipt, it opens the public record page. */
export async function Qr({ value, size = 128 }: { value: string; size?: number }) {
  const svg = await QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#171717", light: "#ffffff" } });
  return <div role="img" aria-label="QR код" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
