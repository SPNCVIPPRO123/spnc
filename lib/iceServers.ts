import "server-only";

// server giúp 2 máy tìm đường nối với nhau
// STUN free, đủ cho đa số wifi nhà + 4G
// mạng trường/công ty hay chặn nối thẳng -> cần TURN để chuyển tiếp hình + tiếng
// TURN free của Cloudflare (1000GB/tháng): đặt CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN trên Vercel
// ko đặt thì vẫn gọi được bằng STUN

export type IceServer = { urls: string | string[]; username?: string; credential?: string };

const STUN: IceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

export function hasTurn(): boolean {
  return Boolean(process.env.CLOUDFLARE_TURN_KEY_ID && process.env.CLOUDFLARE_TURN_API_TOKEN);
}

export async function iceServers(): Promise<IceServer[]> {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const token = process.env.CLOUDFLARE_TURN_API_TOKEN;
  if (!keyId || !token) return STUN;
  try {
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      // mật khẩu TURN tạm, hết hạn sau 4 tiếng
      body: JSON.stringify({ ttl: 4 * 3600 }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Cloudflare TURN ${res.status}`);
    const data = (await res.json()) as { iceServers?: IceServer | IceServer[] };
    const extra = Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : [];
    return [...STUN, ...extra];
  } catch (err) {
    console.error("Không lấy được TURN, dùng STUN", err);
    return STUN;
  }
}
