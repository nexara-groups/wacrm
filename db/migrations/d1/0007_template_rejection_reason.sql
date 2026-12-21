-- Persist Meta's template rejection reason for REJECTED cards.
alter table message_templates add column rejection_reason text;
