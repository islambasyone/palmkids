# خطة تطوير PalmKids (يوم الفرع)

الأساس: نسخة طبق الأصل من التطبيق الأول في `original/` (مطابقة بالبكسل للأصل). كل مرحلة تتضاف فوقها بدون ما يتغير الشكل إلا بموافقة.

## الحالة الآن (ملخص سريع)

**شغال على النسخة الحية** (https://islambasyone.github.io/palmkids/): التطبيق كامل الشاشات على قاعدة Supabase حقيقية، 5 فروع ببيانات تجريبية مستقلة، تسجيل دخول وأدوار (مالك، مدير فرع، محاسب، استقبال، أخصائي، إشراف، مطلع)، صلاحيات لكل شاشة وفعل وفرع، سندات القبض والصرف بنوع رقمي (32/33) وترقيم منفصل، سجل رقابة، مرفقات على التخزين، تصدير Excel، نسخة احتياطية JSON، واستعادة كلمة المرور (محتاجة مزوّد بريد).

**قاعدة البيانات:** `pk_branch_docs` (المصدر)، `pk_children` + `pk_children_view` (بإخفاء الحقول الحساسة)، `pk_child_events`، `pk_employees` + `pk_employees_view`، `pk_vouchers`، ودوال قراءة بالشكل نفسه (`pk_read_children`/`pk_read_child_events`/`pk_read_employees`/`pk_read_vouchers`)، `pk_documents` + bucket `pk-documents`، `pk_roles`/`pk_role_perms`/`pk_overrides`/`pk_members`، `pk_audit`، و`pk_split_check()` + `pk_split_fidelity()` لفحص تطابق المستند مع الجداول (حالياً 0 اختلاف).

**مفتوح:** #27 المرحلة ب (توليد المستندات على السيرفر بمحرك نص حقيقي)، #22 تحويل الشاشات تقرأ من `pk_read_*` بدل المستند ثم تقييد قراءة المستند نفسه، #20 مزوّد بريد لاستعادة كلمة المرور. **مقترح لم يُنفذ:** Service Worker عشان التطبيق يفتح بدون إنترنت.

## مراجعة الوضع الأصلي (قبل التطوير)
- تطبيق ويب عربي RTL، كله على جهاز المستخدم، بدون سيرفر. ~6,300 سطر JS في 13 ملف + 13 ملف CSS.
- الحالة كلها في `sessionStorage` بمفتاح `palmkids.workspace.review.v1`: تضيع بقفل التبويب، ومش مشتركة بين الموظفين أو الأجهزة.
- الشاشات الرئيسية: يوم الفرع (الأطفال داخل الفرع الآن، الوصول السريع، برنامج اليوم، حركة آخر 7 أيام، أقسام الفرع، سجل الحركة، البحث السريع، كشف الموجودين).
- الوحدات: الأطفال (رعاية نهارية/إقامة داخلية، حالات: داخل/خارج/خارج بإذن/منتهية)، العمليات (الإقامة وتسليم الوردية، الخدمات، الاشتراكات، المواعيد، التقييمات، التدريب، الورش، الإشراف، الأسر، التقارير، الغرف)، المالية (سند قبض/صرف، دفتر السندات، المستحقات)، المحاسبة (دليل الحسابات، قيود، أستاذ، ميزان مراجعة، مركز مالي)، الموظفون والفريق (ملفات، أجهزة حضور، صلاحيات، سجل رقابة، إعدادات)، المركز (متابعة يومية، دليل قواعد الفروع، مؤشرات)، جهات الاتصال، المرفقات (حد 8MB للملف و32MB للإجمالي)، أدوات المستندات (طباعة/تصدير)، بوابة.

## المراحل
0. **الأساس** (تم): ريبو منظم، نشر تلقائي، اختبار مقارنة صور مع الأصل، مسار للتراجع. 
1. **تخزين دائم** (تم، في `app/`): استبدال `sessionStorage` بطبقة تخزين واحدة (localStorage أولاً كنسخة احتياطية محلية)، تصدير/استيراد نسخة احتياطية JSON. الشكل لا يتغير.
2. **قاعدة بيانات Supabase** (تم الأساس، في `v2/`): جداول للفروع والأطفال والحركة والاشتراكات والسندات والقيود والموظفين والمرفقات، مع RLS لكل فرع. الواجهة تقرأ وتكتب عبر نفس الطبقة من المرحلة 1.
3. **الحسابات والصلاحيات** (تم، في `v2/`): تسجيل دخول للموظفين، ربط الصلاحيات الموجودة في الواجهة (مشرف/استقبال/أخصائي) بصلاحيات فعلية في القاعدة، وسجل رقابة حقيقي.
4. **المرفقات** (جاري، في `v2/`): رفع الملفات إلى Supabase Storage بدل الذاكرة.
5. **المحاسبة والمالية** (تم التحقق منه على النسخة الحية): ترحيل السندات للقيود، التأكد من توازن الميزان، تقارير وطباعة PDF.
6. **جودة وسرعة**: دعم المتصفحات القديمة وشبكة بطيئة، أخطاء واضحة بالعربي، تقسيم الملفات، وصول (accessibility).
7. **الإطلاق**: بيانات تجريبية ثم حقيقية، نسخ احتياطي دوري، تدريب الموظفين.

## القواعد
- مرحلة واحدة في المرة، بمراجعة المستخدم بعد كل واحدة.
- كل مشكلة تتفتح لها Issue وتتحل فيه.
- لا حذف للأصل في `original/`.
- التوثيق والنقاش في Discussions.

## قرارات تحتاج المستخدم
- كم فرع وكم موظف تقريباً؟ (للتأكد إن الباقة المجانية في Supabase تكفي).
- من يشوف إيه (صلاحيات كل دور).
- هل البيانات حقيقية (أطفال حقيقيين)؟ لو نعم، لازم نسخ احتياطي ودومين ثابت قبل الإطلاق.
- **استعادة كلمة المرور (#20):** محتاجة مزوّد بريد (Resend أو Brevo، باقة مجانية) بحساب صاحب المكان — لحد ما يتوفر، الرابط بيتولد لكن الإيميل مش بيتبعت.
- **التطبيق بدون إنترنت:** حالياً لو النت قطع قبل ما الصفحة تفتح، المتصفح بيعرض صفحته بدل التطبيق. الحل Service Worker يخلي آخر نسخة تفتح وتشتغل من الجهاز. قرار إضافي: يتعمل ولا لأ.
- **توليد المستندات على السيرفر (#27 المرحلة ب):** محتاج استضافة تشغّل محرك نص عربي (Chromium في حاوية أو خدمة مستندات) — تكلفة شهرية. البديل الحالي مجاني لكن الملف صورة مش نص.
- **شاشة أسر مستقلة:** البيانات الحالية فيها ولي الأمر جوه ملف الطفل ولقاءات أسرية بس. لو عايز سجل أسرة كامل (ولي أمر، أخوات، عناوين)، ده موديول جديد.

## حالة المراحل
- المرحلة 0: تم. `original/` نسخة الأصل (لا تتعدل). `app/` هي نسخة التطوير، بنفس الشكل.
- المرحلة 1: تم. البيانات تُحفظ على الجهاز (localStorage، وتنتقل تلقائياً بيانات التبويب القديمة)، مع زر حفظ/استرجاع نسخة احتياطية JSON في "العرض > إعدادات المعاينة". طبقة التخزين في `app/store.js`. الشكل الأول مطابق للأصل بالبكسل.

- المرحلة 2 (الأساس): تم في `v2/`. تسجيل دخول، وبيانات كل فرع في قاعدة مشتركة مع نسخة محلية تشتغل بدون إنترنت، ومزامنة بإصدارات لمنع الكتابة فوق تعديل حد تاني. جداول الصلاحيات (`pk_roles`, `pk_role_perms`, `pk_members`, `pk_overrides`, `pk_audit`) والدالة `pk_can(فرع, شاشة, إجراء)` جاهزة، والقراءة والكتابة محمية بها (RLS). المخطط: `supabase/schema-v2.sql`. `original/` و`app/` شغالين كما هم.
  - حدود معروفة: البيانات لسه مخزنة كمستند لكل فرع، فالفصل بين الشاشات (مثلاً منع الاطلاع على المالية) يتطبق على مستوى الفرع في القاعدة، وعلى مستوى الشاشة في الواجهة بعد المرحلة 3. التفكيك لجداول حقيقية يتم وحدة وحدة في مراحل الوحدات. التفاصيل في Issues.
- المرحلة 3 (الحسابات والصلاحيات): تم في `v2/`. المخطط: `supabase/schema-v3.sql`.
  - الفروع من القاعدة (5 فروع تجريبية: النخيل، الياسمين، الزهور، الواحة، الندى)، تتضاف وتتعدل من شاشة الإدارة، مش ثابتة في الكود.
  - 49 شاشة و20 إجراء في القاعدة (`pk_screens`, `pk_actions`). الأدوار: مالك، مدير فرع، مشرف، استقبال، أخصائي، محاسب، مشاهدة.
  - الصلاحية = (شاشة، إجراء، فرع) في `pk_role_perms`، مع استثناء لكل موظف في `pk_overrides`. الدالتان `pk_has_view` و`pk_has_write` هما الحكم في القاعدة، والواجهة تخفي الأزرار بنفس القاعدة (فحص الواجهة مضروب في فحص القاعدة).
  - شاشة إدارة الصلاحيات فيها 4 تابات: الموظفون (تفعيل/إيقاف/إضافة دور لكل فرع/حذف)، الأدوار ومصفوفة الصلاحيات لكل شاشة، الفروع، سجل الرقابة. الملف `v2/admin.js`، والوصول من زر الإدارة أو `#security`.
  - الموظف الجديد يسجل بنفسه ويظهر «بانتظار التفعيل» لحد ما المالك يفعّله ويحدد له دوره وفرعه.
  - الاختبارات (5 حسابات: مالك، استقبال، محاسب، مشرف+مشاهدة، حساب جديد): الفروع الظاهرة لكل حساب صح، الاستقبال ممنوع من إجراءات الإدارة ومن حفظ فرع تاني، الحفظ القديم بيترفض كتعارض إصدارات، المالك ممنوع يعدل نفسه أو دور المالك، سجل الرقابة بيتكتب، وأزرار الحركة بتختفي لمن معنده صلاحية حفظ، وشاشة الصلاحيات التجريبية القديمة مقفولة لغير المالك.
  - حدود معروفة: البيانات لسه مستند لكل فرع (التفكيك لجداول حقيقية في مراحل الوحدات)، مفيش رابط استرجاع كلمة المرور، وتسجيل الدخول محتاج إنترنت. التفاصيل في Issues.
- المرحلة 4 (المرفقات) — جاري: المخطط `supabase/schema-v4.sql` اتنفذ.
  - Bucket خاص `pk-attachments` (8MB للملف، PDF/PNG/JPG) وسياسات RLS على `storage.objects` بتستخدم دالة جديدة `pk_can_action(فرع، شاشة، إجراء)`، فالإرفاق محتاج صلاحية «إرفاق» والتنزيل «تصدير» والحذف «حذف» على شاشة المرفقات في نفس الفرع.
  - الملفات بقت تترفع على الخادم وبياناتها تتحفظ في مستند الفرع (`modules.attachments-v1`)، والمعاينة والتنزيل برابط موقّع مؤقت. اختبرت: رفع ملف مثال، ظهوره بعد تحديث الصفحة، وحفظ المسار في القاعدة، ورفض الرفع بدون تسجيل دخول.
  - المتبقي: حذف الملف من التخزين عند حذف المرفق، وترحيل مرفقات النسخة القديمة، وسياسة المساحة لكل فرع.
- المرحلة 5 (المالية والمحاسبة) — تم التحقق على النسخة الحية (https://islambasyone.github.io/palmkids/v2/):
  - أنشأت سند قبض 200 ج.م على خزينة النخيل من شاشة السندات: اتحفظ برقم ق-0001، ظهر تلقائياً في دفتر القيود كسند قبض «مسجل»، والمستند اتزامن مع القاعدة (موجود في مستند فرع النخيل).
  - ميزان المراجعة والمركز المالي: فرق أول المدة 0.00 وفرق الحركة 0.00 وفرق الأرصدة 0.00، وفرق المركز المالي 0.00.
  - محرك القيود بيرفض الحفظ لو المدين ≠ الدائن، وبيمنع القيد في فترة مقفلة، والإلغاء بيتطلب سبب وبيتسجل في سجل الرقابة، وكل قيد مرتبط بصلاحية (journalPost / openingPost).
  - المتبقي: طباعة/تصدير PDF للسندات والتقارير، والتأكد من ترحيل الاشتراكات والاستحقاقات على حالات أكتر، ومراجعة التقارير المحاسبية بالأرقام الحقيقية.
  - **اتأكد على النسخة الحية كمان:** الترقيم بيكمل صح بعد تحديث الصفحة (سند قبض 1 ثم 2 ثم 3)، ومعاينة الطباعة بتطلع السند كامل (بالم كيدز · فرع النخيل، سند قبض · نوع 32 · رقم 3، البنود، الإجمالي، المبلغ بالحروف) مع اختيار A4 أو إيصال 80 مم، وزر الطباعة بينادي طباعة المتصفح (يعني حفظ PDF متاح).
  - **الفترات المحاسبية:** إنشاء فترة (من/إلى) وإقفالها شغال، وبعد الإقفال محاولة حفظ سند جديد في نفس الفترة بترفض برسالة «الفترة المحاسبية مقفلة»، والسند ما بيتحفظش.
  - **ترقيم المستندات على نسق PalmCore (بطلب المستخدم):** كل نوع حركة له كود رقمي مميز، وعمود رقم تسلسلي يزيد 1، 2، 3 بدون حروف.
    - الأكواد: 32 سند قبض، 33 سند صرف (مأخوذة من كود PalmCore: `TransTypes = 32` لسند القبض و33 لسند الصرف)، و34 قيد يومية، 35 قيد افتتاحي، 36 قيد إقفال، 37 استحقاق اشتراك (افتراضية وقابلة للتعديل من مكان واحد في `accounting.js` و`finance.js`).
    - الترقيم بقى رقم صحيح لكل نوع على حدة (سند قبض رقم 1، سند صرف رقم 1، قيد يومية رقم 1…)، ومفيش حروف ولا أصفار بادئة.
    - دفتر القيود بقى بأعمدة: المستند | النوع (الكود) | الرقم | التاريخ | البيان | المبلغ | الحالة، ورأس السند بيظهر «نوع 32 · رقم 1».
    - اتأكد على النسخة الحية: سند قبض 150 ج.م اتحفظ «نوع 32 · رقم 1» وسند صرف 60 ج.م «نوع 33 · رقم 1»، والاتنين ظهروا في دفتر القيود بالأكواد الصح.

## نموذج الصلاحيات (للمرحلة 3)
هدفه: دقة عالية لكل تفصيلة، ومرونة لعدد فروع غير ثابت (اليوم 5 فروع).
- **الفرع**: كيان في القاعدة (مش ثابت في الكود). الفروع تتضاف وتتعدل من الإعدادات.
- **الصلاحية** = (إجراء) على (مورد) داخل (نطاق). الإجراءات: عرض، إضافة، تعديل، حذف، اعتماد، طباعة/تصدير، إلغاء. الموارد: كل وحدة وكل حقل حساس (مثل المبلغ، الملاحظة الطبية، رقم الهاتف).
- **النطاق**: كل الفروع، فرع محدد، قائمة فروع، ملفاتي فقط، أو الأطفال المسندين لي.
- **الدور** = مجموعة صلاحيات جاهزة (مشرف، استقبال، أخصائي، محاسب، مدير فرع، مالك)، وتقدر تعدل أي دور أو تعمل دور جديد.
- **استثناء لكل موظف**: منح أو سحب صلاحية معينة لشخص بعينه، بتاريخ انتهاء اختياري.
- **التنفيذ**: جداول `roles`, `permissions`, `role_permissions`, `user_roles` (مع الفرع), `user_overrides`، وسياسات RLS تقرأ منها. الواجهة تخفي وتعطل بنفس القواعد، لكن الحماية الحقيقية في القاعدة.
- **سجل الرقابة**: كل إضافة وتعديل وحذف واعتماد يتسجل مع من وإمتى وقبل/بعد.

## النقاش لكل وحدة
لكل وحدة نقاش (Discussion) خاص بها في قسم Ideas: تعدل فيه المتطلبات وتفاصيل الصلاحيات قبل بناء مرحلتها. القائمة في النقاش رقم 1.

## مصفوفة الصلاحيات لكل شاشة (مقترح للمراجعة)
> كل بند هنا **مقترح**: تقبله أو تشيله من النقاش. ما طلبته أنت مكتوب أولاً.

**الفكرة**: لكل شاشة جدول صلاحيات، والدور (أو الموظف) يتمنح أي مجموعة من الإجراءات دي، ولكل فرع على حدة.

### الإجراءات اللي طلبتها
1. عرض
2. حفظ (إضافة جديد)
3. تعديل
4. حذف
5. طباعة
6. تصدير Excel
7. مراجعة
8. إلغاء المراجعة

### إجراءات قياسية مقترحة للإضافة
9. اعتماد / ترحيل (للسندات والقيود)، وإلغاء الاعتماد / فك الترحيل
10. إلغاء السجل (إلغاء بدل الحذف، مع سبب)
11. استيراد (من Excel/CSV)
12. تصدير PDF
13. إرفاق ملفات، وعرض المرفقات، وحذف المرفقات
14. عرض سجل التغييرات (من عدّل إيه وإمتى)
15. عرض الحقول الحساسة (المبالغ، الملاحظات الطبية، الهاتف، الهوية)
16. إسناد / نقل (إسناد طفل لأخصائي، نقل طفل لفرع)
17. قفل / فتح فترة مالية (منع التعديل على فترة سابقة)
18. استعادة المحذوف (سلة محذوفات)
19. مشاركة / إرسال (واتساب، بريد، رسالة)
20. إدارة الإعدادات والكتالوجات (للوحدات اللي لها إعدادات)

### حدود النطاق (لكل صلاحية)
كل الفروع، فرع/فروع محددة، ملفاتي فقط، الأطفال المسندين لي فقط، بتاريخ انتهاء اختياري.

### شكل المصفوفة (مثال: شاشة سند قبض)
| الدور | عرض | حفظ | تعديل | حذف | طباعة | Excel | مراجعة | إلغاء مراجعة | اعتماد | سجل التغييرات |
|---|---|---|---|---|---|---|---|---|---|---|
| استقبال | نعم | نعم | قبل المراجعة فقط | لا | نعم | لا | لا | لا | لا | لا |
| محاسب | نعم | نعم | نعم | لا | نعم | نعم | نعم | لا | لا | نعم |
| مدير فرع | نعم | نعم | نعم | بسبب | نعم | نعم | نعم | نعم | نعم | نعم |

### قواعد قياسية مقترحة
- بعد المراجعة أو الاعتماد: التعديل والحذف مقفولين إلا لمن يملك "إلغاء المراجعة".
- الحذف الفعلي ممنوع على الحركات المالية، والبديل: إلغاء بسبب.
- الصلاحية الأعلى لا تعطي الأدنى تلقائياً (مثلاً "تعديل" لا تعطي "عرض الحقول الحساسة").
- كل رفض وكل إجراء حساس يتسجل في سجل الرقابة.
- مفيش حد يعدّل صلاحياته بنفسه، وآخر مدير نظام لا يمكن حذفه.

### التنفيذ في القاعدة
جدول `screens` (كل شاشة)، جدول `actions` (القائمة أعلاه)، جدول `role_screen_actions(role, screen, action, scope)`، وجدول `user_overrides`. سياسات RLS تفحص `can(screen, action, branch)`. الواجهة تخفي الأزرار بنفس الدالة.

## Phase 6 — issue fixes from automated review (2026-12-04)

- **#24 explicit deny now wins.** `supabase/schema-v5.sql` rewrites `pk_can_action`, `pk_has_view`
  and `pk_has_write` to the same precedence as `pk_can`: an unexpired per-person override decides
  the result (allow or deny) and a deny wins a tie at the same specificity; role grants apply only
  when no override matches. Specificity order: branch+screen+action, branch+screen, branch+action,
  screen+action, screen, action, global. `pk_user_grants` (the UI's source of truth) already runs
  through this path, so the matrix shows the effective permission.
- **#25 conflicts keep local edits.** `v2/store.js` no longer throws away unsaved work on a version
  conflict: each affected branch/global document is copied to `cache.conflicts` /
  `cache.gconflicts` (persisted with the local cache), the status chip reads «تعارض: نسختك محفوظة»
  and opens a panel with three explicit choices — keep mine (force save on top of the current
  server version), download my copy as JSON, or take the server copy. Conflicts survive reloads.
- **#26 failed Storage deletion keeps the record.** `v2/attachments.js` deletes the Storage object
  first and only then removes the metadata. A failed removal keeps the attachment visible with a
  red notice, records `deleteFailed`/`deleteError` on the record and writes a `remove-failed` audit
  entry, so the file is never orphaned without a record and the user can retry.

## Excel export (2026-12-04)

- Reports (ميزان المراجعة، المركز المالي، قائمة الدخل، كشف الأستاذ، أرصدة الأطراف، حركة الخزائن،
  التحصيلات، التحصيل الأسبوعي، بحث سندات الخزينة) and the journal list (دفتر القيود) now have a
  «تصدير Excel» button.
- Output is a UTF-8 CSV with a BOM (opens directly in Excel with correct Arabic), CRLF line endings,
  a title line, the branch and period, the report metrics (فروق الميزان) and the full column set.
- Gated by the existing `export` permission (accounts + export grant); every export writes an audit
  entry («تصدير Excel»).


## مرجع التنفيذ الشامل

خريطة الميزات ومعايير تصميم الهاتف وتوليد PDF ومعايير قبول كل شاشة موثقة في [`docs/PRODUCT_FEATURE_BASELINE.md`](PRODUCT_FEATURE_BASELINE.md). تُستخدم كمرجع للأيجنت في مراجعة كل وحدة، وتُحوّل العيوب المؤكدة إلى Issues مع أدلة اختبار اصطناعية.

## Per-branch demo data (issue #23, 2026-12-04)

- `scripts/demo-data.mjs` builds a distinct demo document for each of the four non-Nakhil branches
  from the Nakhil template: different child names, counts (8 / 12 / 6 / 9), day vs resident mix,
  guardians, birth and admission dates, a different staff actor per branch, regenerated today
  events, and module data re-keyed to the branch name.
- Applied to the live project (`pk_branch_docs`): النخيل keeps its own data, الياسمين 8 أطفال،
  الزهور 12، الواحة 6، الندى 9.
- Verified in the app with a temporary manager account (deleted afterwards): all five branch
  documents load together, each with its own children (counts 10/8/12/6/9) and names, no page errors.
- All demo data is meant to be deleted before launch.

## Branch data split (#22, slice 1, 2026-12-04)

- `supabase/schema-v6.sql` adds `pk_children`: one row per child, keyed `(branch_id, id)`, with RLS
  through `pk_can_action(branch, 'children', view|save|edit|delete)`.
- `pk_children_view` adds field-level masking: `guardian` reads `—` and `birth_date` is null unless
  the user has the `sensitive` action on the children screen.
- `pk_split_children(branch)` fills the table from that branch's document (owner or a user allowed to
  save the branch); `pk_split_all()` runs it for every branch. The document stays the source of truth
  for the app in this slice; the tables are a synchronized mirror.
- Verified live: a manager limited to النخيل reads 10 child rows and no other branch; a viewer limited
  to الزهور reads its 12 rows with guardians masked.
- Remaining slices: families, employees, finance, operations modules.


## مراجعة النسخة الحية — 2026-12-04

- فُحصت مسارات التطبيق الـ49 في جولة سابقة؛ لم تظهر شاشة فارغة أو رسالة خطأ عامة عند فتح المسارات. هذا فحص تنقل أولي، وليس إثباتًا بأن كل إجراء داخل كل شاشة اكتمل اختباره.
- في هذه الجولة، نموذج سند الصرف رفض الحفظ الفارغ برسالة توضح اختيار الحساب وإدخال مبلغ موجب بمنزلتين، دون حفظ سجل.
- ميزان المراجعة وقائمة الدخل حمّلا البيانات التجريبية؛ فلتر «كل الحسابات» حدّث العنوان والصفوف بعد «عرض التقرير»، وفروق الميزان ظلت 0.00. لم تُعرض أزرار Excel/CSV لحساب المالك على النسخة الحية رغم وجود مسار تصدير مشروط في المصدر؛ فُتح [Issue #28](https://github.com/islambasyone/palmkids/issues/28) للتحقق من نشر الأصول أو الصلاحية الفعلية.
- [Issue #27](https://github.com/islambasyone/palmkids/issues/27) يوثق متطلب المالك لتوليد ملفات PDF النهائية على الخادم واستخدام الملف نفسه للمعاينة والتنزيل والمشاركة.

### Slice 1b — mirror stays in step

- `supabase/schema-v6b.sql` adds `pk_split_children_internal` (no permission check, not executable by
  clients), routes the public `pk_split_children` through it after its permission check, and adds an
  `after insert or update of doc` trigger on `pk_branch_docs` so every document save re-syncs the
  branch's children rows.
- Verified live: a branch manager saved فرع الواحة through `pk_save_branch` with an extra test child;
  `pk_children` immediately showed the new row count and the test child. Data restored afterwards.

### Slice 2 — attendance events

- `supabase/schema-v7.sql` adds `pk_child_events` (one row per attendance/child event, unique per
  branch+child+day+kind+time, indexed by branch and day) with RLS through
  `pk_can_action(branch, 'attendance', view|save|edit|delete)`.
- The document trigger now refreshes both split tables on every save (`pk_split_children_internal`
  plus `pk_split_events_internal`), and `pk_split_all()` reports both counts.
- Backfilled live: 102 event rows across the five branches (النخيل 58، الزهور 15، الندى 12، الياسمين 10، الواحة 7).
- Verified live: a manager limited to فرع الندى read 12 events and 9 children, all from its own branch.

- في مراجعة مصفوفة دور «مدير فرع» ظهرت صلاحيات واسعة مفعّلة على شاشات الطفل والسلوك والموظفين والمالية، ومنها الحقول الحساسة والحذف والاستعادة والتصدير والمشاركة؛ لم يتغير أي إعداد. فُتح [Issue #29](https://github.com/islambasyone/palmkids/issues/29) لمراجعة القيم الافتراضية على أساس أقل صلاحية.
- تم اختبار دورة وصول وتسليم اصطناعية لطفل خارج الفرع: الحفظ حدّث الحالة، التسليم رفض بدون اختيار مستلم وتأكيد التحقق من الهوية، وبعد التأكيد عادت الحالة إلى خارج الفرع. الحركة بقيت في السجل بعد إعادة تحميل الصفحة. سجل الرقابة أظهر الحدثين.
- فحصت تقرير أرصدة الإجازات: البحث غير المطابق يعرض حالة فارغة، ومسح البحث يعيد النتائج والإجمالي. طلب إجازة بلا نوع أو بفترة معكوسة رُفض، وحركة راتب بلا مبلغ رُفضت؛ لم تُسجل طلبات أو حركات راتب.
- فُحص تصدير سجل الرقابة: بدأ تنزيل Excel وظهرت رسالة نجاح، وسُجلت الحركات السابقة. ولم يتم إرسال أي تقرير أو بيانات خارج التطبيق.

## Least-privilege role defaults (#29, 2026-12-04)

- `supabase/schema-v8.sql` adds `pk_roles.description`, `pk_grant_set(role, screens, actions)` and
  `pk_reset_role_defaults()`, which rebuilds the built-in role matrix from explicit duty profiles and
  writes a `security / permission_defaults` audit entry.
- Defaults after the reset (actions before → after): مدير فرع 923 → 271 (كل تشغيل الرعاية داخل فروعه،
  بيانات حساسة على الأطفال والأسر والحضور والرعاية والملاحظات، المالية للعرض والتصدير فقط، الرواتب
  للعرض فقط، بلا إدارة مستخدمين أو إعدادات مركزية)، محاسب 257 → 376 (المالية كاملة، الأطفال والأسر
  للعرض بدون بيانات حساسة)، استقبال 37 → 68، أخصائي جلسات 16 → 48، إشراف فني 174 → 64 (عرض ومراجعة فقط)،
  مطلع 34 → 32 (عرض وطباعة فقط). المالك كما هو.
- The admin role screen now shows each role's default profile and states that sensitive data, delete,
  posting, export and sharing are explicit grants and that every change is audited.
- Verified live with temporary accounts (deleted afterwards): استقبال = view/save/edit/print/attach/
  history/sensitive/share على الأطفال وسند قبض بلا حذف أو تصدير؛ محاسب = أطفال للعرض فقط بلا بيانات
  حساسة ومالية كاملة؛ مطلع = عرض وطباعة فقط؛ إشراف = عرض وطباعة ومراجعة. كل الأدوار قرأت صفوف فرعها فقط.

- **تصحيح متابعة #28 (2026-12-04):** أُعيد فحص النسخة الحية بعد اكتمال النشر. زر «تصدير Excel» ظاهر في ميزان المراجعة وقائمة الدخل، وبدأ تنزيل ملف لكل تقرير؛ أُعيد اختبار فلتر كل الحسابات قبل ذلك وتحدّثت النتائج. كان البلاغ الأولي سببه معاينة بناء أقدم قبل وصول نشر GitHub Pages، وأُغلق بعد تحديث البناء والتحقق. لا يُعد هذا العيب قائمًا حاليًا.

## Stored document files (#27 phase A, 2026-12-04)

- `supabase/schema-v9.sql` adds the private bucket `pk-documents` (8 MB limit, PDF only) and the table
  `pk_documents(branch_id, doc_type, doc_id, sha, path, bytes, created_by, created_at)` keyed by the file's
  own SHA-256, so one version is stored once and identical output is never stored twice.
- `pk_can_print_doc(branch)` is the single gate for reading and writing stored files: a user may store or
  fetch a branch's document file only if they can print a document of that branch on one of the screens
  that produce documents (التقارير، سند قبض، سند صرف، كشف الرواتب، الحضور). Deleting needs `delete`.
- `PalmStore.documentFile()` hashes the produced PDF, reuses the recorded path when it exists, otherwise
  uploads and records it, then returns a 10-minute signed URL. `document-tools.js` now fetches that stored
  file and downloads it under the document's real Arabic name, falling back to the locally produced blob if
  storage is unavailable, so printing never breaks when the bucket is unreachable.
- Verified live with a temporary accountant account limited to فرع النخيل (account deleted, its receipt and
  stored files removed afterwards): first download of سند قبض رقم 1 stored one 42,383-byte PDF and recorded
  one row; the next download reported «تم تجهيز ملف PDF من النسخة المحفوظة» and served the same bytes; the
  signed URL returned HTTP 200 with the same file; the same call for فرع الياسمين returned nothing, so the
  branch check holds. Storage still keeps the generation in the browser: phase B replaces the producer, not
  the path, the table or the permissions.

## Split tables: employees and vouchers (#22 slice 3, 2026-12-04)

- `supabase/schema-v10.sql` adds `pk_employees` and `pk_vouchers`, both keyed `(branch_id, id)` and secured
  through `pk_can_action` on the screens that own the data: الموظفون for staff rows, وسندات القبض/الصرف
  for vouchers, with `pk_can_view_money(branch)` deciding who may read a branch's money rows at all.
- The document stays the source of truth. `pk_split_employees_internal` reads
  `modules.team-attendance-v1.branches[name=branch].employees`, and `pk_split_vouchers_internal` reads
  `modules["operations-v2:<branch>"].data.cash`, filling `flow`, the numeric type code (32 قبض / 33 صرف),
  the serial, amount in piasters, box, method, party, reference and status.
- `pk_after_branch_doc` now refreshes children, events, employees and vouchers on every document save, and
  `pk_split_all` reports all four counts per branch.
- Backfilled live: النخيل 3 موظفين، باقي الفروع 0 (لا موظفين في بياناتها التجريبية)، والسندات 0 لأن دفتر
  السندات فاضي بعد حذف بيانات الاختبار. اختبار المسار الكامل: إضافة سند تجريبي إلى مستند فرع النخيل أحدثت
  صفاً واحداً في `pk_vouchers` بنوع 32، وحذفه من المستند حذف الصف؛ ثم أُعيد المستند إلى حالته (version 74)
  وعدد الأحداث 104 والسندات 0.
- Families: لا يوجد موديول أسر مستقل في المستند الحالي (الأسرة موجودة داخل بيانات الطفل والوصاية في
  `child-custody-v1`)، فلا يوجد ما يُقسم له؛ يُعاد النظر لو أضفت شاشة أسر مستقلة.

## Split tables are read-only for clients (#30, 2026-12-04)

- Found while verifying slice 3: a signed-in accountant could POST straight into `pk_vouchers` and
  `pk_children` over PostgREST because those tables carried insert/update/delete policies for the screen
  permission. Such a row never reaches the branch document, so the app never shows it and the next save
  deletes it, while other users with view permission read it as real data.
- `supabase/schema-v11.sql` drops every write policy on `pk_children`, `pk_child_events`, `pk_employees`
  and `pk_vouchers` and revokes INSERT/UPDATE/DELETE from `authenticated` and `anon`. Only the
  security-definer split functions write them, called from `pk_after_branch_doc` or the owner-only
  `pk_split_all`. SELECT keeps the same permission policies.
- Verified live with a temporary accountant on فرع النخيل (deleted afterwards): POST to `pk_vouchers` and
  `pk_children` now returns 403 `permission denied for table …`, SELECT still returns 200, and a document
  save still mirrors into the tables (test payment voucher, type 33, appeared and disappeared with the
  document edit).

## Mirror consistency check (#22, 2026-12-04)

- `supabase/schema-v12.sql` adds `pk_split_check()`, which returns one row per branch and module
  (children, events, employees, vouchers) with the count in the document, the count in the split table and
  whether they match. Drift would mean a save path bypassed the trigger (bulk copy, restore, manual SQL).
- Live result: 20 of 20 checks pass — النخيل 10 أطفال/60 حدثاً/3 موظفين، الزهور 12/15، الياسمين 8/10،
  الندى 9/12، الواحة 6/7، والسندات 0 في كل الفروع.

## Lossless mirror and document-shaped reads (#22 slice 4, 2026-12-04)

- The split tables used to keep only part of each row (a child lost `authorizedPersons`, an employee lost the
  whole `hr` object, a voucher lost its `lines`), so the app could not read from them without losing data.
  `supabase/schema-v15.sql` stores every row completely: the typed columns stay the queryable, maskable
  surface, and `payload` keeps the original document object next to them.
- `payload` is not granted to clients: table-level SELECT on the four split tables is revoked and only the
  typed columns are granted, so a signed-in user cannot read the raw row behind the masking.
- Four read functions return a unit in exactly the document's shape, so a screen can switch to the table
  without changing how it reads data: `pk_read_children`, `pk_read_child_events`, `pk_read_employees`,
  `pk_read_vouchers`. Each checks its own screen permission and returns an empty array without it, and each
  masks by permission: guardian, birth date and authorized persons need `sensitive` on children; `hr` keeps
  its leaves and balances but drops `pay` and `allowances` without `staff/payroll` view.
- `pk_split_fidelity()` compares each unit as a whole — the document's own array against the rows the mirror
  stored, order included — because counts alone cannot catch a mirror that keeps the right number of rows
  and drops a field. Live result: 20 of 20 identical.
- Verified live with temporary accounts (all deleted afterwards):
  - مطلع على فرع الزهور: 12 طفلاً، ولي الأمر «—»، تاريخ الميلاد فاضي، الأشخاص المصرح لهم فاضي، وأحداث الحضور 15،
    وفرع النخيل رجع صفر.
  - محاسب على الزهور: 3 موظفين مع `hr` كامل، والسندات 3 بأنواعها ومبالغها، والأطفال مخفيين الحقول الحساسة.
  - بعد منع `staff/payroll` بـ override: `hr` فقد `pay` و`allowances` وباقي الحقول زي ما هي.
  - بعد السماح بـ `sensitive`: ولي الأمر والتاريخ رجعوا حقيقيين.
  - قراءة `payload` أو `select *` من الجداول مباشرة: مرفوضة (`42501`).
  - التطبيق نفسه: مدير فرع على الزهور دخل، شاشة حضور الأطفال عرضت 12 ملفاً، «تم الحفظ» ظهر، بدون أي خطأ،
    والفرع الوحيد اللي وصله في الذاكرة هو الزهور.
  - trigger الحفظ اتجرب بتحديث مستند فرع النخيل جوّه transaction وتراجع: 10 أطفال/60 حدث/3 موظفين/3 سندات.
- `pk_read_units(branch)` wraps the four in one round trip, so a phone reads a branch's read model in a
  single request; each unit keeps its own check, so a unit the caller cannot see comes back empty. Live check:
  the four units came back identical to the document (12 أطفال، 15 حدثاً، 3 موظفين، 3 سندات)، وفرع تاني رجع
  أصفار.
- الباقي في #22: تحويل الشاشات تقرأ من `pk_read_*` بدل المستند، وبعدها تقييد قراءة المستند نفسه.

## Receipt PDF page size (2026-12-04)

- The generated PDF used to be a full A4 sheet with the receipt in the top third and white space below. The
  page is now cropped to the content it actually used (canvas height trimmed, MediaBox height follows), so a
  receipt arrives as a compact slip — the live test produced 595 × 346 pts instead of 595 × 842 — while a
  document that runs past one page keeps full pages and only the last one is trimmed.
- Verified live: a سند قبض generated through the app downloaded as a 39 KB one-page PDF, page size 595×346,
  and the rendered page shows the same correct RTL layout (header, number, branch, date, employee, box,
  method, party and amount, total, amount in words) filling the slip.

## A sign-in is a read, not a write (2026-12-04)

- Found while testing the backup dialog: every sign-in pushed the branch document back to the server, so each
  login bumped the version, wrote a `workspace / edit` audit row and made other open sessions show
  «فيه تحديث» — for bytes that were already stored.
- Two changes: `store.js` now records what the server already has when it loads (`lastSent`), so a plain
  sign-in does not schedule a push; and `supabase/schema-v13.sql` makes `pk_save_branch` return the current
  version without writing when the incoming document equals the stored one, which also covers any other
  client that sends an unchanged copy.
- Verified live with a temporary accountant (deleted afterwards): sign-in left the version at 101 unchanged;
  the RPC returned 101 for an identical document, 102 for a changed one and 103 for the restore, with the
  probe key absent afterwards.

## Demo staff for every branch (2026-12-04)

- الفروع الأربعة التانية كانت من غير موظفين، فشاشة الموظفين وكشف الرواتب كانت فاضية في العرض. اتضاف لكل فرع
  3 موظفين بأدوار التشغيل المعتادة (مشرفة فنية، موظفة استقبال، أخصائية جلسات) بأسماء مختلفة عن الفرع التاني:
  الندى (سارة إبراهيم، منى فتحي، هبة مصطفى)، الواحة (أمل رشاد، دينا سامي، نهى كمال)، الياسمين (رحاب عبد الله،
  شيماء ماهر، ياسمين فؤاد)، الزهور (عبير حسن، لمياء عادل، إيمان سعيد). النخيل زي ما هو (مريم علي، هدى سالم، آية محمود).
- اتأكد على النسخة الحية بحساب مدير فرع مؤقت على فرع الزهور (اتحذف بعد الاختبار): شاشة الموظفين عرضت 3 موظفين
  بالأدوار الصحيحة وكشف الرواتب فتح، و`pk_split_check` رجّع تطابق كامل (3 موظفين لكل فرع في المستند وفي الجدول).

## Demo vouchers for every branch (2026-12-04)

- كل فرع بقى فيه 3 سندات تجريبية بأسماء أطفاله: سند قبض 1,500 (نقدي)، سند قبض 480 (تحويل بنكي)، وسند صرف 350
  (مصروفات تشغيل)، بتاريخ 2026-12-01 و12-02، والترقيم لكل نوع منفصل (قبض 1 و2، صرف 1) زي الأصل.
- اتأكد على النسخة الحية بحساب محاسب مؤقت على فرع النخيل (اتحذف بعد الاختبار): دفتر السندات عرض السندات
  الثلاثة بأنواعها الرقمية (32/33)، وشاشة المالية جمعت إجمالي قبض 1,980.00 وصرف 350.00 وصافي 1,630.00،
  و`pk_split_check` رجّع تطابق كامل.

## إصلاح: كسر حفظ المستند لو مبلغ السند فيه قروش (2026-12-04)

- `pk_vouchers.amount` كان `bigint` والدالة كانت بتحوّل مبلغ المستند له مباشرة، فأي سند بمبلغ فيه قروش
  (1500.50 مثلاً) كان هيرمي `22P02` جوه trigger الحفظ ويفشل حفظ المستند كله. اتحول العمود إلى
  `numeric(14,2)` والتحويل بقى عبر `numeric` مع تقريب منزلتين (`supabase/schema-v14.sql`).
- اتحقق عملياً: التعبئة نجحت بمبالغ عشرية، والدفتر والشاشات عرضت الأرقام صح.

## Screens read from the split tables (#22 slice 5, 2026-12-04)

- `store.js` now loads a branch's read model once (`pk_read_units`), caches it per branch and drops the cache
  after a save so the next render refetches. `PalmStore.readUnits(branch)` is the sync accessor the screens use.
- `mobile-shell.js`: the `children` and `events` the screens render come from that model, merged with any row
  that exists only in the document (a child just added, not yet saved). If the table returns nothing for a unit
  the document has rows for, the document stays the source, so a partial mirror cannot blank a screen.
- Verified live with two temporary accounts on فرع الزهور (both deleted afterwards): مدير فرع saw the attendance
  screen with 12 ملفاً و12 صفاً and the child file fully (event log included), «تم الحفظ» appeared and there were
  no page errors; مطلع saw the same child file with the family-handover action unavailable instead of the button.
- Employees and vouchers still read from the document; they move next, then document reads get restricted.
- Trap to guard before it bites: a role with edit on children but without `sensitive` would open the edit form
  pre-filled with «—». No role has that combination today.

## Subscriptions as their own table (#22 slice 6, 2026-12-04)

- `supabase/schema-v18.sql`: `pk_subscriptions` (branch, id, child, service, plan, day, total, paid, used,
  employee, revenue account, `ord`, `payload`) mirroring `operations-v2:<branch>.data.subscriptions`, read
  through `pk_can_action(branch,'subscriptions','view')`, written only by the split function. Amounts are
  piastres, like the document.
- `pk_read_subscriptions(branch)` returns the unit in the document's shape and drops `total` and `paid` for an
  account without sight of the branch's money screens. `pk_read_units` and `pk_split_fidelity` now cover five
  units per branch.
- Live check: a subscription inserted inside a transaction reached the table with its payload intact and
  `identical = true`, then the transaction was rolled back so no demo money was left behind. Fidelity is
  25 of 25 across the five branches.
- Still on the document: bookings, assessments, care notes, family, and the accounting modules.

## Appointments as their own table (#22 slice 7, 2026-12-04)

- `supabase/schema-v19.sql`: `pk_bookings` (child, day, start/end, room, type, staff, state, service, note,
  `ord`, `payload`) mirroring `operations-v2:<branch>.data.bookings`, read through
  `pk_can_action(branch,'appointments','view')`, written only by the split function.
- `pk_read_bookings` returns the unit in the document's shape; `pk_read_units` now carries seven keys and the
  fidelity check covers six units per branch.
- Live check with a temporary branch_manager on zuhur (deleted afterwards): two bookings came back exactly as
  the document holds them, and fidelity is 30 of 30 across the five branches.
- Still on the document: assessments, care notes, shifts, family, and the accounting modules.

## Every children and events display reads the read model (#22 slice 8, 2026-12-04)

- The day screen, the presence roster, the resident-away list, the child picker and the movement log still read
  `current().children` directly while the attendance screens already used the read model. They all use
  `api.children` / `api.events` now, so masking and branch filtering apply everywhere a child is displayed.
- Left on the document on purpose: the lookups and validations that feed a write (`addChild`, `updateChild`,
  the movement rules). Those must see the real stored values, not a masked view.
- Live check on a temporary branch_manager on zuhur (deleted afterwards): اليوم showed 3 حاضرين, سجل الحركة 15
  صفاً, الحضور 12 ملفاً, no page errors.

## A limited account gets its own branch document (#22 slice 9, 2026-12-04)

- `supabase/schema-v20.sql`: `pk_read_branch(branch)` composes one branch's whole document from the tables and
  keeps only what the account may open: module keys filtered per screen, the other branches' team entries
  emptied, money only with `pk_can_view_money`, children through the masked read model, plus catalogs,
  permissions and `nextId` so the client behaves the same.
- `doc_sel` on `pk_branch_docs` now requires `pk_has_write`, so the table no longer hands a full document to an
  account that only reads. The client asks `pk_read_branch` for any branch it got no row for and never pushes it.
- Live check with a temporary branch_manager and a viewer on zuhur (both deleted afterwards): the viewer read 0
  rows from the table and got 12 children with the guardian as «—», 15 events, 3 cash rows and the other branch's
  team emptied; the manager kept the real guardian and 3 employees. اليوم, سجل الحركة and الحضور render on mobile
  for both, no page errors, and no version bump: a writer's read does not push, a reader cannot.

## The money sub-units follow their own screens (#22 slice 9b, 2026-12-04)

- v20 emptied the operations arrays per screen but left `data.accounting` (chart of accounts, entries, sequence)
  and `data.finance` (treasury boxes, payment methods, voucher preferences) inside the operations module. A
  read-only account with no accounting screen still received 4.4 KB of accounting and 0.5 KB of finance.
- `supabase/schema-v21.sql` redefines `pk_read_branch`: `accounting` is kept only for an account with view on any
  `accounting/*` screen, `finance` only with `accounts` view. Everything else is unchanged.
- Live check with a temporary viewer on zuhur (deleted afterwards): accounting `{}`, finance `{}`, children 12 with
  the guardian as «—», 15 events, 3 vouchers, 2 bookings, 3 rooms; اليوم, سجل الحركة and الحضور render on mobile
  with no page errors.
- Open question for the owner: `pk_can_view_money` counts the `reports` screen as money, and «مطلع» has `reports`
  view, so a viewer still receives voucher rows. Not changed pending his answer.

## A save only carries the units the account may write (#22 slice 10, 2026-12-04)

- `pk_save_branch` used to replace the stored document with whatever the client sent. A limited writer (reception,
  a specialist) can save children and attendance, so it read the whole document, and its save wrote the whole
  document back: a reception account on zuhur received 18,264 bytes with the chart of accounts, the treasury
  settings and the branch's three employee records.
- `supabase/schema-v22.sql` merges the incoming document over the stored one unit by unit, and only where the
  account has a write action on that unit's screen (`pk_can_write_screen`). Everything else stays as stored, so a
  client that holds a composed document cannot wipe the units it never received.
- Audit stays server-owned. Counters (`nextId`, the operations `next`) only move forward, so two devices cannot
  hand out the same id.
- Live check as reception on zuhur (account deleted afterwards): a save that renamed a child and sent an empty
  chart of accounts and empty treasury settings stored the rename, kept all five chart keys and all seven treasury
  keys, and kept the counters monotonic. The document was then restored byte for byte (version back to 17).
  اليوم, سجل الحركة and الحضور render for reception with no page errors.
- Still open: writers read the raw document, so the composed read only protects accounts that cannot save. Serving
  it to writers is safe now that the save merges, and is the next step.

## Every account reads its branch through the composed read (#22 slice 11, 2026-12-04)

- `doc_sel` let any account with a write action read the stored row, so reception still received the payroll, the
  chart of accounts and the treasury settings. `supabase/schema-v23.sql` adds `pk_branch_versions()` (version and
  `can_write` per readable branch) and limits the raw row to the owner, as a break-glass path.
- The client asks `pk_branch_versions` and then `pk_read_branch` for every branch, in `pull()`, in `poll()` and when
  keeping local edits on a conflict (5d36881, fixed in 3e3ece8 after a first deploy where `pull()` still returned
  the old rows shape and the app fell back to an empty state).
- Live check with three temporary accounts on zuhur, all deleted afterwards: reception 11,968 bytes with no chart,
  no treasury and no employee rows, manager 18,105 bytes with all of them, viewer 11,738 bytes and `can_write`
  false. Today, the movement log and attendance render for all three with no page errors.
- A writer's save now goes through the composed document: reception renamed a child and sent an empty chart and
  empty treasury settings, the rename was stored, all five chart keys and all seven treasury keys survived, and a
  forged audit row was ignored. Zuhur was then restored byte for byte (version back to 17).
- The owner's composed document is 20,074 bytes with the chart, the treasury and the team intact, checked through
  the function with his id since his account has no password in the sandbox.

## Offline shell (2026-12-04)

- `v2/sw.js` caches the app files only (shell, scripts, styles, icon); the page registers it. Navigation is
  network first with a 5 second limit, everything else serves the cached copy and refreshes it. Supabase calls are
  never cached and the worker never queues or replays a request.
- `store.js`: with no network the app opens from the last data saved on the device, read only. Write actions are
  refused (`allows` returns false for them), nothing is saved or synced, and the chip says
  «غير متصل: عرض آخر بيانات محفوظة فقط، التعديل متوقف». It needs a previous sign-in on that device.
- Back online, the chip changes to «عاد الاتصال: اضغط للتحديث» and reloads on tap.
- A session that loses the network after loading keeps its edits on the device and shows «تعديلاتك لم تُرفع بعد،
  اضغط لرفعها». Nothing is uploaded when the network returns until the user taps (the old 15 second retry and the
  online-event sync are gone).
- Live check on mobile with a temporary branch manager (deleted afterwards): 32 files cached, offline load showed
  3 present, 15 movement rows and 12 children, save refused, no page errors. An offline edit stayed on the device,
  nothing reached the server after the network came back, and tapping the chip saved it (version 17 to 18). Zuhur
  was then restored (version 17, audit 14 rows).

## Launch-readiness pass: reception's day (2026-12-04)

Walked a new reception account on zuhur on mobile (account deleted afterwards). Found and fixed, all on the live build:
- Receipt, voucher view/print and dues did not open. The shell and `finance.js` required the `accounts` overview grant,
  which reception does not hold (it holds `accounts/receipt` and `accounts/dues`). Sub-screens now open on their own
  grant; the overview stays closed to reception.
- The receipt form crashed on a cleared treasury settings object, and posting crashed on an empty `accounting` object.
  `schema-v25.sql`: the treasury settings stay for any account that views a finance sub-screen, and `accounting`
  keeps its shape with no rows for accounts without an accounting screen.
- A saved receipt would have been dropped by the v22 merge, because vouchers were tied to `accounts`.
  `schema-v24.sql`: vouchers follow `accounts/receipt` and `accounts/payment`; a voucher writer may only move the
  voucher counters forward inside the treasury settings.
- Live check: a receipt of 123 saved as type 32, number 3, voucher table and document in step, chart of accounts intact,
  view and print open. A child arrival saved to the document and the events table. Both test rows were removed and
  zuhur restored (version 17, 3 vouchers, 15 events, audit 14, fidelity identical).
- The save chip now disappears 2.5 seconds after a successful save; it covered the signature line on a voucher.

## Staff display name and pending count (2026-12-04)
- `schema-v26.sql`: `pk_profiles(user_id, display_name)`; `pk_set_display_name` (a person for themselves, the owner for anyone);
  `pk_my_context` returns `name` and, for the owner, `pending` (accounts with no role); `pk_admin_overview` returns `name` per user.
- Everything that printed the email prefix now prints the name, or the role when no name is set.
- Staff screen: a name field per person. Settings dialog: "اسمك" for everyone. Owner's settings button shows "(N بانتظار التفعيل)".

## Baseline audit and no-delete guard (2026-12-04)
- `docs/SCREEN_AUDIT.md`: every screen opened on the live build at 360/390/430/1280, with the gaps against the product baseline.
- `schema-v27.sql`: `pk_save_branch` refuses any save that drops a child, an event, a voucher or an accounting entry (owner restore excepted). Cancelling stays a status with a reason.

## Baseline gaps 2 and 4 (2026-12-04)
- Attendance CSV import: a "معاينة قبل الاستيراد" button classifies every row (new, duplicate, id clash, unmapped code) and writes nothing.
- Quick search: a guardian or emergency phone (4+ digits, Arabic digits accepted) finds the child; needs the contact-view and attendance grants.

## View-only accounts and phone search limits (2026-12-04)
- Found with a viewer account: on operations screens (families, appointments, assessments, rooms, care, supervision...) the save buttons worked on screen and said "saved", while the server ignored the write. Now `api.canWrite` (any write grant on the screen) disables those buttons with a "view only" note; the server was already correct.
- Phone search: needs `children.sensitive` as well as contact view and attendance (viewer finds nothing by number); it only sees the open branch's children (a reception account on zuhur finds no nakhil number).
- Checked: reception dashboard (present now, follow-up, today's sessions with rooms, 7-day movement) and a 320px-high viewport (save button reachable, no horizontal scroll). Not covered: dues and room occupancy on the dashboard, long lists with real volume.


## Live QA continuation — branch initialization failure (#32, 2026-12-04)

- On the public V2 app, reload displayed «مشكلة في الاتصال» with `Cannot set properties of undefined (setting 'nakhil')`. Clicking «إعادة المحاولة» dismissed the banner only briefly; it returned on another route attempt or page load.
- Reproduced from a fresh tab: the day dashboard rendered initially, then the first attempt to open Attendance triggered the same error and navigation did not complete. No business data was changed during this reproduction.
- Opened [Issue #32](https://github.com/islambasyone/palmkids/issues/32) to investigate branch-scoped initialization and retry behavior. This blocks further live screen traversal in the affected session; resume the route-by-route audit after the initialization failure is fixed. Do not clear browser storage as a workaround because that could discard the owner’s local state.

## #32 stale local cache broke sign-in (2026-12-04)
- Cause: `readCache` handed the app whatever an older build had stored. A stored copy missing `versions`, `dirty`, `conflicts` and so on made the first branch assignment throw (reproduced: missing `versions` gave "Cannot read properties of undefined (reading 'nada')" on the connection banner), and the banner then returned on every load because the bad copy was written back.
- Fix: `completeCache` rebuilds every container on load; the shell also guards a stored state without a usable `data`/`registry`.
- Verified live with owner, branch_manager and reception accounts on nakhil, with a stale cache injected before load: no banner, no console errors, day, attendance, movement log and child file open.

### #33 / voucher amounts / deploy pickup (2026-12-04)
- Balance sheet (accounting.js 0.7.1): each asset or liability account is presented by the sign of its balance. A credit balance on an asset account (a family that paid in advance) is shown under الالتزامات and labelled as such; a debit balance on a liability account is shown under الأصول. Nothing is netted and the trial balance is unchanged. Demo nakhil: assets 1,630.00, liabilities 1,980.00, equity -350.00, difference 0.00.
- schema-v28: pk_save_branch refuses a new or changed voucher with no lines or a line whose cents is not a whole positive number (invalid_amount). The client already refused empty, zero, negative and non-numeric amounts (checked on the live form).
- Deploys: the page reloads once when a new service worker takes control, the worker is registered with updateViaCache none, navigation bypasses the HTTP cache, and old caches are dropped. A plain reload picked up a changed index and sw.js in a local test.

### شاشتا القبض والصرف على نمط Palm Core

- الهاتف: هيدر وتنقل مضغوطان، إجمالي وتفقيط، رصيد قبل وبعد، وضع مباشر أو متعدد، وفوتر إجراءات ثابت.
- الديسكتوب: رأس بيانات، جدول سطور قابل للتحرير والتصفية، تحديد السطور وإجماليها، شرائح مبلغ، إدراج عدة أطراف، لصق Excel، حساب تعامل سريع، قوالب محلية، مفضلة الخزائن، وبيان تلقائي. لوحة حركة اليوم تعرض مؤشرات الفرع أو الخزينة المختارة وتفلتر المراجعة.
- لكل نوع شاشة بحث مستقلة بفترات جاهزة ومدى تاريخ وفرز وصفحات وحالتي عرض. التصدير والطباعة حسب الصلاحيات. السند المحفوظ يتيح طباعة A4 أو 80 مم، وفتح معاينة حرارية لبند محدد.
- Palm Core مرجع للتصميم والتنقل وإجراءات السند. تُكيَّف مسميات وحقول كل شاشة مع طبيعة مركز الرعاية. قبض الاشتراكات يتيح ربطًا اختياريًا بحساب الطفل وتوزيع التحصيل على الأقدم، ويقبل القبض أيضًا على حساب إيراد. الصرف يُسجل على حساب مصروف أو مستفيد، ويشمل استردادات الأسر. مرجع المستند اختياري في الحالتين.
- توليد ملف PDF على الخادم يتابَع في [#27](https://github.com/islambasyone/palmkids/issues/27).

- حالة التسليم: الشاشتان والبحث منشورة من `main` في بيئة التجارب العامة. ترحيل مراجعة السندات v30 مطبق على قاعدة Supabase التجريبية. نقل الريبو والقاعدة للبيئة الخاصة مؤجل إلى ما بعد اكتمال التجارب.
