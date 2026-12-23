-- Mỗi lệnh rút chỉ có tối đa một dòng giữ tiền (WITHDRAWAL) và một dòng hoàn tiền (WITHDRAWAL_REFUND).
-- Ràng buộc này giúp ghi sổ cái nhiều lần không trừ tiền trùng.
CREATE UNIQUE INDEX "WalletTransaction_withdrawalId_type_key" ON "WalletTransaction"("withdrawalId", "type");
