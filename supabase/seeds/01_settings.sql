-- System settings (safe for every environment). Values are SRS 13.2 proposals, editable by admins.
insert into public.app_settings (key, value, description) values
  ('deposit_rate', '0.05', 'Tỷ lệ cọc trên giá xe (FR-40), đề xuất 5%'),
  ('hold_minutes', '15', 'Thời gian giữ chỗ khi thanh toán, phút (FR-41)'),
  ('chat_max_message_chars', '1000', 'Độ dài tối đa một tin nhắn chat (FR-63), chốt ở GĐ5'),
  ('chat_bot_requests_per_hour', '20', 'Số câu hỏi chatbot mỗi giờ mỗi người (FR-63), chốt ở GĐ5'),
  ('display_currencies', '["USD","EUR"]', 'Ngoại tệ hiển thị tham khảo (FR-72)')
on conflict (key) do nothing;
