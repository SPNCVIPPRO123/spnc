"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/lib/db";
import { appointmentIdsOf } from "@/lib/bookingData";
import { intakeIdsOf } from "@/lib/intakeData";
import { removeAppointmentsLater, removeStudentLater, resyncAllLater, syncLater, syncStudentLater } from "@/lib/sheetSync";
import { clientIp, isLoginBlocked, recordLoginFailure } from "@/lib/loginLimit";
import {
  COOKIE_NAME,
  COOKIE_PATH,
  checkPassword,
  clearStaffCookie,
  createSessionValue,
  isStaffConfigured,
} from "@/lib/staffAuth";
import {
  NICKNAME_MAX,
  NICKNAME_MIN,
  STUDENT_PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  cleanNickname,
  cleanUsername,
  createStudent,
  currentStudent,
  deleteStudent,
  endSession,
  findStudent,
  ownSubmissions,
  startSession,
} from "@/lib/studentAuth";

export type FormState = { error?: string };

const TOO_MANY = "Bạn đã nhập sai quá nhiều lần. Hãy thử lại sau 15 phút.";
const NO_DB = "Trang web chưa được kết nối cơ sở dữ liệu.";

// trang chuyển tới sau khi đăng nhập, chỉ nhận link nội bộ
function nextPath(form: FormData): string {
  const next = form.get("next");
  // chỉ đường dẫn trong web (có thể kèm ?a=b đơn giản), ko cho //trang-khac
  return typeof next === "string" && /^\/(?!\/)[\w\-/]*(\?[\w\-=&]*)?$/.test(next) ? next : "/tai-khoan";
}

export async function staffLogin(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isStaffConfigured()) return { error: "Khu vực chuyên viên chưa được cài đặt xong. Em nhờ người quản lý web kiểm tra giúp nhé." };
  const key = `cv:${await clientIp()}`;
  if (isLoginBlocked(key)) return { error: TOO_MANY };

  const input = form.get("password");
  if (typeof input !== "string" || !checkPassword(input)) {
    recordLoginFailure(key);
    return { error: "Mật khẩu chưa đúng." };
  }

  const { value, expires } = createSessionValue();
  (await cookies()).set(COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: COOKIE_PATH,
    expires,
  });
  redirect("/chuyen-vien");
}

export async function studentLogin(_prev: FormState, form: FormData): Promise<FormState> {
  if (!hasDatabase()) return { error: NO_DB };
  // cả lớp có thể chung 1 IP trường nên đếm lần sai theo IP + tk
  // ko check định dạng ở đây vì tk tạo trước khi có ô "Tài khoản" dùng biệt danh có dấu làm username
  const raw = form.get("username");
  const username = typeof raw === "string" && raw.trim().length > 0 && raw.length <= 60 ? raw.trim() : null;
  const key = `hs:${await clientIp()}:${username?.toLowerCase()}`;
  if (isLoginBlocked(key)) return { error: TOO_MANY };

  const password = form.get("password");
  const student = username && typeof password === "string" ? await findStudent(username, password) : null;
  if (!student) {
    recordLoginFailure(key);
    return { error: "Tài khoản hoặc mật khẩu chưa đúng." };
  }
  await startSession(student.id);
  redirect(nextPath(form));
}

export async function studentRegister(_prev: FormState, form: FormData): Promise<FormState> {
  if (!hasDatabase()) return { error: NO_DB };
  const key = `dk:${await clientIp()}`;
  // tối đa 40 tk mới / 15 phút / IP (đủ cho 1 lớp dùng chung mạng trường)
  if (isLoginBlocked(key, 40)) return { error: "Có quá nhiều tài khoản vừa được tạo từ mạng này. Hãy thử lại sau 15 phút." };

  const username = cleanUsername(form.get("username"));
  if (!username)
    return {
      error: `Tài khoản cần dài ${USERNAME_MIN}–${USERNAME_MAX} ký tự, viết liền, không dấu, chỉ dùng chữ, số và dấu _ . -`,
    };
  const nickname = cleanNickname(form.get("nickname"));
  if (!nickname)
    return {
      error: `Biệt danh cần dài ${NICKNAME_MIN}–${NICKNAME_MAX} ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu _ . -`,
    };
  const password = form.get("password");
  if (typeof password !== "string" || password.length < STUDENT_PASSWORD_MIN || password.length > 200)
    return { error: `Mật khẩu cần có ít nhất ${STUDENT_PASSWORD_MIN} ký tự.` };
  if (password !== form.get("password2")) return { error: "Hai lần nhập mật khẩu chưa giống nhau." };

  // đếm mọi lần tạo tk để 1 máy ko tạo hàng loạt
  recordLoginFailure(key);
  const student = await createStudent(username, nickname, password);
  if (student === "taken") return { error: "Tài khoản này đã có người dùng. Em chọn tên tài khoản khác nhé." };
  await startSession(student.id);
  syncStudentLater(student.id); // thêm 1 dòng ở trang "Tài khoản" của Excel online (chỉ biệt danh)
  redirect(nextPath(form));
}

export async function studentLogout() {
  await endSession();
  redirect("/dang-nhap");
}

// nút Đăng xuất trên menu: thoát cả tk HS lẫn khu CV (máy trường dùng chung)
export async function logoutEverywhere() {
  await endSession();
  await clearStaffCookie();
  redirect("/dang-nhap");
}

export async function deleteAccount() {
  const student = await currentStudent();
  if (student) {
    // lịch hẹn bị xóa theo tài khoản, phiếu khảo sát thì giữ nhưng ko còn biệt danh
    // -> sửa luôn trên Excel online (chạy sau khi đã xóa xong)
    const [appointmentIds, submissions, intakeIds] = await Promise.all([
      appointmentIdsOf(student.id),
      ownSubmissions(student.id),
      intakeIdsOf(student.id),
    ]);
    await deleteStudent(student.id);
    removeStudentLater(student.id, intakeIds);
    if (submissions.length > 5) resyncAllLater(); // nhiều phiếu thì ghi lại toàn bộ 1 lần cho nhanh
    else {
      removeAppointmentsLater(appointmentIds);
      for (const s of submissions) syncLater(s.id);
    }
  }
  redirect("/dang-nhap");
}
