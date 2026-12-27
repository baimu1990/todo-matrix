/* Calendar days are local civil dates. Task times are instants in milliseconds. */
function createJournal(app) {
  "use strict";
  const $ = id => document.getElementById(id);
  const labels = { start: "立项", note: "内容记录", milestone: "关键突破", finish: "完成", plan: "计划" };
  const priorities = ["milestone", "finish", "plan", "start", "note"];
  const pad = n => String(n).padStart(2, "0");
  function dayKey(d) {
    return String(d.getFullYear()).padStart(4, "0") + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  const dateOf = key => new Date(key + "T12:00:00");
  const today = () => dayKey(new Date());
  const validTime = ms => Number.isFinite(ms) && ms > 0 && Number.isFinite(new Date(ms).getTime());
  const dateKey = ms => validTime(ms) ? dayKey(new Date(ms)) : "";
  function clock(ms) {
    const d = new Date(ms);
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function dateTime(ms) {
    return validTime(ms) ? dateKey(ms) + "T" + clock(ms) : "";
  }
  function elapsed(t) {
    if (!validTime(t.createdAt) || (t.done && !validTime(t.doneAt))) return "";
    const minutes = Math.floor(((t.done ? t.doneAt : Date.now()) - t.createdAt) / 60000);
    if (minutes < 0) return "";
    if (!minutes) return "不足 1 分钟";
    const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60), mins = minutes % 60;
    return [days && days + " 天", hours && hours + " 小时", mins && mins + " 分钟"].filter(Boolean).join(" ");
  }
  function durationText(t) {
    const value = elapsed(t);
    if (value) return (t.done ? "历时 " : "已进行 ") + value;
    return !validTime(t.createdAt) ? "待补录立项时间" : "待补录完成时间";
  }
  function entries(t) { return Array.isArray(t.entries) ? t.entries : []; }
  function events(t) {
    const items = entries(t).map(entry => ({t, entry, kind: entry.kind, day: entry.day, text: entry.text}));
    if (validTime(t.createdAt)) items.push({t, kind:"start", day:dateKey(t.createdAt), time:t.createdAt});
    if (t.done && validTime(t.doneAt)) items.push({t, kind:"finish", day:dateKey(t.doneAt), time:t.doneAt});
    return items;
  }
  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, label, fn) {
    const b = node("button", cls, label);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }

  let selectedDay = today(), filterId = null, taskId = null, editId = null;
  let baseDay, currentEntry, returnFocus, oldTimes;
  function taskButton(t) {
    const b = button("log-button", "", () => openJournal(t.id, today(), b));
    b.title = "查看任务周期、记录与关键突破";
    b.setAttribute("aria-label", t.text + " 的任务记录");
    b.innerHTML = '<svg viewBox="0 0 20 20"><rect x="3" y="2" width="14" height="16" rx="1.5"/><path d="M7 7h6m-6 4h4"/></svg>';
    const count = entries(t).length;
    b.append(node("span", "", count ? String(count) : "记录"));
    if (count) b.classList.add("has-entries");
    return b;
  }
  function summary(t) {
    const b = button("log-summary", durationText(t), () => openJournal(t.id, today(), b, !elapsed(t)));
    b.title = elapsed(t) ? "查看任务周期及记录" : "点击补录历史时间";
    b.dataset.task = t.id;
    return b;
  }

  // Calendar and daybook
  function showCalendar(on) {
    $("mainGrid").hidden = on;
    $("calendarView").hidden = !on;
    $("showMatrix").setAttribute("aria-pressed", String(!on));
    $("showCalendar").setAttribute("aria-pressed", String(on));
    if (on) renderCalendar();
  }
  function selectDay(key, focus) {
    selectedDay = key;
    renderCalendar();
    if (focus) $("days").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  function stepMonth(change) {
    const d = dateOf(selectedDay), day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + change);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    selectDay(dayKey(d));
  }
  function focusDay(t) {
    const days = events(t).map(e => e.day).sort();
    return days.filter(key => key <= today()).pop() || days[0] || today();
  }
  function populateSelect(select, selected, first) {
    select.textContent = "";
    if (first) select.add(new Option(first, ""));
    for (const done of [false, true]) {
      const group = node("optgroup");
      group.label = done ? "已完成" : "进行中";
      const list = app.todos().filter(t => !!t.done === done);
      if (done) list.sort((a,b) => (b.doneAt || 0) - (a.doneAt || 0));
      for (const t of list) group.append(new Option(t.text, t.id));
      if (list.length) select.append(group);
    }
    if (selected && app.find(Number(selected))) select.value = String(selected);
    select.disabled = app.todos().length === 0;
  }
  function inRange(t, key) {
    const start = dateKey(t.createdAt), end = t.done ? dateKey(t.doneAt) : today();
    return !!start && !!end && start <= key && key <= end;
  }
  let gridRows = 0, maxLines = 0;
  function lineCount() {
    return Math.max(1, Math.min(4, Math.floor(($("days").clientHeight / gridRows - 33) / 20)));
  }
  function renderCalendar() {
    if ($("calendarView").hidden) return;
    const d = dateOf(selectedDay), year = d.getFullYear(), month = d.getMonth();
    const task = app.find(filterId);
    if (!task) filterId = null;
    const byDay = new Map();
    for (const t of task ? [task] : app.todos()) {
      for (const event of events(t)) {
        if (!byDay.has(event.day)) byDay.set(event.day, []);
        byDay.get(event.day).push(event);
      }
    }
    $("monthHeading").textContent = year + " 年 " + (month + 1) + " 月";
    populateSelect($("taskFilter"), filterId, "全部任务");
    $("spanLegend").hidden = !(task && elapsed(task));
    const first = new Date(year, month, 1, 12);
    const offset = (first.getDay()+6) % 7;
    const count = new Date(year, month+1, 0).getDate();
    gridRows = Math.ceil((offset + count) / 7);
    const grid = $("days");
    grid.style.gridTemplateRows = "repeat(" + gridRows + ",minmax(0,1fr))";
    maxLines = lineCount();
    grid.textContent = "";
    const now = today();
    for (let i=0; i<gridRows*7; i++) {
      const date = new Date(year, month, 1 - offset + i, 12), key = dayKey(date);
      const list = byDay.get(key) || [];
      const cell = button("day", "", () => selectDay(key, true));
      cell.dataset.day = key;
      cell.setAttribute("aria-pressed", String(key === selectedDay));
      cell.setAttribute("aria-label", key + "，" + list.length + " 条事件");
      if (date.getMonth() !== month) cell.classList.add("adjacent");
      if (key === now) cell.setAttribute("aria-current", "date");
      if (task && inRange(task,key)) cell.classList.add("in-range");
      const head = node("span", "day-top");
      head.append(node("b", "", date.getDate()));
      if (list.length > maxLines) head.append(node("small", "", "+" + (list.length - maxLines)));
      cell.append(head);
      const sorted = list.slice().sort((a,b) => priorities.indexOf(a.kind) - priorities.indexOf(b.kind));
      for (const e of sorted.slice(0,maxLines)) {
        const strip = node("span", "strip " + e.kind, e.text || e.t.text);
        strip.title = labels[e.kind] + " · " + e.t.text + (e.text ? "\n" + e.text : "");
        cell.append(strip);
      }
      grid.append(cell);
    }
    renderAgenda(d, task, byDay.get(selectedDay) || []);
  }
  function renderAgenda(d, task, items) {
    const isToday = selectedDay === today();
    $("dayHeading").textContent = (d.getMonth()+1) + " 月 " + d.getDate() + " 日";
    $("dayHeading").append(node("span", "", (isToday ? "今天 · " : "") + "周" + "日一二三四五六"[d.getDay()]));
    const list = $("dayList");
    list.textContent = "";
    list.scrollTop = 0;
    if (task) {
      const card = button("task-card", "", () => openJournal(task.id, selectedDay, card));
      card.append(node("strong", "", task.text), node("span", "", durationText(task)),
        node("small","",(dateKey(task.createdAt) || "立项待补录") + " → " +
          (task.done ? (dateKey(task.doneAt) || "完成待补录") : "至今")));
      list.append(card);
    }
    if (!items.length) list.append(node("p", "quiet", "当天暂无记录"));
    const rank = e => e.kind === "start" ? 0 : e.kind === "finish" ? 2 : 1;
    for (const e of items.slice().sort((a,b)=>rank(a)-rank(b))) {
      const row = button("day-event " + e.kind, "", () => {
        openJournal(e.t.id, selectedDay, row);
        const selector = e.entry ? '[data-entry="' + e.entry.id + '"]' : "." + e.kind;
        const moment = $("timeline").querySelector(selector);
        if (moment) moment.scrollIntoView({block:"nearest"});
      });
      row.append(node("span", "event-label", labels[e.kind] + (e.time ? " · " + clock(e.time) : "")));
      if (!task) row.append(node("strong", "", e.t.text));
      if (e.text) row.append(node("span","event-text",e.text));
      if (e.kind === "finish") row.append(node("span","event-duration",durationText(e.t)));
      list.append(row);
    }
    if (!task) {
      const underway = app.todos().filter(t => !items.some(e=>e.t===t) &&
        (isToday ? !t.done : inRange(t,selectedDay)));
      if (underway.length) {
        list.append(node("h3","subheading","当日进行中 · " + underway.length));
        for (const t of underway) {
          const row = button("day-task", "", () => openJournal(t.id, selectedDay, row));
          const time = node("small","",durationText(t));
          time.dataset.task = t.id;
          row.append(node("strong", "", t.text), time);
          list.append(row);
        }
      }
    }
    const select = $("entryTask");
    populateSelect(select, filterId || select.value, app.todos().length ? "选择要记录的任务" : "请先在四象限添加任务");
    select.hidden = !!task;
    $("writeDay").disabled = !select.value;
  }

  $("showMatrix").onclick = () => showCalendar(false);
  $("showCalendar").onclick = () => showCalendar(true);
  $("prevMonth").onclick = () => stepMonth(-1);
  $("nextMonth").onclick = () => stepMonth(1);
  $("todayBtn").onclick = () => selectDay(today());
  $("taskFilter").onchange = function () {
    filterId = Number(this.value) || null;
    const t = app.find(filterId);
    selectDay(t ? focusDay(t) : selectedDay);
  };
  $("entryTask").onchange = function () { $("writeDay").disabled = !this.value; };
  $("writeDay").onclick = function () { openJournal(Number($("entryTask").value), selectedDay, this); };
  new ResizeObserver(() => {
    if (gridRows && !$("calendarView").hidden && lineCount() !== maxLines) renderCalendar();
  }).observe($("days"));

  // Start and finish times
  function drawTimes(t) {
    $("startedAt").textContent = dateTime(t.createdAt).replace("T"," ") || "待补录";
    $("finishedAt").textContent = t.done ? dateTime(t.doneAt).replace("T"," ") || "待补录" : "进行中";
    $("durationLabel").textContent = t.done ? "总历时" : "已进行";
    $("duration").textContent = elapsed(t) || "时间待补录";
    $("editTime").textContent = elapsed(t) ? "调整时间" : "补录时间";
  }
  function timeEdit(on) {
    $("timeForm").hidden = !on;
    $("timeSummary").hidden = on;
    $("timeError").textContent = "";
    if (!on) return;
    const t = app.find(taskId);
    oldTimes = {createdAt:t.createdAt, doneAt:t.doneAt, done:t.done};
    $("startField").value = dateTime(t.createdAt);
    $("endField").value = t.done ? dateTime(t.doneAt) : "";
    $("endLabel").hidden = !t.done;
    $("endField").disabled = !t.done;
    $("startField").max = $("endField").max = dateTime(Date.now());
    $("startField").focus();
  }
  function timesDirty() {
    return !$("timeForm").hidden && ($("startField").value !== dateTime(oldTimes.createdAt) ||
      (oldTimes.done && $("endField").value !== dateTime(oldTimes.doneAt)));
  }
  $("editTime").onclick = () => timeEdit(true);
  $("cancelTime").onclick = () => timeEdit(false);
  function fieldValue(field, old) {
    if (!field.value) return NaN;
    // Keep original seconds and milliseconds if the user left a timestamp unchanged.
    if (field.value === dateTime(old)) return old;
    const ms = Date.parse(field.value);
    return dateTime(ms) === field.value ? ms : NaN;
  }
  $("timeForm").onsubmit = function (event) {
    event.preventDefault();
    const t = app.find(taskId);
    const start = fieldValue($("startField"), t.createdAt);
    const end = fieldValue($("endField"), t.doneAt);
    const error = $("timeError");
    if (t.done !== oldTimes.done || t.createdAt !== oldTimes.createdAt || t.doneAt !== oldTimes.doneAt) {
      error.textContent = "任务时间已变化，请取消后重新调整。"; return;
    }
    if (!validTime(start) || (t.done && !validTime(end))) {
      error.textContent = "请填写完整有效的日期和时间。"; return;
    }
    if (start > Date.now() || (t.done && end > Date.now())) {
      error.textContent = "立项或完成时间不能晚于现在。将来的安排可以记为计划。"; return;
    }
    if (t.done && end < start) { error.textContent = "完成时间不能早于立项时间。"; return; }
    const changes = {createdAt:start};
    if (t.done) changes.doneAt = end;
    if (app.update(taskId, changes)) timeEdit(false);
  };

  // Journal editor: rerender the history independently so archive timers never replace a draft.
  const kinds = $("entryForm").elements.kind;
  function entryChanged() {
    return currentEntry ? ($("entryText").value !== currentEntry.text || $("entryDay").value !== currentEntry.day ||
      kinds.value !== currentEntry.kind) : !!$("entryText").value.trim();
  }
  function discardIfNeeded(changed, fn) {
    if (!changed) { fn(); return; }
    app.confirm({title:"放弃未保存的修改？", message:"放弃后将丢失当前修改。", okText:"放弃修改", onOk:fn});
  }
  function resetEditor(entry) {
    currentEntry = entry || null;
    editId = entry ? entry.id : null;
    $("entryText").value = entry ? entry.text : "";
    $("entryDay").value = entry ? entry.day : baseDay;
    kinds.value = entry ? entry.kind : baseDay > today() ? "plan" : "note";
    $("entryHeading").textContent = entry ? "编辑记录" : "写记录";
    $("saveEntry").textContent = entry ? "保存修改" : "保存记录";
    $("cancelEntry").hidden = !entry;
    $("entryError").textContent = "";
    $("saveHint").textContent = "⌘ + Enter 保存";
    updatePrompt();
  }
  function updatePrompt() {
    $("entryText").placeholder = {
      note:"记下今天做了什么、得到了什么结果…",
      milestone:"突破了什么难点？它改变了什么？",
      plan:"准备在这一天做什么？"
    }[kinds.value];
  }
  $("entryForm").addEventListener("input", () => {
    $("saveHint").textContent = "⌘ + Enter 保存";
    $("entryError").textContent = "";
  });
  $("entryForm").addEventListener("change", updatePrompt);
  $("entryText").onkeydown = e => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      $("saveEntry").click();
    }
  };
  $("cancelEntry").onclick = () => discardIfNeeded(entryChanged(), () => resetEditor());
  $("entryForm").onsubmit = function (event) {
    event.preventDefault();
    const t = app.find(taskId);
    const day = $("entryDay").value, text = $("entryText").value.trim(), kind = kinds.value;
    const error = $("entryError");
    if (!day || day.length !== 10 || dayKey(dateOf(day)) !== day) {
      error.textContent = "请选择有效的记录日期。"; return;
    }
    if (!text) { error.textContent = "请先填写记录内容。"; $("entryText").focus(); return; }
    const list = entries(t).slice();
    if (editId !== null) {
      const index = list.findIndex(item => item.id === editId);
      if (index < 0 || JSON.stringify(list[index]) !== JSON.stringify(currentEntry)) {
        error.textContent = "原记录已变化，请先复制草稿，取消编辑后再试。"; return;
      }
      list[index] = Object.assign({}, list[index], {day,kind,text});
    } else {
      const id = list.reduce((max,item)=>Math.max(max,item.id),0) + 1;
      list.push({id, day, kind, text});
    }
    if (!app.update(taskId, {entries:list})) return;
    const savedId = editId === null ? list[list.length-1].id : editId;
    if (editId === null) baseDay = day;
    if (!$("calendarView").hidden) selectDay(day);
    resetEditor();
    $("saveHint").textContent = "✓ 已保存";
    const saved = $("timeline").querySelector('[data-entry="' + savedId + '"]');
    if (saved) saved.scrollIntoView({block:"nearest"});
  };
  function deleteEntry(entry) {
    app.confirm({
      title:"删除这条记录？",
      message:entry.day + " 的「" + labels[entry.kind] + "」也会从日历移除，无法撤销。",
      okText:"删除",
      onOk:() => {
        const task = app.find(taskId);
        if (!task) return;
        const list = entries(task);
        if (JSON.stringify(list.find(item => item.id === entry.id)) !== JSON.stringify(entry)) {
          app.confirm({title:"未删除记录", message:"这条记录已变化，请重新查看。"});
          return;
        }
        if (app.update(taskId, {entries:list.filter(e=>e.id !== entry.id)}) && editId === entry.id) resetEditor();
      }
    });
  }
  function jumpTo(day) {
    const id = taskId;
    requestClose(() => {
      filterId = id;
      selectedDay = day;
      showCalendar(true);
    });
  }
  function drawHistory(t) {
    const list = $("timeline");
    list.textContent = "";
    const items = events(t);
    const order = e => e.kind === "start" ? -1 : e.kind === "finish" ? Infinity : e.entry.id;
    items.sort((a,b) => b.day.localeCompare(a.day) || order(b)-order(a));
    if (!items.length) list.append(node("p","quiet","还没有记录。可以先补录立项时间，或直接写下进展。"));
    for (const e of items) {
      const item = node("div", "moment " + e.kind);
      const header = node("div", "moment-header");
      const date = button("moment-date", e.day + (e.time ? " " + clock(e.time) : ""), () => jumpTo(e.day));
      date.title = "在日历中查看这一天";
      header.append(node("strong", "", labels[e.kind]), date);
      item.append(header);
      if (e.entry) {
        item.dataset.entry = e.entry.id;
        const actions = node("div","moment-actions");
        actions.append(button("link","编辑",() => discardIfNeeded(entryChanged(),()=>{
          resetEditor(e.entry);
          $("entryText").focus();
        })), button("link danger","删除",() => deleteEntry(e.entry)));
        item.append(node("div", "event-text", e.text), actions);
      }
      list.append(item);
    }
  }
  function updateJournal() {
    const t = app.find(taskId);
    $("openMonth").disabled = !t;
    if (!t) {
      if (!entryChanged() && !timesDirty()) { closeJournal(); return; }
      $("entryError").textContent = "任务已在其他窗口移除。请复制草稿后关闭。";
      $("saveEntry").disabled = true;
      $("editTime").disabled = true;
      timeEdit(false);
      $("timeline").textContent = "";
      return;
    }
    $("taskInfo").textContent = app.meta[t.quad].label + "  /  " + (t.done ? "已完成" : "进行中");
    $("journalTitle").textContent = t.text;
    drawTimes(t);
    drawHistory(t);
  }
  function openJournal(id, day, source, editTimes) {
    if (!app.find(id)) return;
    taskId = id;
    $("saveEntry").disabled = false;
    $("editTime").disabled = false;
    returnFocus = source;
    baseDay = day;
    $("app").inert = true;
    $("journalModal").hidden = false;
    updateJournal();
    resetEditor();
    timeEdit(!!editTimes);
    if (!editTimes) $("entryText").focus({preventScroll:true});
    $("timeline").scrollTop = 0;
    $("journalModal").querySelector(".journal-scroll").scrollTop = 0;
  }
  function closeJournal() {
    $("journalModal").hidden = true;
    $("app").inert = false;
    taskId = null;
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({preventScroll:true});
  }
  function requestClose(after) {
    discardIfNeeded(entryChanged() || timesDirty(), () => { closeJournal(); if (after) after(); });
  }
  $("openMonth").onclick = () => jumpTo(focusDay(app.find(taskId)));
  $("closeJournal").onclick = () => requestClose();
  $("journalModal").onclick = e => { if (e.target === $("journalModal")) requestClose(); };
  function escape() {
    if ($("journalModal").hidden) return false;
    requestClose();
    return true;
  }
  function render() {
    renderCalendar();
    if (!$("journalModal").hidden) updateJournal();
  }
  let currentDay = today();
  function tick() {
    const now = today();
    if (currentDay !== now) {
      if (selectedDay === currentDay) selectedDay = now;
      currentDay = now;
      $("dateLabel").textContent = new Date().toLocaleDateString("en-US", {weekday:"short",month:"short",day:"numeric"});
      renderCalendar();
    }
    for (const item of document.querySelectorAll(".log-summary, .day-task small")) {
      const t = app.find(Number(item.dataset.task));
      if (t && !t.done) item.textContent = durationText(t);
    }
    if (app.find(taskId)) drawTimes(app.find(taskId));
    if (filterId && !$("calendarView").hidden) {
      const span = $("dayList").querySelector(".task-card span");
      if (span) span.textContent = durationText(app.find(filterId));
    }
  }
  window.setInterval(tick, 60000);
  window.addEventListener("focus", tick);
  return {render, escape, button:taskButton, summary};
}
