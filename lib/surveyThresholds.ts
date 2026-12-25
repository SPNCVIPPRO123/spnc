// ngưỡng điểm của phiếu 10 trụ cột, gom hết vào đây cho dễ sửa
// cô Vân Anh chưa duyệt mấy số này, cô duyệt xong thì chỉ cần đổi ở file này
// (kết quả của HS, trang CV, file Excel đều đọc từ đây)
//
// điểm mỗi trụ cột: 0–100, càng cao càng cần quan tâm

export const THRESHOLDS = {
  // từ mức này trở lên là vàng (nên để ý), dưới mức này là xanh (đang ổn)
  warn: 40,

  // từ mức này trở lên là đỏ (cần được quan tâm, mời gặp CV, ko đưa mẹo tự làm)
  red: 70,

  // trụ cột nào cần ngưỡng đỏ riêng thì ghi ở đây
  // B (cảm xúc) đỏ từ 50 = trung bình từ "Thỉnh thoảng" trở lên
  redFor: { B: 50 } as Record<string, number>,

  // câu B9 (nghĩ chết đi thì tốt hơn / làm đau bản thân): chọn từ mức này trở lên là có nguy cơ
  // 2 = "Hiếm khi"
  b9Risk: 2,
};
