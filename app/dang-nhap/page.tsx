import Link from "next/link";
import LoginPanel, { type LoginTab } from "@/components/LoginPanel";
import { GOOGLE_USERNAME_PREFIX, googleConfigured } from "@/lib/googleAuth";
import { currentStudent } from "@/lib/studentAuth";
import { studentLogout } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Đăng nhập", robots: { index: false, follow: false } };

const GOOGLE_ERRORS: Record<string, string> = {
  "google-huy": "Em đã hủy đăng nhập bằng Google.",
  "google-loi": "Đăng nhập bằng Google chưa thành công. Em thử lại nhé.",
  "google-chua-cai": "Đăng nhập bằng Google chưa được cài đặt trên web này. Em dùng tài khoản của web nhé.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ vai?: string; next?: string; loi?: string }>;
}) {
  const { vai, next, loi } = await searchParams;
  const tab: LoginTab = vai === "chuyen-vien" || vai === "dang-ky" ? vai : "dang-nhap";
  const student = await currentStudent();

  return (
    <section className="section login-section">
      <div className="container login-shell">
        <h1>Đăng nhập</h1>
        {student && (
          <div className="survey-card result-note login-current">
            <p>
              Em đang đăng nhập{" "}
              {student.username.startsWith(GOOGLE_USERNAME_PREFIX) ? (
                "bằng Google"
              ) : (
                <>
                  với tài khoản <strong>{student.username}</strong>
                </>
              )}
              , biệt danh {student.nickname}.{" "}
              <Link href="/tai-khoan">Xem tài khoản của em</Link>
            </p>
            <form action={studentLogout}>
              <button type="submit" className="link-button">
                Đăng xuất
              </button>
            </form>
          </div>
        )}
        {loi && GOOGLE_ERRORS[loi] && (
          <p className="survey-missing login-error" role="alert">
            {GOOGLE_ERRORS[loi]}
          </p>
        )}
        <LoginPanel initialTab={tab} next={next} google={googleConfigured()} />
      </div>
    </section>
  );
}
