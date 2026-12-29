// Hồ sơ còn thiếu gì, dùng chung cho server (xếp thứ tự gợi ý) và giao diện (nhắc nhở)
export const TOTAL = 7;
export function gaps(p, photos) {
  const o = [], add = (k, t) => o.push([k, t]);
  if (photos < 2) add('anh', photos ? 'Thêm một ảnh nữa' : 'Thêm ảnh của bạn');
  if (!p.bio?.trim()) add('bio', 'Viết vài câu về mình');
  if (!p.answer?.trim()) add('answer', 'Hoàn thành câu gợi ý');
  if ((p.free?.length || 0) < 2) add('free', 'Chọn buổi hay rảnh');
  if (!p.spots?.length) add('spots', 'Chọn chỗ hay ngồi');
  if ((p.hobbies?.length || 0) < 3) add('hobbies', 'Chọn 3 sở thích');
  if ((p.subjects?.length || 0) < 2) add('subq', 'Thêm môn đang học');
  return o;
}
export const percent = list => Math.round((TOTAL - list.length) / TOTAL * 100);
