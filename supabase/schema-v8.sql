-- Phase 6 (#29): least-privilege defaults for the built-in roles.
-- Every role gets an explicit, documented set of screens and actions instead of "everything".
-- Sensitive-field access, delete/restore, approval/posting, bulk export and sharing are explicit
-- grants. The owner role stays untouched (is_owner bypasses the matrix).
-- Every change is written to pk_audit.

alter table pk_roles add column if not exists description text;

create or replace function pk_grant_set(p_role text, p_screens text[], p_actions text[])
returns integer language plpgsql security definer set search_path = public as $$
declare s text; a text; n integer := 0;
begin
  foreach s in array p_screens loop
    foreach a in array p_actions loop
      insert into pk_role_perms(role_id, screen, action) values (p_role, s, a)
      on conflict (role_id, screen, action) do nothing;
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

revoke all on function pk_grant_set from public, anon, authenticated;

create or replace function pk_reset_role_defaults()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  care text[] := array['children','families','attendance','appointments','care','observations','assessments',
                        'supervision','workshops','training','rooms','services','subscriptions','departure','contacts','reports'];
  finance text[] := array['accounts','accounts/config','accounts/dues','accounts/ledger','accounts/payment','accounts/receipt',
                          'accounts/reports','accounting/chart','accounting/entries','accounting/journal','accounting/opening',
                          'accounting/general-ledger','accounting/trial-balance','accounting/balance-sheet','accounting/income-statement',
                          'accounting/cash-movement','accounting/collections','accounting/weekly-collections',
                          'accounting/party-balances','accounting/treasury-search','periods'];
  read_only text[] := array['view','print'];
  write_ops text[] := array['view','print','save','edit','attach','history','share'];
  full_ops text[] := array['view','print','save','edit','attach','history','share','review','unreview','delete','export'];
  finance_ops text[] := array['view','print','save','edit','delete','attach','history','share','review','unreview',
                              'approve','unapprove','cancel','lock','export','export_pdf'];
begin
  -- auth.uid() is null only for server-side roles (service_role / postgres), never for a client JWT
  if not (pk_is_owner() or auth.uid() is null) then raise exception 'forbidden'; end if;

  update pk_roles set description = case id
    when 'owner' then 'المالك: كل الصلاحيات على كل الفروع، ولا يمكن تقييده من المصفوفة.'
    when 'branch_manager' then 'مدير الفرع: تشغيل الفرع كاملاً (الأطفال، الأسر، الحضور، الجلسات، الاشتراكات) داخل فروعه فقط، ومشاهدة المالية بدون ترحيل أو إلغاء، وبدون إدارة مستخدمين أو إعدادات مركزية.'
    when 'accountant' then 'المحاسب: كل عمليات المالية والمحاسبة (سندات، قيود، ترحيل، إقفال، تصدير) على فروعه، ومشاهدة بيانات الأطفال والأسر بدون بيانات حساسة، وبدون تعديل تشغيلي.'
    when 'reception' then 'الاستقبال: تسجيل الأطفال والأسر والمواعيد والحضور والاشتراكات وبيانات التواصل، وسندات القبض، بدون حذف أو ترحيل أو تقارير مالية.'
    when 'specialist' then 'أخصائي الجلسات: الحضور والملاحظات والجلسات والتقييمات، ومشاهدة ملف الطفل وبياناته الحساسة، بدون مالية أو حذف.'
    when 'supervisor' then 'إشراف فني: مشاهدة ومراجعة شاشات الرعاية والجلسات بدون تعديل أو حذف، وبدون مالية.'
    when 'viewer' then 'مطلع: مشاهدة وطباعة شاشات الرعاية فقط، بدون بيانات حساسة أو تصدير أو أي تعديل.'
    else description end
  where id in ('owner','branch_manager','accountant','reception','specialist','supervisor','viewer');

  delete from pk_role_perms where role_id in ('branch_manager','accountant','reception','specialist','supervisor','viewer');

  -- مدير الفرع: تشغيل الرعاية كاملاً + بيانات حساسة + مالية للعرض فقط + موظفين بلا رواتب
  perform pk_grant_set('branch_manager', care, full_ops);
  perform pk_grant_set('branch_manager', array['children','families','attendance','care','observations'], array['sensitive']);
  perform pk_grant_set('branch_manager', finance, array['view','print','export']);
  perform pk_grant_set('branch_manager', array['staff','personnel/leaves','personnel/advances'], write_ops);
  perform pk_grant_set('branch_manager', array['staff/payroll','devices','audit'], read_only);

  -- المحاسب: المالية كاملة، وباقي الشاشات للعرض فقط وبدون بيانات حساسة
  perform pk_grant_set('accountant', finance, finance_ops);
  perform pk_grant_set('accountant', care, read_only);
  perform pk_grant_set('accountant', array['staff','staff/payroll','personnel/leaves','personnel/advances'], read_only);

  -- الاستقبال
  perform pk_grant_set('reception', array['children','families','appointments','attendance','subscriptions','services','contacts','departure'], write_ops);
  perform pk_grant_set('reception', array['children','families'], array['sensitive']);
  perform pk_grant_set('reception', array['accounts/receipt','accounts/dues'], array['view','print','save','attach','history']);

  -- أخصائي الجلسات
  perform pk_grant_set('specialist', array['attendance','observations','care','assessments','appointments','supervision'], write_ops);
  perform pk_grant_set('specialist', array['children','families'], array['view','print','sensitive']);

  -- إشراف فني: مشاهدة ومراجعة فقط
  perform pk_grant_set('supervisor', care, array['view','print','review','unreview']);

  -- مطلع: مشاهدة وطباعة فقط
  perform pk_grant_set('viewer', care, read_only);

  insert into pk_audit(user_id, branch_id, screen, action, detail)
  values (auth.uid(), null, 'security', 'permission_defaults',
          jsonb_build_object('roles', jsonb_build_array('branch_manager','accountant','reception','specialist','supervisor','viewer')));
  return (select jsonb_object_agg(role_id, c) from (select role_id, count(*) c from pk_role_perms group by role_id) t);
end $$;

revoke all on function pk_reset_role_defaults from public, anon;
grant execute on function pk_reset_role_defaults to authenticated;
