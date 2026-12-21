-- Broadcast audience exclusions for contacts who opted out of campaigns.
alter table contacts add column opted_out integer not null default 0;
