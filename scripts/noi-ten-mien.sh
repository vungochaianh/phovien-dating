#!/usr/bin/env bash
# Nối tên miền vào Cloudflare Tunnel có sẵn. Chạy trên máy chủ: sudo bash noi-ten-mien.sh phovien.vn
# Tunnel dùng chung với nhiều web khác: sao lưu, kiểm tra rồi mới khởi động lại; hỏng thì trả lại bản cũ.
set -euo pipefail
C=/etc/cloudflared/config.yml; H=${1:?Thiếu tên miền}; N=$(mktemp)
if grep -q "hostname: $H\$" "$C"; then echo "Đã nối rồi, không sửa gì."; exit 0; fi
awk -v h="$H" '/^  - service: http_status:404/ && !x {print "  # === Phố Viên ==="; print "  - hostname: " h; print "    service: http://localhost:4180"; x=1} {print} END {exit !x}' "$C" > "$N"
cloudflared tunnel --config "$N" ingress validate
B="$C.bak.phovien-$(date +%Y%m%d-%H%M%S)"; cp -p "$C" "$B"; cat "$N" > "$C"; rm -f "$N"
systemctl restart cloudflared || true; sleep 5
if ! systemctl is-active --quiet cloudflared; then cat "$B" > "$C"; systemctl restart cloudflared; echo "Lỗi: đã trả lại cấu hình cũ."; exit 1; fi
echo "Xong. Bản cũ lưu ở $B"
