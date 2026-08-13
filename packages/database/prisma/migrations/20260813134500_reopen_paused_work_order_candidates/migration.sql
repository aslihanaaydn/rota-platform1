UPDATE rota_work_order_candidates AS candidate
SET
  status = 'pending',
  "respondedAt" = NULL,
  "updatedAt" = NOW()
FROM rota_work_orders AS work_order
WHERE candidate."workOrderId" = work_order.id
  AND work_order.status = 'paused'
  AND candidate.status IN ('accepted', 'expired');
