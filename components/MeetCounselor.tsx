"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarHeart, LogIn } from "lucide-react";
import IntakeChat, { type IntakeDone } from "@/components/IntakeChat";

// phần 1 của "Hỏi trước buổi hẹn": ở trang kết quả khảo sát
// phải đăng nhập trước (đặt lịch cần tài khoản). Chưa đăng nhập thì đưa qua trang đăng nhập rồi quay lại đây
// (kết quả khảo sát vẫn còn trong tab), quay lại có ?hen=1 thì mở luôn phần hỏi

const LOGIN_HREF = `/dang-nhap?next=${encodeURIComponent("/khao-sat?hen=1")}`;

export default function MeetCounselor({ nickname }: { nickname?: string }) {
  const [state, setState] = useState<"ask" | "chat">("ask");
  const [done, setDone] = useState<IntakeDone | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("hen") !== "1") return;
    url.searchParams.delete("hen");
    window.history.replaceState(null, "", url.pathname + url.search);
    if (nickname) setState("chat");
  }, [nickname]);

  const bookHref = done?.id ? `/dat-lich?hoi=${encodeURIComponent(done.id)}` : "/dat-lich?bo-qua=1";

  return (
    <div className="survey-card meet-card" id="hen-gap">
      <h3>
        <CalendarHeart size={22} aria-hidden="true" /> Bạn có muốn gặp chuyên viên tâm lý không?
      </h3>
      {state === "ask" ? (
        <>
          <p>Mình sẽ hỏi bạn vài câu ngắn để chuyên viên chuẩn bị trước, rồi bạn chọn giờ hẹn.</p>
          {nickname ? (
            <button type="button" className="btn btn-primary" onClick={() => setState("chat")}>
              Có, mình muốn gặp
            </button>
          ) : (
            <>
              <p className="survey-muted small">
                Bạn cần đăng nhập để đặt lịch hẹn. Kết quả khảo sát vừa làm vẫn còn nguyên khi bạn quay lại.
              </p>
              <Link href={LOGIN_HREF} className="btn btn-primary">
                <LogIn size={18} aria-hidden="true" /> Đăng nhập để hẹn gặp
              </Link>
            </>
          )}
        </>
      ) : (
        <>
          <IntakeChat source="khao-sat" nickname={nickname ?? "bạn"} onDone={setDone} />
          {done && (
            <div className="meet-next">
              {done.urgent && (
                <p className="survey-muted small">
                  Bạn vẫn có thể đặt lịch gặp chuyên viên, nhưng nếu đang không an toàn thì hãy tìm người giúp ngay nhé.
                </p>
              )}
              <Link href={bookHref} className="btn btn-primary">
                <CalendarHeart size={18} aria-hidden="true" /> Chọn giờ hẹn
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
