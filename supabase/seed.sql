-- Crystal People (Lite): seed users. Safe to commit (placeholders only).
-- Replace the three PASSWORD placeholders with your own passwords ONLY inside
-- the Supabase SQL Editor. Never save real passwords in a project file.
-- Passwords are hashed by the database (bcrypt via pgcrypto) before storing.
-- Run schema.sql first, then run this file once.

insert into public.users (username, password_hash, name, role, manager_id) values
('m', extensions.crypt('PASSWORD_MANAGER_1', extensions.gen_salt('bf')), 'Manager One', 'manager', null),
('m2', extensions.crypt('PASSWORD_MANAGER_2', extensions.gen_salt('bf')), 'Manager Two', 'manager', null);

insert into public.users (username, password_hash, name, role, manager_id)
select
  'e' || lpad(n::text, 2, '0'),
  extensions.crypt('PASSWORD_EMPLOYEE', extensions.gen_salt('bf')),
  'Employee ' || n, 'employee',
  (select id from public.users where username = 'm')
from generate_series(1, 20) as n;
