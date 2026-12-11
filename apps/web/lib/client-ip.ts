import { BlockList, isIP } from "node:net";

/**
 * نطاقات كلودفلير الرسمية (cloudflare.com/ips). نثق بترويسة cf-connecting-ip
 * فقط إذا جاء الطلب فعلاً من خادم كلودفلير، وإلا يمكن لأي زائر تزويرها لتجاوز حد الطلبات.
 */
const CF_V4 = ["173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22"];
const CF_V6 = ["2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32"];

const cloudflare = new BlockList();
for (const r of CF_V4) {
  const [net, bits] = r.split("/");
  cloudflare.addSubnet(net, Number(bits), "ipv4");
}
for (const r of CF_V6) {
  const [net, bits] = r.split("/");
  cloudflare.addSubnet(net, Number(bits), "ipv6");
}

export function isCloudflareIp(ip: string): boolean {
  const v = isIP(ip);
  return v ? cloudflare.check(ip, v === 4 ? "ipv4" : "ipv6") : false;
}

type HeaderBag = { get(name: string): string | null };

/** عنوان الزائر الحقيقي: Railway يضع عنوان المتصل، وخلف كلودفلير يكون المتصل كلودفلير نفسه */
export function realClientIp(h: HeaderBag): string | null {
  const peer = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  const cf = h.get("cf-connecting-ip")?.trim();
  if (cf && isIP(cf) && isCloudflareIp(peer)) return cf;
  return peer || null;
}
