(() => {
  "use strict";

  const groups = { day: "رعاية نهارية", resident: "إقامة داخلية" };
  const states = { in: "داخل الفرع", out: "خارج الفرع", leave: "خارج بإذن", closed: "إقامة منتهية" };
  const handovers = new Set(["dayEnd", "leave", "end"]);
  const moveLabels = {
    arrival: ["وصل الطفل", "تأكيد الوصول"], dayEnd: ["تسليم للأسرة", "تأكيد التسليم للمخوّل"],
    leave: ["خروج بإذن", "تأكيد الخروج بإذن"], back: ["عاد من الإذن", "تأكيد العودة"],
    end: ["إنهاء الإقامة", "تأكيد إنهاء الإقامة"]
  };
  const routes = ["attendance", "child", "departure"];
  const digits = value => String(value ?? "").replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16));

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = digits(text);
    if (className) node.className = className;
    return node;
  }

  function button(label, action, primary = false) {
    const control = element("button", label, primary ? "btn primary" : "btn");
    control.type = "button";
    control.addEventListener("click", action);
    return control;
  }

  function link(label, route, className = "pc-link nav-control") {
    const anchor = element("a", label, className);
    anchor.href = "#" + route;
    return anchor;
  }

  function input(type, value = "", required = false) {
    const control = element("input");
    control.type = type;
    control.value = value;
    control.required = required;
    if (type === "date" || type === "time") {
      control.lang = "en-GB";
      control.dir = "ltr";
    } else {
      control.maxLength = 120;
    }
    return control;
  }

  function select(choices, value) {
    const control = element("select");
    for (const [key, title] of choices) control.add(new Option(digits(title), key));
    if (value !== undefined) control.value = value;
    return control;
  }

  function labelled(label, control) {
    const field = element("label", undefined, "pc-field");
    field.append(element("span", label), control);
    return field;
  }

  function makeForm(onSave, caption) {
    const form = element("form", undefined, "pc-form");
    const submit = element("button", caption, "btn primary");
    submit.type = "submit";
    const error = element("p", "", "pc-error");
    error.setAttribute("role", "alert");
    form.addEventListener("submit", event => {
      event.preventDefault();
      error.textContent = "";
      if (form.reportValidity()) onSave(error);
    });
    form.append(error, submit);
    return { form, fields: (...nodes) => form.prepend(...nodes), submit };
  }

  function panel(title) {
    const details = element("details", undefined, "pc-panel");
    details.append(element("summary", title));
    return details;
  }

  function heading(host, title, sub) {
    const h1 = element("h1", title);
    h1.tabIndex = -1;
    host.append(h1);
    if (sub) host.append(element("p", sub, "pc-sub"));
    return h1;
  }

  function childPath(view, child) {
    return view + "/" + encodeURIComponent(String(child.id));
  }

  function initials(child) {
    const names = child.name.trim().split(/\s+/);
    const letters = names.length > 1 ? [names[0][0], names.at(-1)[0]] : [names[0].slice(0, 1)];
    const mark = element("span", letters.join(" "), "pc-avatar");
    mark.dataset.group = child.group;
    mark.setAttribute("aria-hidden", "true");
    return mark;
  }

  function stateBadge(child, api) {
    const badge = element("span", states[child.state], "pc-state");
    const symbols = {in:"pin", out:"exit", leave:"history", closed:"audit"};
    if (symbols[child.state]) badge.prepend(api.icon(symbols[child.state]));
    badge.dataset.state = child.state;
    return badge;
  }

  function normalize(value) {
    return String(value || "").normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[إأآ]/g, "ا").trim().toLowerCase();
  }

  function eligible(child, api) {
    return Object.entries(api.kinds).filter(([key, kind]) =>
      kind.group === child.group && kind.from === child.state && (key !== "end" || api.authorized("end"))
    );
  }

  function historyFor(child, api, includeStaffHandoffs = false) {
    return api.events.filter(event => event.childId != null && String(event.childId) === String(child.id) && event.scope !== "audit" &&
      (!event.internal || (includeStaffHandoffs && event.permission === "childCustody" && event.custodyAction)))
      .sort((a, b) => ((b.date || api.today) + (b.time || "")).localeCompare((a.date || api.today) + (a.time || "")));
  }

  function kindTitle(event, api) {
    return api.kinds[event.kind]?.label || event.label || event.text || "حدث مسجّل";
  }

  const eventNames = {admission:"فتح ملف أو بدء إقامة", register:"تسجيل ملف", registration:"تسجيل ملف", update:"تعديل بيانات الطفل", service:"خدمة", care:"رعاية", activity:"نشاط مسجّل", operation:"متابعة النشاط", profile:"بيانات الطفل", other:"أحداث أخرى"};
  const eventType = event => event.kind || "other";
  const typeName = (key, label) => eventNames[key] || label || (key.startsWith("activity/") ? key.slice("activity/".length) : key);

  function eventDetails(event,title) {
    const personLabel = event.custodyAction ? "الموظف المسؤول" : handovers.has(event.kind) ? "المستلم المخوّل" :
      event.kind === "arrival" || event.kind === "back" ? "المرافق" : event.kind === "admission" ? "ولي الأمر أو المخوّل" : "الاسم المسجّل";
    return [event.text && event.text!==title ? event.text : "",
      event.person && personLabel+" · "+event.person,
      handovers.has(event.kind) && event.collectionVerified === true && "تحقّق الموظف من هوية المستلم وسلّمه الطفل.",
      event.note && "ملاحظة · "+event.note,
      event.actor && "سجّلها "+event.actor].filter(Boolean);
  }

  function appendTimeline(host, entries, api, emptyText = "لم تُسجّل أحداث لهذا الطفل بعد.") {
    if (!entries.length) {
      host.append(element("p", emptyText, "pc-empty"));
      return;
    }
    const list = element("ol", undefined, "pc-history");
    for (const event of entries) {
      const item = element("li");
      const time = element("time", [event.date || api.today, event.time].filter(Boolean).join(" · "), "pc-time");
      if (event.date) time.dateTime = event.date + (event.time ? "T" + event.time : "");
      const title = kindTitle(event, api);
      const line = element("div", undefined, "pc-event-line");
      line.append(element("strong", title), time);
      item.dataset.kind = event.kind;
      item.append(line);
      for (const detail of eventDetails(event,title)) item.append(element("p", detail,detail.startsWith("سجّلها ")?"pc-muted":undefined));
      list.append(item);
    }
    host.append(list);
  }

  function directory(host, api, destination) {
    const report = destination === "departure";
    const top = element("div", undefined, "pc-workhead");
    heading(top, report ? "ملفات المغادرة" : "حضور الأطفال");
    host.append(top);
    if (!report && api.authorized("editChild")) {
      const register = element("section", undefined, "pc-entry-panel");
      register.id = "pc-new-child";
      register.hidden = true;
      const add = button("طفل جديد", () => {
        register.hidden = !register.hidden;
        add.setAttribute("aria-expanded", String(!register.hidden));
        if (!register.hidden) name.focus();
      }, true);
      add.classList.add("pc-add");
      add.setAttribute("aria-label", "تسجيل طفل جديد");
      add.setAttribute("aria-controls", register.id);
      add.setAttribute("aria-expanded", "false");
      top.append(add);
      const name = input("text", "", true);
      const guardian = input("text", "", true);
      const birthDate = input("date");
      birthDate.max = api.today;
      const group = select(Object.entries(groups));
      const date = input("date", api.today, true);
      date.max = api.today;
      const time = input("time", api.currentTime(), true);
      const note = input("text");
      const save = makeForm(error => {
        if (!api.authorized("editChild")) {
          error.textContent = "تحتاج إلى صلاحية تسجيل ملفات الأطفال.";
          return;
        }
        const values = { guardian: guardian.value.trim(), birthDate: birthDate.value, date: date.value, time: time.value, person: guardian.value.trim(), note: note.value.trim() };
        if (!name.value.trim() || !values.guardian) {
          error.textContent = "اكتب اسم الطفل واسم المسؤول المخوّل بالاستلام.";
          return;
        }
        if (birthDate.value && birthDate.value > date.value) {
          error.textContent = "تاريخ الميلاد يجب أن يسبق التسجيل أو يوافقه.";
          return;
        }
        const id = api.addChild(name.value.trim(), group.value, values);
        if (id == null || id === false) error.textContent = "تعذّر تسجيل الطفل. راجع البيانات وحاول مرة أخرى.";
        else api.go("child/" + encodeURIComponent(String(id)));
      }, "تسجيل الطفل");
      save.fields(labelled("اسم الطفل", name), labelled("المسؤول المخوّل بالاستلام", guardian), labelled("تاريخ الميلاد (اختياري)", birthDate),
        labelled("نوع الرعاية", group), labelled("تاريخ التسجيل", date), labelled("الوقت", time), labelled("ملاحظة الدخول (اختياري)", note));
      const admission = element("p", "", "pc-muted");
      const describe = () => { admission.textContent = group.value === "resident" ? "تبدأ الإقامة ويُضاف الطفل إلى كشف الموجودين." : "يُفتح ملف الطفل. سجّل الوصول عند حضوره."; };
      group.addEventListener("change", describe);
      describe();
      save.form.setAttribute("aria-label", "تسجيل طفل جديد");
      register.append(admission, save.form);
      host.append(register);
    }
    const search = input("search");
    search.placeholder = "اسم أو رقم";
    search.enterKeyHint = "search";
    const status = select([["", "كل الحالات"], ...Object.entries(states)]);
    const group = select([["", "كل أنواع الرعاية"], ...Object.entries(groups)]);
    const shortcuts = new Map();
    if (!report) {
      const strip = element("div", undefined, "pc-status-strip");
      strip.setAttribute("role", "group");
      strip.setAttribute("aria-label", "تصفية كشف الأطفال حسب الحالة");
      const counts = {in: 0, leave: 0, out: 0};
      for (const child of api.children) {
        if (Object.hasOwn(counts, child.state)) counts[child.state]++;
      }
      for (const [key, count] of Object.entries(counts)) {
        const quick = button("", () => {
          status.value = status.value === key ? "" : key;
          refresh();
        });
        quick.className = "pc-status-key";
        quick.dataset.state = key;
        quick.append(element("strong", count), element("span", states[key]));
        quick.setAttribute("aria-label", states[key] + " · " + count);
        shortcuts.set(key, quick);
        strip.append(quick);
      }
      host.append(strip);
    }
    const bar = element("div", undefined, "pc-searchbar");
    const field = labelled("بحث في ملفات الأطفال", search);
    field.classList.add("pc-search");
    const filters = element("div", undefined, "pc-fields");
    filters.id = "pc-filter-fields";
    filters.hidden = true;
    filters.append(labelled("حالة الطفل", status), labelled("نوع الرعاية", group));
    const toggle = button("تصفية", () => {
      filters.hidden = !filters.hidden;
      toggle.setAttribute("aria-expanded", String(!filters.hidden));
    });
    toggle.classList.add("pc-filter");
    toggle.setAttribute("aria-controls", filters.id);
    toggle.setAttribute("aria-expanded", "false");
    bar.append(field, toggle);
    const summary = element("div", undefined, "pc-list-heading");
    summary.append(element("h2", report ? "ملفات الأطفال" : "كشف الأطفال"));
    const total = element("p", "", "pc-count");
    total.setAttribute("role", "status");
    const results = element("ul", undefined, "pc-list");
    summary.append(total);
    host.append(bar, filters, summary, results);
    function refresh() {
      const needle = normalize(search.value);
      const matches = api.children.filter(child => (!status.value || child.state === status.value) &&
        (!group.value || child.group === group.value) &&
        (normalize(child.name).includes(needle) || normalize(child.id).includes(needle)));
      const active = Number(Boolean(status.value)) + Number(Boolean(group.value));
      for (const [key, quick] of shortcuts) quick.setAttribute("aria-pressed", String(status.value === key));
      toggle.textContent = active ? "تصفية · " + active : "تصفية";
      toggle.classList.toggle("pc-filter-on", active > 0);
      total.textContent = needle || active ? matches.length + " من " + api.children.length : "الملفات · " + matches.length;
      results.replaceChildren();
      for (const child of matches) {
        const item = element("li");
        const row = link("", childPath(destination, child), "pc-roster-row");
        const who = element("div", undefined, "pc-row-name");
        const description = element("span", groups[child.group] + " · ملف ", "pc-muted");
        description.append(element("bdi", child.id));
        who.append(element("strong", child.name), description);
        row.append(initials(child), who, stateBadge(child, api));
        item.append(row);
        results.append(item);
      }
      if (!matches.length) results.append(element("li", "لم نعثر على طفل مطابق. غيّر الاسم أو حالة البحث.", "pc-empty"));
    }
    search.addEventListener("input", refresh);
    status.addEventListener("change", refresh);
    group.addEventListener("change", refresh);
    refresh();
  }

  function metadata(child, host, api, redraw) {
    const details = panel("بيانات الطفل");
    const rows = element("dl", undefined, "pc-facts");
    const facts = [["رقم الملف", child.id], ["المخوّل بالاستلام", child.guardian || "غير مسجّل"], ["تاريخ الميلاد", child.birthDate || "غير مسجّل"]];
    for (const [name, value] of facts) rows.append(element("dt", name), element("dd", value));
    details.append(rows);
    host.append(details);
    if (!api.authorized("editChild")) return;
    // The list can come from the split tables, which mask what this account may not see. Editing a masked row
    // would save the mask back over the real value, so the form stays closed until the fields are visible.
    if (String(child.guardian || "").trim() === "—") {
      details.append(element("p", "الحقول الحساسة في الملف مخفية عن حسابك، فالتعديل من هنا مقفول. تحتاج صلاحية عرض البيانات الحساسة على شاشة الأطفال.", "note"));
      return;
    }
    const edit = panel("تعديل بيانات الطفل");
    const name = input("text", child.name, true);
    const guardian = input("text", child.guardian || "", true);
    const birth = input("date", child.birthDate || "");
    birth.max = api.today;
    const save = makeForm(error => {
      if (!api.authorized("editChild")) {
        error.textContent = "يحتاج تعديل بيانات الطفل إلى صلاحية تعديل الملف.";
        return;
      }
      const values = {name: name.value.trim(), guardian: guardian.value.trim(), birthDate: birth.value};
      if (!values.name || !values.guardian) {
        error.textContent = "اكتب اسم الطفل واسم المسؤول المخوّل.";
        return;
      }
      if (!api.updateChild(child.id, values)) {
        error.textContent = "تعذّر التعديل. راجع البيانات أو صلاحيات الحساب.";
        return;
      }
      redraw("تم حفظ بيانات الطفل.");
    }, "حفظ التعديل");
    save.fields(labelled("اسم الطفل", name), labelled("المسؤول المخوّل بالاستلام", guardian), labelled("تاريخ الميلاد (اختياري)", birth));
    edit.append(save.form);
    details.append(edit);
  }

  function movement(child, key, host, api, redraw, cancel) {
    const kind = api.kinds[key];
    const branchKey = api.branchKey, profileKey = api.profile;
    const formHost = element("div", undefined, "pc-move-form");
    const [actionLabel, confirmation] = moveLabels[key];
    const heading = element("h3", actionLabel + " · " + child.name);
    heading.tabIndex = -1;
    formHost.append(heading);
    if (handovers.has(key) && api.can("childCustody", false) && api.childCustody?.(child.id)?.pending) {
      formHost.append(element("p", "يوجد طلب تسليم بين الموظفين. عند تسجيل خروج الطفل سيُغلق الطلب.", "pc-custody-warning"));
    }
    const date = input("date", api.today, true);
    date.max = api.today;
    const time = input("time", api.currentTime(), true);
    const persons = [...new Set([child.guardian, ...(child.authorizedPersons || [])].filter(name => typeof name === "string" && name.trim()))];
    const handover = handovers.has(key);
    const person = handover ? select([["", "اختر المسؤول"], ...persons.map(value => [value, value])], "") : input("text");
    person.required = handover;
    const verified = handover ? element("input") : null;
    if (verified) {
      verified.type = "checkbox";
      verified.name = "collectionVerified";
      verified.required = true;
      verified.disabled = true;
      person.addEventListener("change", () => {
        verified.checked = false;
        verified.disabled = !person.value;
      });
    }
    const note = input("text", "", key === "leave");
    const save = makeForm(error => {
      if (!formHost.isConnected || api.branchKey !== branchKey || api.profile !== profileKey || !api.can("attendance",false) || !api.children.includes(child)) return;
      if (!eligible(child, api).some(([candidate]) => candidate === key)) {
        redraw("تغيّرت حالة الطفل. راجع الحركة المتاحة.");
        return;
      }
      if (handover && !persons.includes(person.value)) {
        error.textContent = "اختر شخصًا مخوّلًا باستلام الطفل.";
        return;
      }
      if (handover && !verified.checked) {
        error.textContent = "أكّد مطابقة هوية المستلم وتسليم الطفل إليه.";
        return;
      }
      if (key === "leave" && !note.value.trim()) {
        error.textContent = "اكتب سبب الإذن.";
        return;
      }
      const details = {date: date.value, time: time.value, person: person.value.trim(), note: note.value.trim()};
      if (handover) details.collectionVerified = true;
      if (!api.applyMove(key, child.id, details)) {
        error.textContent = "تعذّر التسجيل. راجع وقت الحركة وترتيبها وحالة الطفل وصلاحيات الموظف.";
        return;
      }
      redraw("تم تسجيل " + kind.label + " · " + child.name + " · " + time.value);
    }, confirmation);
    save.form.setAttribute("aria-label", kind.label);
    const when = element("div", undefined, "pc-when");
    when.append(labelled("تاريخ الحركة", date), labelled("وقت الحركة", time));
    const extra = panel("تعديل الوقت أو إضافة تفاصيل");
    extra.append(when);
    const fields = [];
    const companion = labelled(handover ? "من يستلم الطفل؟" : key === "back" ? "المرافق عند العودة (اختياري)" : "المرافق عند الوصول (اختياري)", person);
    const reason = labelled(key === "leave" ? "سبب الإذن" : "ملاحظة (اختياري)", note);
    if (handover) {
      fields.push(companion);
      const attestation = element("label", undefined, "pc-handover-check");
      attestation.append(verified, element("span", "تحقّقت من هوية المستلم وسلّمتُه الطفل."));
      fields.push(attestation);
      if (persons.length) {
        const help = panel("المستلم مش في القائمة؟");
        help.append(element("p", "خلي الطفل معاك وارجع لمشرف الوردية قبل التسليم."));
        fields.push(help);
      }
    } else extra.append(companion);
    if (key === "leave") fields.push(reason); else extra.append(reason);
    const instant = element("p", undefined, "pc-muted pc-movement-time");
    const showTime = () => {
      const stamp = element("bdi", time.value);
      instant.replaceChildren("وقت الحركة · " + (date.value === api.today ? "اليوم" : date.value) + " · ", stamp);
    };
    date.addEventListener("input", showTime);
    time.addEventListener("input", showTime);
    showTime();
    save.fields(...fields, instant, extra);
    save.form.addEventListener("invalid", event => {
      if (extra.contains(event.target)) extra.open = true;
    }, true);
    if (handover && !persons.length) {
      save.submit.disabled = true;
      formHost.append(element("p", "سجّل المسؤول المخوّل أولًا من تعديل بيانات الطفل.", "pc-error"));
    }
    if (key === "end") formHost.append(element("p", "تُنهي هذه الحركة الإقامة المفتوحة وتزيل الطفل من كشف الموجودين.", "pc-muted"));
    const buttons = element("div", undefined, "pc-move-actions");
    buttons.append(save.submit, button("إلغاء", cancel));
    save.form.append(buttons);
    formHost.append(save.form);
    host.replaceChildren(formHost);
    heading.focus();
  }

  function custodyPanel(child, host, api, redraw, focusPanel) {
    if (!api.can("childCustody", false) || typeof api.childCustody !== "function") return;
    const state = api.childCustody(child.id);
    if (!state) return;
    const section = element("section", undefined, "pc-custody");
    const title = element("h2", "المسؤول عن الطفل");
    title.id = "child-custody-heading";
    title.tabIndex = -1;
    section.setAttribute("aria-labelledby", title.id);
    section.append(title);
    host.append(section);
    if (focusPanel) {
      const contextName = element("p", child.name, "pc-custody-child");
      contextName.hidden = true;
      section.append(contextName);
      title.setAttribute("aria-describedby", "pc-profile-child-name");
      requestAnimationFrame(() => {
        if (!title.isConnected || document.querySelector("dialog[open]")) return;
        title.focus({preventScroll:true});
        const dock = document.querySelector(".dock")?.getBoundingClientRect();
        const bottom = dock?.height ? Math.min(window.innerHeight, dock.top) : window.innerHeight;
        const identity = host.querySelector("#pc-profile-child-name").getBoundingClientRect();
        const bounds = section.getBoundingClientRect();
        contextName.hidden = identity.top >= 0 && identity.bottom <= bottom && bounds.bottom - identity.top <= bottom;
        if (bounds.top < 0 || section.getBoundingClientRect().bottom > bottom) {
          section.scrollIntoView?.({block:"nearest", behavior:"instant"});
        }
      });
    }
    if (child.state !== "in") {
      const status = child.state === "leave" ? "الطفل خارج بإذن. تُستأنف المسؤولية عند عودته." :
        child.state === "closed" ? "انتهت إقامة الطفل." : "الطفل خارج الفرع.";
      section.append(element("p", status, "pc-muted"));
      return;
    }
    const {holder, pending, revision} = state;
    const employeeId = api.employeeFileId;
    const branchKey = api.branchKey, profile = api.profile;
    const current = element("p", undefined, "pc-custody-current");
    current.append(element("span", "الموظف المسؤول الآن"), element("strong", holder?.name || "لم يستلم أحد الطفل بعد"));
    section.append(current);
    if (pending) section.append(element("p", "بانتظار قبول " + pending.toName + ". تظل المسؤولية مع " + pending.fromName + ".", "pc-custody-warning"));
    if (!employeeId || !api.custodyStaff().some(staff => staff.id === employeeId)) {
      section.append(element("p", employeeId ? "حسابك غير متاح لاستلام الأطفال في هذا الفرع." : "حسابك غير مرتبط بملف موظف في هذا الفرع.", "pc-muted"));
      return;
    }
    const controls = element("div", undefined, "pc-custody-actions");
    const editor = element("div");
    const feedback = element("p", "", "pc-error");
    feedback.setAttribute("role", "alert");
    function execute(action, values = {}) {
      if (!section.isConnected || api.branchKey !== branchKey || api.profile !== profile || api.employeeFileId !== employeeId ||
          !api.can("attendance", false) || !api.can("childCustody", false) || !api.children.includes(child)) return;
      const result = api.changeChildCustody(child.id, action, {...values, requestId:pending?.id, branchKey, profile, revision});
      if (result.ok || api.childCustody(child.id)?.revision !== revision) redraw(result.message, true);
      else feedback.textContent = result.message;
    }
    function showForm(action, trigger) {
      const request = action === "request";
      let field;
      if (request) {
        const options = api.custodyStaff().filter(staff => staff.id !== employeeId);
        if (!options.length) {
          feedback.textContent = "لا يوجد موظف آخر متاح للاستلام في هذا الفرع.";
          return;
        }
        field = select([["", "اختر موظفًا"], ...options.map(staff => [staff.id, staff.name])], "");
      } else {
        field = input("text");
        field.maxLength = 400;
      }
      field.required = true;
      const caption = request ? "إرسال طلب التسليم" : action === "decline" ? "تأكيد رفض الطلب" : "تأكيد إلغاء الطلب";
      const form = makeForm(error => {
        const value = field.value.trim();
        if (!value) {
          error.textContent = request ? "اختر الموظف المستلم." : "اكتب سبب القرار.";
          field.focus();
          return;
        }
        execute(action, request ? {toId:value} : {reason:value});
      }, caption);
      form.form.setAttribute("aria-label", caption);
      form.fields(labelled(request ? "الموظف المستلم" : action === "decline" ? "سبب الرفض" : "سبب الإلغاء", field));
      const back = button("رجوع", () => {
        editor.replaceChildren();
        controls.hidden = false;
        feedback.textContent = "";
        trigger.focus();
      });
      const row = element("div", undefined, "pc-custody-actions");
      row.append(form.submit, back);
      form.form.append(row);
      controls.hidden = true;
      feedback.textContent = "";
      editor.replaceChildren(form.form);
      field.focus();
    }
    function addAction(action, label, primary) {
      const simple = action === "claim" || action === "accept";
      const trigger = button(label, () => simple ? execute(action) : showForm(action, trigger), primary);
      controls.append(trigger);
    }
    if (pending) {
      if (pending.toId === employeeId) {
        addAction("accept", "قبول استلام الطفل", true);
        addAction("decline", "رفض الطلب", false);
      } else if (pending.fromId === employeeId) addAction("cancel", "إلغاء طلب التسليم", false);
    } else if (!holder) addAction("claim", "استلمتُ الطفل", true);
    else if (holder.id === employeeId) addAction("request", "تسليم لموظف آخر", true);
    if (controls.childElementCount) section.append(controls, editor, feedback);
  }

  function profile(host, child, api, fromCare, notify, focusCustody = false) {
    const redraw = (message, focusPanel = false) => {
      host.replaceChildren();
      profile(host, child, api, fromCare, message, focusPanel);
    };
    host.append(link(fromCare ? "كشف الإقامة" : "العودة إلى الحضور", fromCare ? "care" : "attendance", "pc-link pc-back nav-control nav-back"));
    const identity = element("header", undefined, "pc-identity");
    const who = element("div", undefined, "pc-identity-name");
    const title = heading(who, child.name);
    title.id = "pc-profile-child-name";
    const sub = element("p", groups[child.group] + " · ", "pc-sub");
    const id = element("bdi", child.id);
    sub.append(id);
    who.append(sub);
    identity.append(initials(child), who, stateBadge(child, api));
    host.append(identity);
    const fileLinks=element("nav",undefined,"pc-file-links");
    fileLinks.setAttribute("aria-label","مرفقات الطفل ووسائل التواصل");
    for (const [section,grant,title,graphic] of [["attachments","attachmentView","مرفقات الطفل","paperclip"],["contacts","contactView","تواصل الأسرة","people"]]) {
      if (!api.can(grant,false)) continue;
      const entry=link(title,childPath("child",child)+"/"+section+(fromCare?"/care":""),"pc-file-entry");
      if (graphic==="paperclip") {
        const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
        const path=document.createElementNS(svg.namespaceURI,"path");
        svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
        path.setAttribute("d","m8 12 6.5-6.5a3.5 3.5 0 0 1 5 5l-8 8a5 5 0 0 1-7-7L13 3m-6 11 8-8");svg.append(path);entry.prepend(svg);
      } else entry.prepend(api.icon(graphic));
      fileLinks.append(entry);
    }
    if(fileLinks.childElementCount) host.append(fileLinks);
    if (notify) {
      const message = element("p", notify, "pc-notice");
      message.setAttribute("role", "status");
      host.append(message);
      if (!focusCustody) title.focus();
    }
    custodyPanel(child, host, api, redraw, focusCustody);
    const entries = historyFor(child, api, true);
    const episode = element("section", undefined, "pc-section pc-episode");
    episode.append(element("h2", child.group === "resident" ? "حركة الإقامة" : "حركة الزيارة النهارية"));
    const lastStart = entries.find(event => entryStartsEpisode(event, child));
    const start = lastStart ? [lastStart.date || api.today, lastStart.time].filter(Boolean).join(" · ") : child.group === "resident" ? child.admissionDate : "";
    if (start) episode.append(element("p", (child.group === "resident" ? "بداية الإقامة" : "آخر وصول مسجّل") + " · " + start, "pc-muted"));
    const endType = child.group === "resident" ? "end" : "dayEnd";
    const lastEnd = entries.find(event => event.kind === endType);
    if (lastEnd && (child.state === "closed" || child.state === "out")) {
      episode.append(element("p", "آخر مغادرة مسجّلة · " + [lastEnd.date || api.today, lastEnd.time].filter(Boolean).join(" · "), "pc-muted"));
    }
    if (child.state === "leave") episode.append(element("p", "يبقى ملف الإقامة مفتوحًا خلال الإذن.", "pc-muted"));
    const controls = element("div", undefined, "pc-actions");
    const formArea = element("div");
    const actionIcons = {arrival:"arrive", dayEnd:"exit", leave:"history", back:"arrive", end:"exit"};
    const canMove = api.can("attendance") && api.act("attendance","save");
    for (const [key] of (canMove ? eligible(child, api) : [])) {
      const action = button(moveLabels[key][0], () => {
        controls.hidden = true;
        movement(child, key, formArea, api, redraw, () => {
          formArea.replaceChildren();
          controls.hidden = false;
          action.focus();
        });
      }, controls.childElementCount === 0);
      if (actionIcons[key]) action.prepend(api.icon(actionIcons[key]));
      controls.append(action);
    }
    if (controls.childElementCount) episode.append(controls, formArea);
    else episode.append(element("p", child.state === "closed" ? "اكتملت الإقامة. تفاصيل الوردية والمغادرة محفوظة في السجل." : "لا توجد حركة متاحة لهذا الحساب في الحالة الحالية.", "pc-muted"));
    host.append(episode);
    metadata(child, host, api, redraw);
    const related = element("div", undefined, "pc-actions");
    if (api.can("observations",false)) related.append(link("المتابعة اليومية والسلوك","observations/"+encodeURIComponent(child.id)));
    if(related.childElementCount) host.append(related);
    const timeline = element("section", undefined, "pc-section pc-timeline");
    const listHead = element("div", undefined, "pc-list-heading");
    listHead.append(element("h2", "سجل الطفل"));
    if (api.authorized("export")) listHead.append(link("فتح ملف المغادرة", childPath("departure", child) + (fromCare ? "/care" : "")));
    timeline.append(listHead);
    const kinds = new Map();
    for (const event of entries) {
      const key = eventType(event);
      if (!kinds.has(key)) kinds.set(key, api.kinds[key]?.label || typeName(key, event.typeLabel));
    }
    if (kinds.size > 1) {
      const filter = select([["", "جميع الأحداث"], ...kinds]);
      const count = element("p", "", "pc-muted");
      count.setAttribute("role", "status");
      const history = element("div");
      const refresh = () => {
        const visible = historyFor(child, api, true).filter(event => !filter.value || eventType(event) === filter.value);
        history.replaceChildren();
        appendTimeline(history, visible, api);
        count.textContent = "عدد الأحداث · " + visible.length;
      };
      filter.addEventListener("change", refresh);
      timeline.append(labelled("نوع الحدث", filter), count, history);
      refresh();
    } else appendTimeline(timeline, entries, api);
    host.append(timeline);
  }

  function entryStartsEpisode(event, child) {
    return child.group === "resident" ? ["admission", "admit", "residentStart", "residence", "register", "registration"].includes(event.kind) : event.kind === "arrival";
  }

  function rangeStart(end, days) {
    const first = new Date(end + "T00:00:00Z");
    first.setUTCDate(first.getUTCDate() - days + 1);
    return first.toISOString().slice(0, 10);
  }

  function policyEditor(api, policy, types, changed) {
    const setup = panel("إعداد ملف المغادرة للفرع");
    const days = input("number", String(policy.days), true);
    days.min = "0";
    days.step = "1";
    days.max = String(Math.floor((Date.parse(api.today + "T00:00:00Z") - Date.parse("0001-01-01T00:00:00Z")) / 86400000) + 1);
    const chosen = select([["", "جميع الأحداث"], ...types], policy.kind);
    const outcome = element("p", "", "pc-notice");
    outcome.setAttribute("role", "status");
    const describe = values => (values.days ? "آخر " + values.days + " أيام" : "السجل كاملًا") + " · " + (types.get(values.kind) || "جميع الأحداث");
    const save = makeForm(error => {
      if (!api.authorized("settings")) {
        error.textContent = "يحتاج تعديل الإعداد إلى صلاحية الإعدادات المركزية.";
        return;
      }
      const value = days.valueAsNumber;
      if (!Number.isSafeInteger(value) || value < 0 || value > Number(days.max)) {
        error.textContent = "أدخل عدد أيام صحيحًا أو اكتب 0 للسجل كاملًا.";
        return;
      }
      const previous = describe(policy);
      policy.days = value;
      policy.kind = chosen.value;
      api.log("تعديل إعداد", "سياسة ملف المغادرة", previous, describe(policy));
      changed();
      outcome.textContent = "حُفظ الإعداد ويُستخدم عند فتح ملفات المغادرة في الفرع.";
    }, "حفظ إعداد الفرع");
    save.fields(labelled("عدد الأيام الافتراضي (0 للسجل كاملًا)", days), labelled("نوع الحدث الافتراضي", chosen));
    setup.append(element("p", "تُحسب الأيام حتى تاريخ التقرير شاملًا. يمكن تغيير الفترة في نسخة التقرير المفتوحة.", "pc-muted"), save.form, outcome);
    return setup;
  }

  function departure(host, child, api, fromCare) {
    host.append(link("العودة إلى ملف الطفل", childPath("child", child) + (fromCare ? "/care" : ""), "pc-link nav-control nav-back"));
    heading(host, "ملف المغادرة", child.name);
    const branchKey = api.branchKey, profile = api.profile;
    const accessible=()=>host.isConnected && branchKey===api.branchKey && profile===api.profile && api.can("attendance",false) && api.can("export",false) && api.children.includes(child);
    const settings = panel("تحديد الفترة والأحداث");
    const from = input("date");
    const to = input("date");
    const policy = api.session("departure-policy", {days: 0, kind: ""});
    const types = new Map(Object.entries(api.kinds).map(([key, value]) => [key, value.label]));
    for (const event of api.events) {
      if (event.childId == null || event.internal || event.scope === "audit") continue;
      const key = eventType(event);
      if (!types.has(key)) types.set(key, typeName(key, event.typeLabel));
    }
    if (policy.kind && !types.has(policy.kind)) types.set(policy.kind, typeName(policy.kind));
    const filter = select([["", "جميع الأحداث"], ...types]);
    const choice = select([["all", "السجل كاملًا"], ["range", "فترة محددة"]]);
    const range = element("div", undefined, "pc-fields");
    range.hidden = true;
    range.append(labelled("من تاريخ", from), labelled("إلى تاريخ", to));
    settings.append(labelled("الفترة الزمنية", choice), range, labelled("نوع الحدث", filter));
    const paper = element("article", undefined, "pc-print-sheet");
    const actions=element("div",undefined,"pc-actions");
    let share,shareLines=[],sharedEvents=[];
    const notice = element("p", "", "pc-error");
    notice.setAttribute("role", "alert");
    const print = button("طباعة أو حفظ PDF", () => {
      if (!accessible()) return;
      if (!refresh()) return;
      api.log?.("تصدير", "فتح طباعة ملف المغادرة · " + child.name,"","معاينة الطباعة","export",{document:{type:"departure",id:child.id,number:child.id,permission:"export"}});
      window.print();
    }, true);
    actions.append(print);
    if (window.PalmDocumentTools) {
      share=button("مشاركة ملف المغادرة",()=>{
        if (!accessible() || !refresh()) return;
        const events=sharedEvents.slice();
        const canAccess=()=>{
          if(!accessible())return false;
          const permitted=new Set(api.events);
          return events.every(event=>permitted.has(event));
        };
        window.PalmDocumentTools.open("share",api,{branchKey,permission:"export",canAccess,
          document:{type:"departure",id:child.id,number:child.id,label:"ملف المغادرة · "+child.name,date:api.today,
            employee:api.employee,branch:api.branch,childId:child.id,permission:"export",lines:shareLines}});
      });
      actions.append(share);
    }
    function refresh() {
      const custom = choice.value === "range";
      range.hidden = !custom;
      from.max = custom ? to.value : "";
      to.min = custom ? from.value : "";
      const invalid = custom && (!from.value || !to.value || from.value > to.value);
      print.disabled = invalid;
      if (share) share.disabled=invalid;
      shareLines=[];sharedEvents=[];
      paper.replaceChildren();
      notice.textContent = invalid ? "حدّد بداية الفترة ونهايتها بترتيب صحيح." : "";
      if (invalid) return false;
      const selected = historyFor(child,api).filter(event => {
        const date = event.date || api.today;
        return (!custom || date >= from.value && date <= to.value) && (!filter.value || filter.value === eventType(event));
      });
      paper.append(element("h2", "ملف المغادرة · " + child.name));
      const facts = element("dl", undefined, "pc-facts");
      const values = [["رقم الملف", child.id], ["نوع الرعاية", groups[child.group]], ["الحالة الحالية", states[child.state]],
        ["المخوّل بالاستلام", child.guardian || "غير مسجّل"], ["الفترة", custom ? from.value + " — " + to.value : "السجل كاملًا"],
        ["الأحداث", filter.value ? types.get(filter.value) : "جميع الأحداث"], ["عدد الأحداث", selected.length]];
      if (api.branchName) values.unshift(["الفرع", api.branchName]);
      if (child.birthDate) values.push(["تاريخ الميلاد", child.birthDate]);
      values.push(["أعدّه", api.employee], ["تاريخ المعاينة", api.today]);
      for (const [label, value] of values) facts.append(element("dt", label), element("dd", value));
      paper.append(facts, element("h3", "تسلسل الأحداث"));
      sharedEvents=selected.reverse();
      shareLines=values.map(([label,value])=>({label,value:String(value)}));
      for (const event of sharedEvents) {
        const title=kindTitle(event,api);
        shareLines.push({label:[event.date||api.today,event.time,title].filter(Boolean).join(" · "),value:eventDetails(event,title).join(" · ")});
      }
      appendTimeline(paper, sharedEvents, api, "لا توجد أحداث مطابقة ضمن هذه الفترة.");
      return true;
    }
    function applyPolicy() {
      choice.value = policy.days > 0 ? "range" : "all";
      from.value = policy.days > 0 ? rangeStart(api.today, policy.days) : "";
      to.value = policy.days > 0 ? api.today : "";
      filter.value = policy.kind;
      refresh();
    }
    for (const field of [from, to, filter, choice]) field.addEventListener("change", refresh);
    host.append(settings, notice, actions, paper);
    if (api.authorized("settings")) host.append(policyEditor(api, policy, types, applyPolicy));
    applyPolicy();
  }

  function render(route, host, api) {
    const [view, encodedId, origin, parent] = route.replace(/^#/, "").split("/");
    const wrapper = element("div", undefined, "pc-children");
    host.replaceChildren(wrapper);
    if (view === "departure" && !api.authorized("export")) {
      heading(wrapper, "ملف المغادرة", "هذا الحساب لا يملك صلاحية تصدير ملف الطفل.");
      wrapper.append(link("العودة إلى الحضور", "attendance", "pc-link nav-control nav-back"));
      return;
    }
    if (view === "attendance" || !encodedId) {
      directory(wrapper, api, view === "departure" ? "departure" : "child");
      return;
    }
    let child;
    try {
      const id = decodeURIComponent(encodedId);
      child = api.children.find(item => String(item.id) === id);
    } catch {
      child = undefined;
    }
    if (!child) {
      heading(wrapper, "ملف الطفل", "لم نعثر على هذا الملف في الفرع.");
      wrapper.append(link("العودة إلى الحضور", "attendance", "pc-link nav-control nav-back"));
      return;
    }
    const fromCare = origin === "care" && api.authorized("care");
    if (view === "child" && ["attachments","contacts"].includes(origin)) {
      const files=origin==="attachments";
      if (!api.can("attendance",false) || !api.can(files?"attachmentView":"contactView",false)) {
        heading(wrapper,"صلاحية الوصول","هذه الشاشة خارج صلاحيات الحساب الحالي.");
        return;
      }
      wrapper.append(link("العودة إلى ملف الطفل",childPath("child",child)+(parent==="care" && api.can("care",false)?"/care":"")));
      heading(wrapper,files?"مرفقات الطفل":"تواصل الأسرة",child.name+" · "+child.id);
      const target=element("div");wrapper.append(target);
      const entity={entityType:"child",entityId:String(child.id),entityLabel:child.name,parentGrant:"attendance"};
      if (files) window.PalmAttachments.render(target,api,entity);
      else window.PalmContacts.renderEntity(target,api,entity);
    } else if (view === "departure") departure(wrapper, child, api, fromCare);
    else if (origin === "custody" && !api.can("childCustody", false)) {
      heading(wrapper, "المسؤول عن الطفل", "لا يملك حسابك صلاحية متابعة تسليم الطفل بين الموظفين.");
      wrapper.append(link("العودة إلى ملف الطفل", childPath("child",child)));
    } else profile(wrapper, child, api, fromCare, undefined, origin === "custody");
  }

  window.PalmChildren = {render, routes};
})();
