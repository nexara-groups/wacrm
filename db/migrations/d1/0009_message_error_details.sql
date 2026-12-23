-- Persist Meta delivery failure details on inbox messages.
alter table messages add column error_code text;
alter table messages add column error_message text;
