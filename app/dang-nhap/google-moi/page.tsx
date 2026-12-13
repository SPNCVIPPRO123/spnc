import Link from "next/link";
import { cookies } from "next/headers";
import GoogleNewAccountForm from "@/components/GoogleNewAccountForm";
import { PENDING_COOKIE, readPending } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tạo tài khoản bằng Google", robots: { index: false, follow: false } };

export default async function GoogleNewAccountPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const valid = readPending((await cookies()).get(PENDING_COOKIE)?.value) !== null;

  return (
    <section className="section login-section">
      <div className="container login-shell">
        <h1>Chọn biệt danh</h1>
        <div className="survey-card login-card">
          {valid ? (
            <>
              <p className="survey-muted">
                Gmail này chưa có tài khoản trên web. Em chỉ cần chọn một biệt danh là xong, <strong>không cần</strong>{" "}
                mật khẩu: lần sau bấm “Đăng nhập bằng Google” là vào được. Web không lấy email, tên hay ảnh Google của
                em, và chuyên viên chỉ thấy biệt danh.
              </p>
              <GoogleNewAccountForm next={next} />
              <p className="survey-muted small">
                Em đã có tài khoản rồi? <Link href="/dang-nhap">Đăng nhập bằng tài khoản cũ</Link>, rồi bấm “Liên kết
                Gmail” ở trang Tài khoản.
              </p>
            </>
          ) : (
            <p>
              Phiên đăng nhập Google đã hết hạn. Em quay lại <Link href="/dang-nhap">trang Đăng nhập</Link> và bấm
              “Đăng nhập bằng Google” nhé.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
