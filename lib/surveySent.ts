// mã phiếu + mã sửa của phiếu vừa gửi, giữ trong tab
// để "Sửa câu trả lời" rồi gửi lại thì cập nhật phiếu cũ, và để khung mời để lại liên lạc dùng
// chỉ chạy ở trình duyệt

const SENT_KEY = "khao-sat-da-gui-v2";

export type Sent = { id: string; token: string; contact: string };

export function loadSent(): Sent | null {
  try {
    const raw = sessionStorage.getItem(SENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSent(sent: Sent) {
  try {
    sessionStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {}
}

// ghi lại liên lạc vừa để lại, lần "Sửa" sau vẫn thấy
export function saveSentContact(contact: string) {
  const sent = loadSent();
  if (sent) saveSent({ ...sent, contact });
}

export function clearSent() {
  try {
    sessionStorage.removeItem(SENT_KEY);
  } catch {}
}
