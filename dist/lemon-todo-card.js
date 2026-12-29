const CARD_TAG = "lemon-todo-card";
const DEFAULT_DAYS = 30;
const UNCATEGORIZED = "기타";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const DAY_MS = 24 * 60 * 60 * 1000;

const PRESETS = {
  todo: { icon: "mdi:format-list-checks", color: "#1878bd", item_name: "할 일" },
  memory: { icon: "mdi:bookmark-outline", color: "#6250a8", item_name: "기억" },
  calendar: { icon: "mdi:calendar-blank-outline", color: "#b86800", item_name: "일정" },
};

// ── 날짜 ────────────────────────────────────────────────

const pad = (number) => String(number).padStart(2, "0");
const toDateText = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const toTimeText = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const daysFromToday = (date) =>
  Math.round((startOfDay(date) - startOfDay(new Date())) / DAY_MS);

/** "2026-12-30" 은 종일, "2026-12-30T19:00:00+09:00" 은 시각이 있는 값이다. */
function parseMoment(text) {
  const isAllDay = !text.includes("T");
  return { isAllDay, date: new Date(isAllDay ? `${text}T00:00:00` : text) };
}

function describeDay(date) {
  const difference = daysFromToday(date);
  const near = { "-1": "어제", 0: "오늘", 1: "내일", 2: "모레" }[difference];
  if (near) return near;
  const isAmbiguousYear =
    date.getFullYear() !== new Date().getFullYear() && Math.abs(difference) > 180;
  const year = isAmbiguousYear ? `${date.getFullYear()}년 ` : "";
  return `${year}${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]})`;
}

function describeTime(date) {
  const hours = date.getHours();
  const minutes = date.getMinutes() ? ` ${date.getMinutes()}분` : "";
  return `${hours < 12 ? "오전" : "오후"} ${hours % 12 || 12}시${minutes}`;
}

const describeMoment = ({ date, isAllDay }) =>
  isAllDay ? describeDay(date) : `${describeDay(date)} ${describeTime(date)}`;

function describeEventPeriod({ start, end }) {
  const isShortTimedEvent = !start.isAllDay && end.date - start.date < DAY_MS;
  if (isShortTimedEvent) return describeMoment(start);
  // 종일 일정의 종료일은 마지막 날의 다음 날로 온다.
  const lastDay = start.isAllDay ? addDays(end.date, -1) : end.date;
  if (toDateText(start.date) === toDateText(lastDay)) return describeMoment(start);
  if (start.date < new Date()) return `${describeDay(lastDay)}까지`;
  return `${describeDay(start.date)} ~ ${describeDay(lastDay)}`;
}

// ── DOM ─────────────────────────────────────────────────

function element(tag, properties = {}, ...children) {
  const node = document.createElement(tag);
  const { attributes = {}, ...rest } = properties;
  Object.assign(node, rest);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children.filter(Boolean));
  return node;
}

const icon = (name) => element("ha-icon", { attributes: { icon: name } });

const STYLE = `
  :host { display: block; --accent: #1878bd; }
  * { box-sizing: border-box; }
  ha-card {
    padding: 20px; color: var(--primary-text-color);
    font-family: var(--ha-font-family-body, system-ui, sans-serif);
    word-break: keep-all; overflow-wrap: anywhere;
  }
  button, input { font: inherit; color: inherit; }
  button { border: 0; background: none; padding: 0; cursor: pointer; text-align: inherit; }
  button:focus-visible, input:focus-visible {
    outline: 2px solid var(--accent); outline-offset: 2px;
  }
  [hidden] { display: none !important; }

  .header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
  .badge {
    width: 44px; height: 44px; border-radius: 14px; flex: none; display: grid; place-items: center;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: color-mix(in srgb, var(--accent) 80%, var(--primary-text-color));
  }
  .title { font-size: 18px; font-weight: 700; line-height: 1.3; }
  .summary { font-size: 13px; color: var(--secondary-text-color); }

  .add {
    display: flex; align-items: center; width: 100%; min-height: 46px; margin-bottom: 8px;
    padding-left: 16px; border-radius: 14px; background: var(--secondary-background-color);
    color: var(--secondary-text-color); font-size: 15px;
  }
  .add:focus-within { outline: 2px solid var(--accent); }
  .add input {
    flex: 1; min-width: 0; height: 46px; padding: 0; border: 0; background: none; outline: none;
    color: var(--primary-text-color);
  }
  .add input::placeholder { color: var(--secondary-text-color); opacity: 1; }
  .add .label { flex: 1; }
  .add .plus { width: 46px; height: 46px; display: grid; place-items: center; flex: none; }

  .group { display: flex; align-items: center; justify-content: space-between; margin-top: 14px;
           font-size: 13px; font-weight: 700; color: var(--secondary-text-color); }
  .group button { font-weight: 500; padding: 6px 0 6px 12px; }

  .row { display: flex; align-items: center; min-height: 46px; position: relative; }
  .row.dragging { z-index: 1; border-radius: 12px; background: var(--card-background-color, #fff);
                  box-shadow: 0 4px 16px rgb(0 0 0 / 20%); }
  .check { width: 38px; height: 46px; flex: none; display: flex; align-items: center; }
  .check span {
    width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center;
    border: 2px solid var(--secondary-text-color); color: transparent; --mdc-icon-size: 16px;
  }
  .check[aria-checked="true"] span { background: var(--accent); border-color: var(--accent); color: #fff; }
  .content { flex: 1; min-width: 0; min-height: 46px; padding: 8px 0; display: flex; flex-wrap: wrap;
             align-items: center; justify-content: space-between; gap: 4px 12px;
             font-size: 16px; line-height: 1.4; }
  .content .text { flex: 1 1 auto; max-width: 100%; }
  .completed .text { color: var(--secondary-text-color); text-decoration: line-through; }
  .chip {
    padding: 3px 10px; border-radius: 99px; font-size: 13px; font-weight: 600;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: color-mix(in srgb, var(--accent) 70%, var(--primary-text-color));
  }
  .chip.overdue { background: color-mix(in srgb, var(--error-color, #db4437) 16%, transparent);
                  color: color-mix(in srgb, var(--error-color, #db4437) 80%, var(--primary-text-color)); }
  .handle { width: 32px; height: 46px; flex: none; display: grid; place-items: center end;
            color: var(--disabled-text-color, #aaa); cursor: grab; touch-action: none;
            --mdc-icon-size: 20px; }
  .message { padding: 14px 0 4px; font-size: 14px; color: var(--secondary-text-color); }

  dialog {
    width: min(420px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto;
    padding: 0; border: 0; border-radius: 22px;
    background: var(--card-background-color, #fff); color: var(--primary-text-color);
    font-family: var(--ha-font-family-body, system-ui, sans-serif); word-break: keep-all;
    overflow-wrap: anywhere;
  }
  dialog::backdrop { background: rgb(0 0 0 / 45%); }
  dialog form { padding: 24px; }
  dialog h2 { margin: 0 0 16px; font-size: 18px; line-height: 1.4; }
  .field { display: block; margin-bottom: 14px; font-size: 13px; color: var(--secondary-text-color); }
  .field input {
    display: block; width: 100%; height: 46px; margin-top: 6px; padding: 0 14px; font-size: 16px;
    border: 0; border-radius: 12px; background: var(--secondary-background-color);
    color: var(--primary-text-color); color-scheme: light dark;
  }
  .pair { display: grid; grid-template-columns: 3fr 2fr; gap: 10px; }
  .choices { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 14px; padding: 0; border: 0; }
  .choices label { position: relative; padding: 9px 16px; border-radius: 99px; cursor: pointer;
                   font-size: 14px; background: var(--secondary-background-color); }
  .choices input { position: absolute; opacity: 0; }
  .choices label:has(:checked) { background: var(--accent); color: #fff; }
  .choices label:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
  .detail { margin: 0 0 10px; font-size: 15px; line-height: 1.5; white-space: pre-line; }
  .error { margin: 0 0 12px; font-size: 14px; color: var(--error-color, #db4437); }
  .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 20px; }
  .actions > * { min-height: 44px; padding: 0 18px; border-radius: 12px; font-size: 15px;
                 display: inline-flex; align-items: center; text-decoration: none; color: inherit; }
  .actions .primary { background: var(--accent); color: #fff; font-weight: 600; }
  .actions .delete { margin-right: auto; padding: 0 12px 0 0; color: var(--error-color, #db4437); }
  .actions :disabled { opacity: .5; }
`;

// ── 카드 ────────────────────────────────────────────────

class LemonTodoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find((entityId) => entityId.startsWith("todo."));
    return { entity: entity ?? "" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: ["todo", "calendar"] } } },
        { name: "title", selector: { text: {} } },
        { name: "item_name", selector: { text: {} } },
        { name: "icon", selector: { icon: {} } },
        { name: "color", selector: { text: {} } },
        { name: "categories", selector: { text: { multiple: true } } },
        { name: "days", selector: { number: { min: 1, max: 365, mode: "box" } } },
      ],
      computeLabel: ({ name }) =>
        ({
          entity: "할 일 목록 또는 캘린더",
          title: "제목",
          item_name: "항목을 부르는 말",
          icon: "아이콘",
          color: "색 (예: #1878bd)",
          categories: "종류 (할 일 목록 전용)",
          days: "며칠 뒤까지 볼지 (캘린더 전용)",
        })[name],
    };
  }

  getCardSize() {
    return 5;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!/^(todo|calendar)\./.test(config.entity ?? "")) {
      throw new Error("entity 에 todo 또는 calendar 엔티티를 지정해 주세요");
    }
    this._isCalendar = config.entity.startsWith("calendar.");
    this._categories = this._isCalendar ? [] : (config.categories ?? []);
    const preset = this._isCalendar ? "calendar" : this._categories.length ? "memory" : "todo";
    const givenConfig = Object.fromEntries(
      Object.entries(config).filter(([, value]) => value !== undefined && value !== ""),
    );
    this._config = { days: DEFAULT_DAYS, ...PRESETS[preset], ...givenConfig };
    this._entries = undefined;
    this._buildShell();
    this._resubscribe();
  }

  set hass(hass) {
    const previousState = this._stateObject;
    this._hass = hass;
    if (previousState === this._stateObject) return;
    this._renderHeader();
    const isAvailable = (state) => state && state.state !== "unavailable";
    if (!isAvailable(previousState) && isAvailable(this._stateObject)) this._resubscribe();
  }

  get _stateObject() {
    return this._hass?.states[this._config?.entity];
  }

  connectedCallback() {
    this._resubscribe();
    this._minuteTimer = setInterval(() => this._onMinute(), 60 * 1000);
  }

  disconnectedCallback() {
    clearInterval(this._minuteTimer);
    this._unsubscribe();
  }

  _onMinute() {
    if (this._isCalendar && this._subscribedDay !== toDateText(new Date())) this._resubscribe();
    else if (!this._isDragging) this._renderList();
  }

  // ── 구독 ──

  async _resubscribe() {
    this._unsubscribe();
    if (!this.isConnected || !this._hass || !this._config) return;
    if (!this._stateObject) {
      this._renderList();
      return;
    }
    const subscription = this._openSubscription();
    this._subscription = subscription;
    try {
      await subscription;
    } catch (error) {
      if (this._subscription !== subscription) return;
      this._entries = null;
      this._renderAll();
    }
  }

  _openSubscription() {
    const { entity, days } = this._config;
    if (!this._isCalendar) {
      return this._hass.connection.subscribeMessage(
        ({ items }) => this._receive(items),
        { type: "todo/item/subscribe", entity_id: entity },
      );
    }
    const today = startOfDay(new Date());
    this._subscribedDay = toDateText(today);
    return this._hass.connection.subscribeMessage(
      ({ events }) => this._receive(events && events.map(normalizeEvent)),
      {
        type: "calendar/event/subscribe",
        entity_id: entity,
        start: today.toISOString(),
        end: addDays(today, days + 1).toISOString(),
      },
    );
  }

  _unsubscribe() {
    this._subscription?.then((unsubscribe) => unsubscribe()).catch(() => {});
    this._subscription = undefined;
  }

  _receive(entries) {
    this._entries = entries;
    if (!this._isDragging) this._renderAll();
  }

  // ── 그리기 ──

  _buildShell() {
    const { icon: iconName, color } = this._config;
    this.style.setProperty("--accent", color);
    this._titleNode = element("div", { className: "title" });
    this._summaryNode = element("div", { className: "summary" });
    this._listNode = element("div");
    this._dialog = element("dialog");
    this.shadowRoot.replaceChildren(
      element("style", { textContent: STYLE }),
      element(
        "ha-card",
        {},
        element(
          "div",
          { className: "header" },
          element("div", { className: "badge" }, icon(iconName)),
          element("div", {}, this._titleNode, this._summaryNode),
        ),
        this._buildAddControl(),
        this._listNode,
      ),
      this._dialog,
    );
    this._renderAll();
  }

  _buildAddControl() {
    const label = `${this._config.item_name} 추가`;
    const needsDetails = this._isCalendar || this._categories.length > 0;
    if (needsDetails) {
      return element(
        "button",
        { className: "add", onclick: () => this._openEditor() },
        element("span", { className: "label", textContent: label }),
        element("span", { className: "plus" }, icon("mdi:plus")),
      );
    }
    const input = element("input", {
      placeholder: label,
      enterKeyHint: "done",
      autocomplete: "off",
      attributes: { "aria-label": label },
    });
    const submit = async (event) => {
      event.preventDefault();
      const summary = input.value.trim();
      if (!summary) return;
      input.value = "";
      try {
        await this._callTodo("add_item", { item: summary });
      } catch (error) {
        input.value = summary;
        this._notify(error);
      }
    };
    return element(
      "form",
      { className: "add", onsubmit: submit },
      input,
      element("button", { className: "plus", attributes: { "aria-label": label } }, icon("mdi:plus")),
    );
  }

  _renderAll() {
    this._renderHeader();
    this._renderList();
  }

  _renderHeader() {
    const { title, entity, item_name: itemName } = this._config;
    this._titleNode.textContent =
      title ?? this._stateObject?.attributes.friendly_name ?? entity;
    this._summaryNode.textContent = this._entries
      ? `${itemName} ${this._visibleEntries().length}개`
      : "";
  }

  _visibleEntries() {
    return this._isCalendar
      ? this._entries.filter((event) => event.end.date > new Date())
      : this._entries.filter((item) => item.status !== "completed");
  }

  _renderList() {
    this._listNode.replaceChildren(...this._buildList());
  }

  _buildList() {
    const message = (textContent) => [element("div", { className: "message", textContent })];
    if (this._hass && !this._stateObject) return message(`${this._config.entity} 을(를) 찾을 수 없습니다`);
    if (this._entries === null) return message("불러오지 못했습니다");
    if (!this._entries) return [];

    const visible = this._visibleEntries();
    if (this._isCalendar) {
      return visible.length
        ? visible.map((event) => this._buildEventRow(event))
        : message(`${this._config.days}일 안에 잡힌 일정이 없습니다`);
    }

    const nodes = this._categories.length
      ? this._buildCategoryGroups(visible)
      : [this._buildItemGroup(visible)];
    if (!visible.length) nodes.push(...message(`${this._config.item_name} 목록이 비어 있습니다`));
    const completed = this._entries.filter((item) => item.status === "completed");
    if (completed.length) nodes.push(...this._buildCompletedGroup(completed));
    return nodes;
  }

  _categoryOf(item) {
    return this._categories.includes(item.description) ? item.description : UNCATEGORIZED;
  }

  _buildCategoryGroups(items) {
    return [...new Set([...this._categories, UNCATEGORIZED])].flatMap((category) => {
      const members = items.filter((item) => this._categoryOf(item) === category);
      if (!members.length) return [];
      return [
        element("div", { className: "group", textContent: category }),
        this._buildItemGroup(members),
      ];
    });
  }

  _buildCompletedGroup(items) {
    const clear = () => this._callTodo("remove_completed_items").catch((error) => this._notify(error));
    return [
      element(
        "div",
        { className: "group" },
        element("span", { textContent: "완료" }),
        element("button", { textContent: "모두 지우기", onclick: clear }),
      ),
      ...items.map((item) => this._buildItemRow(item)),
    ];
  }

  _buildItemGroup(items) {
    const group = element("div");
    group.append(
      ...items.map((item) => {
        const row = this._buildItemRow(item);
        if (items.length > 1) row.append(this._buildHandle(group, row, items));
        return row;
      }),
    );
    return group;
  }

  _buildItemRow(item) {
    const isCompleted = item.status === "completed";
    const row = element("div", { className: isCompleted ? "row completed" : "row" });
    row.itemId = item.uid;
    if (!this._categories.length || isCompleted) row.append(this._buildCheck(item, isCompleted));
    const due = item.due && parseMoment(item.due);
    const isOverdue = due && !isCompleted && (due.isAllDay ? daysFromToday(due.date) < 0 : due.date < new Date());
    row.append(
      element(
        "button",
        { className: "content", onclick: () => this._openEditor(item) },
        element("span", { className: "text", textContent: item.summary }),
        due &&
          element("span", {
            className: isOverdue ? "chip overdue" : "chip",
            textContent: describeMoment(due),
          }),
      ),
    );
    return row;
  }

  _buildCheck(item, isCompleted) {
    const toggle = () =>
      this._callTodo("update_item", {
        item: item.uid,
        status: isCompleted ? "needs_action" : "completed",
      }).catch((error) => this._notify(error));
    return element(
      "button",
      {
        className: "check",
        onclick: toggle,
        attributes: { role: "checkbox", "aria-checked": isCompleted, "aria-label": `${item.summary} 완료` },
      },
      element("span", {}, icon("mdi:check")),
    );
  }

  _buildEventRow(event) {
    return element(
      "div",
      { className: "row" },
      element(
        "button",
        { className: "content", onclick: () => this._openEventDetail(event) },
        element("span", { className: "text", textContent: event.summary }),
        element("span", { className: "chip", textContent: describeEventPeriod(event) }),
      ),
    );
  }

  // ── 순서 이동 ──

  _buildHandle(group, row, items) {
    const handle = element("div", { className: "handle" }, icon("mdi:drag-vertical"));
    handle.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      this._isDragging = true;
      row.classList.add("dragging");
      let grabbedY = event.clientY;

      const move = ({ clientY }) => {
        const previous = row.previousElementSibling;
        const next = row.nextElementSibling;
        const topBefore = row.offsetTop;
        const offset = clientY - grabbedY;
        // 잡고 있는 행을 DOM 에서 옮기면 포인터 캡처가 풀리므로 이웃을 옮긴다.
        if (previous && offset < -previous.offsetHeight / 2) row.after(previous);
        else if (next && offset > next.offsetHeight / 2) row.before(next);
        grabbedY += row.offsetTop - topBefore;
        row.style.transform = `translateY(${clientY - grabbedY}px)`;
      };
      const stop = async ({ type }) => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", stop);
        handle.removeEventListener("pointercancel", stop);
        this._isDragging = false;
        const orderedIds = [...group.children].map((child) => child.itemId);
        const hasMoved = orderedIds.some((uid, index) => uid !== items[index].uid);
        if (type === "pointerup" && hasMoved) {
          row.classList.remove("dragging");
          row.style.transform = "";
          await this._moveItem(row.itemId, orderedIds, items).catch((error) => {
            this._notify(error);
            this._renderAll();
          });
        } else {
          this._renderAll();
        }
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", stop);
      handle.addEventListener("pointercancel", stop);
    });
    return handle;
  }

  _moveItem(uid, orderedIds, items) {
    const position = orderedIds.indexOf(uid);
    const allIds = this._entries.map((item) => item.uid);
    const previousId =
      position > 0 ? orderedIds[position - 1] : allIds[allIds.indexOf(items[0].uid) - 1];
    return this._hass.callWS({
      type: "todo/item/move",
      entity_id: this._config.entity,
      uid,
      ...(previousId && { previous_uid: previousId }),
    });
  }

  // ── 추가·수정 ──

  _openEditor(item) {
    const { item_name: itemName } = this._config;
    const due = item?.due && parseMoment(item.due);
    const summary = this._buildField("내용", "text", item?.summary ?? "", { required: true });
    const date = this._buildField("날짜", "date", due ? toDateText(due.date) : "", {
      required: this._isCalendar,
    });
    const time = this._buildField("시각", "time", due && !due.isAllDay ? toTimeText(due.date) : "");
    const showsDue = !this._categories.length || due;
    const choices = this._categories.length ? this._buildCategoryChoices(item) : undefined;

    const save = () => {
      const values = {
        summary: summary.input.value.trim(),
        date: date.input.value,
        time: time.input.value,
        category: choices?.querySelector(":checked")?.value,
      };
      if (!values.summary) throw new Error("내용을 적어 주세요");
      if (values.time && !values.date) throw new Error("시각을 정하려면 날짜도 골라 주세요");
      if (this._isCalendar) return this._createEvent(values);
      return this._saveItem(item, values);
    };
    const remove = item && (() => this._callTodo("remove_item", { item: item.uid }));

    this._showDialog({
      title: item ? `${itemName} 수정` : `${itemName} 추가`,
      body: [
        summary.node,
        choices,
        showsDue && element("div", { className: "pair" }, date.node, time.node),
      ],
      save,
      remove,
    });
  }

  _buildField(label, type, value, properties = {}) {
    const input = element("input", { type, value, autocomplete: "off", ...properties });
    return { input, node: element("label", { className: "field", textContent: label }, input) };
  }

  _buildCategoryChoices(item) {
    const selected = item ? this._categoryOf(item) : this._categories[0];
    return element(
      "fieldset",
      { className: "choices", attributes: { "aria-label": "종류" } },
      ...this._categories.map((category) =>
        element(
          "label",
          {},
          element("input", {
            type: "radio",
            name: "category",
            value: category,
            checked: category === selected,
          }),
          category,
        ),
      ),
    );
  }

  _saveItem(item, { summary, date, time, category }) {
    const due = time ? { due_datetime: `${date} ${time}:00` } : date ? { due_date: date } : {};
    const description = category && { description: category };
    if (!item) return this._callTodo("add_item", { item: summary, ...due, ...description });
    const clearedDue = item.due && !date && { due_date: null };
    return this._callTodo("update_item", {
      item: item.uid,
      rename: summary,
      ...due,
      ...clearedDue,
      ...description,
    });
  }

  _createEvent({ summary, date, time }) {
    const start = new Date(`${date}T${time || "00:00"}:00`);
    const toText = (value) => `${toDateText(value)} ${toTimeText(value)}:00`;
    const period = time
      ? { start_date_time: toText(start), end_date_time: toText(new Date(start.getTime() + 60 * 60 * 1000)) }
      : { start_date: date, end_date: toDateText(addDays(start, 1)) };
    return this._hass.callService("calendar", "create_event", { summary, ...period }, {
      entity_id: this._config.entity,
    });
  }

  _openEventDetail(event) {
    const { entity } = this._config;
    const isGoogle = this._hass.entities?.[entity]?.platform === "google";
    const start = event.start.date;
    const googleUrl = `https://calendar.google.com/calendar/r/day/${start.getFullYear()}/${start.getMonth() + 1}/${start.getDate()}`;
    const detail = (textContent) => textContent && element("p", { className: "detail", textContent });
    const remove = () =>
      this._hass.callWS({
        type: "calendar/event/delete",
        entity_id: entity,
        uid: event.uid,
        ...(event.recurrence_id && { recurrence_id: event.recurrence_id }),
      });

    this._showDialog({
      title: event.summary,
      body: [
        detail(this._describeEventDetail(event)),
        detail(event.location),
        detail(event.description),
      ],
      remove: event.uid && remove,
      removeLabel: event.recurrence_id ? "이번 일정만 삭제" : "삭제",
      link: isGoogle && { href: googleUrl, textContent: "구글 캘린더 열기" },
    });
  }

  _describeEventDetail(event) {
    const { start, end } = event;
    if (start.isAllDay) return describeEventPeriod(event);
    const isSameDay = toDateText(start.date) === toDateText(end.date);
    return `${describeMoment(start)}부터 ${isSameDay ? describeTime(end.date) : describeMoment(end)}까지`;
  }

  _showDialog({ title, body, save, remove, removeLabel = "삭제", link }) {
    const dialog = this._dialog;
    const errorNode = element("p", { className: "error", hidden: true, attributes: { role: "alert" } });
    const buttons = [];
    const run = async (action) => {
      buttons.forEach((button) => (button.disabled = true));
      errorNode.hidden = true;
      try {
        await action();
        dialog.close();
      } catch (error) {
        errorNode.textContent = error.message ?? "저장하지 못했습니다";
        errorNode.hidden = false;
      } finally {
        buttons.forEach((button) => (button.disabled = false));
      }
    };

    const removeButton =
      remove &&
      element("button", {
        type: "button",
        className: "delete",
        textContent: removeLabel,
        onclick: () => {
          if (removeButton.dataset.confirming) return run(remove);
          removeButton.dataset.confirming = "true";
          removeButton.textContent = "한 번 더 누르면 삭제";
        },
      });
    const saveButton = save && element("button", { className: "primary", textContent: "저장" });
    buttons.push(...[removeButton, saveButton].filter(Boolean));

    const form = element(
      "form",
      {
        onsubmit: (event) => {
          event.preventDefault();
          if (save) run(save);
        },
      },
      element("h2", { textContent: title }),
      ...body.filter(Boolean),
      errorNode,
      element(
        "div",
        { className: "actions" },
        removeButton,
        element("button", { type: "button", textContent: "닫기", onclick: () => dialog.close() }),
        link && element("a", { className: "primary", target: "_blank", rel: "noreferrer", ...link }),
        saveButton,
      ),
    );
    dialog.onclick = (event) => {
      if (event.target === dialog && !save) dialog.close();
    };
    dialog.replaceChildren(form);
    dialog.showModal();
  }

  // ── HA 호출 ──

  _callTodo(service, data = {}) {
    return this._hass.callService("todo", service, data, { entity_id: this._config.entity });
  }

  _notify(error) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message: error.message ?? "요청을 처리하지 못했습니다" },
        bubbles: true,
        composed: true,
      }),
    );
  }
}

function normalizeEvent(event) {
  const toMoment = (value) => parseMoment(value.dateTime ?? value.date ?? value);
  return { ...event, start: toMoment(event.start), end: toMoment(event.end) };
}

customElements.define(CARD_TAG, LemonTodoCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD_TAG,
  name: "Lemon Todo Card",
  description: "할 일 목록과 캘린더를 보고 고치는 카드입니다",
  preview: true,
});
