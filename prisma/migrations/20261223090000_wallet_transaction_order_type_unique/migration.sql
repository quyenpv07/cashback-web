-- Mỗi đơn chỉ có tối đa một dòng hoàn tiền và một dòng đảo hoàn tiền.
-- Ràng buộc này giúp ghi sổ cái nhiều lần (đồng bộ lại, chạy lại action) không cộng/trừ tiền trùng.
CREATE UNIQUE INDEX "WalletTransaction_orderId_type_key" ON "WalletTransaction"("orderId", "type");
