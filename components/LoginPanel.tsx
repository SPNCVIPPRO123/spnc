"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { GraduationCap, LockKeyhole, UserRound } from "lucide-react";
import GoogleIcon from "@/components/GoogleIcon";
import PasswordInput from "@/components/PasswordInput";
import { staffLogin, studentLogin, studentRegister, type FormState } from "@/app/dang-nhap/actions";

export type LoginTab = "dang-nhap" | "dang-ky" | "chuyen-vien";

const TABS: { id: LoginTab; label: string; icon: typeof UserRound }[] = [
  { id: "dang-nhap", label: "Học sinh", icon: UserRound },
  { id: "dang-ky", label: "Tạo tài khoản", icon: GraduationCap },
  { id: "chuyen-vien", label: "Chuyên viên", icon: LockKeyhole },
];

export default function LoginPanel({
  initialTab,
  next,
  google = false,
}: {
  initialTab: LoginTab;
  next?: string;
  google?: boolean;
}) {
  const [tab, setTab] = useState<LoginTab>(initialTab);

  return (
    <div className="survey-card login-card">
      <div className="login-tabs" role="tablist" aria-label="Chọn cách đăng nhập">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`login-tab ${tab === id ? "is-active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={17} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      {tab === "dang-nhap" && (
        <>
          {google && <GoogleButton next={next} />}
          <StudentLoginForm next={next} onRegister={() => setTab("dang-ky")} />
        </>
      )}
      {tab === "dang-ky" && (
        <>
          {google && <GoogleButton next={next} />}
          <StudentRegisterForm next={next} google={google} />
        </>
      )}
      {tab === "chuyen-vien" && <StaffLoginForm />}
    </div>
  );
}

// Đăng nhập hoặc tạo tài khoản bằng Google: thẻ <a> thường để trình duyệt chuyển hẳn sang trang của Google.
function GoogleButton({ next }: { next?: string }) {
  const href = `/api/dang-nhap-google${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  return (
    <div className="login-google">
      <a className="btn btn-google" href={href}>
        <GoogleIcon /> Đăng nhập bằng Google
      </a>
      <p className="survey-muted small">Không cần nhớ mật khẩu. Web không lấy email, tên hay ảnh Google của em.</p>
      <p className="login-or">
        <span>hoặc dùng tài khoản của web</span>
      </p>
    </div>
  );
}

// Gửi form mà không để React tự xóa các ô đã nhập, để khi báo lỗi em chỉ cần sửa chỗ sai.
function useLoginAction(fn: (prev: FormState, form: FormData) => Promise<FormState>) {
  const [state, action, pending] = useActionState<FormState, FormData>(fn, {});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(() => action(form));
  }
  return { state, pending, onSubmit };
}

function ErrorText({ state }: { state: FormState }) {
  return state.error ? (
    <p className="survey-missing" role="alert">
      {state.error}
    </p>
  ) : null;
}

function StudentLoginForm({ next, onRegister }: { next?: string; onRegister: () => void }) {
  const { state, pending, onSubmit } = useLoginAction(studentLogin);
  return (
    <form onSubmit={onSubmit} className="login-form">
      <p className="survey-muted">Đăng nhập để xem lại kết quả khảo sát, viết nhật ký và đặt lịch hẹn của em.</p>
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="hs-username">Tài khoản</label>
      <input
        id="hs-username"
        name="username"
        className="survey-text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
      <label htmlFor="hs-password">Mật khẩu</label>
      <PasswordInput id="hs-password" name="password" autoComplete="current-password" />
      <ErrorText state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang kiểm tra…" : "Đăng nhập"}
      </button>
      <p className="survey-muted small">
        Chưa có tài khoản?{" "}
        <button type="button" className="link-button" onClick={onRegister}>
          Tạo tài khoản
        </button>
      </p>
    </form>
  );
}

function StudentRegisterForm({ next, google }: { next?: string; google?: boolean }) {
  const { state, pending, onSubmit } = useLoginAction(studentRegister);
  return (
    <form onSubmit={onSubmit} className="login-form">
      <p className="survey-muted">
        Có tài khoản, em lưu được kết quả khảo sát, viết nhật ký cảm xúc và đặt lịch gặp chuyên viên. Em{" "}
        <strong>không cần</strong> dùng tên thật đâu. Chuyên viên chỉ thấy <strong>biệt danh</strong> của em, không thấy
        tên tài khoản hay mật khẩu.
      </p>
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="dk-username">Tài khoản để đăng nhập</label>
      <input
        id="dk-username"
        name="username"
        className="survey-text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        minLength={3}
        maxLength={30}
        pattern="[A-Za-z0-9_.\-]+"
        title="Viết liền, không dấu, chỉ dùng chữ, số và dấu _ . -"
        placeholder="Ví dụ: meomuop2009"
        required
      />
      <label htmlFor="dk-nickname">Biệt danh của em, chuyên viên sẽ gọi em bằng tên này</label>
      <input
        id="dk-nickname"
        name="nickname"
        className="survey-text"
        autoComplete="nickname"
        minLength={2}
        maxLength={30}
        placeholder="Ví dụ: Mèo Mướp"
        required
      />
      <label htmlFor="dk-password">Mật khẩu, dài ít nhất 8 ký tự</label>
      <PasswordInput id="dk-password" name="password" autoComplete="new-password" minLength={8} />
      <label htmlFor="dk-password2">Nhập lại mật khẩu</label>
      <PasswordInput id="dk-password2" name="password2" autoComplete="new-password" minLength={8} />
      <ErrorText state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang tạo…" : "Tạo tài khoản"}
      </button>
      <p className="survey-muted small">
        {google
          ? "Web không hỏi email hay số điện thoại. Để lấy lại tài khoản khi quên mật khẩu, em vào trang Tài khoản và bấm “Liên kết Gmail”."
          : "Web không hỏi email hay số điện thoại, nên nếu quên mật khẩu thì không lấy lại được. Em hãy ghi nhớ cẩn thận nhé."}
      </p>
    </form>
  );
}

function StaffLoginForm() {
  const { state, pending, onSubmit } = useLoginAction(staffLogin);
  return (
    <form onSubmit={onSubmit} className="login-form">
      <p className="survey-muted">Dành cho chuyên viên tư vấn tâm lý của trường, để xem phiếu khảo sát của học sinh.</p>
      <label htmlFor="cv-password">Mật khẩu chuyên viên</label>
      <PasswordInput id="cv-password" name="password" autoComplete="current-password" />
      <ErrorText state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang kiểm tra…" : "Đăng nhập"}
      </button>
    </form>
  );
}
