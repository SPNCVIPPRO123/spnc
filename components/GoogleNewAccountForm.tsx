"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { googleRegister, type FormState } from "@/app/dang-nhap/actions";

export default function GoogleNewAccountForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(googleRegister, {});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(() => action(form));
  }
  return (
    <form onSubmit={onSubmit} className="login-form">
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="gg-nickname">Biệt danh của em, chuyên viên sẽ gọi em bằng tên này</label>
      <input
        id="gg-nickname"
        name="nickname"
        className="survey-text"
        autoComplete="nickname"
        minLength={2}
        maxLength={30}
        placeholder="Ví dụ: Mèo Mướp"
        required
        autoFocus
      />
      {state.error && (
        <p className="survey-missing" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang tạo…" : "Tạo tài khoản"}
      </button>
    </form>
  );
}
