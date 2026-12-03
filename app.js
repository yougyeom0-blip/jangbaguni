/* 장바구니털이범 · 번호 링크 허브
   deals.json 하나만 갱신하면 목록·번호·판매처 필터가 전부 자동 반영됩니다. */
(() => {
  "use strict";

  const DATA_URL = "./deals.json";
  const CH_LABEL = { coupang: "쿠팡", toss: "토스", blog: "블로그" };

  const el = {
    list: document.getElementById("list"),
    state: document.getElementById("state"),
    stateTitle: document.getElementById("stateTitle"),
    stateText: document.getElementById("stateText"),
    stateBtn: document.getElementById("stateBtn"),
    tabs: document.getElementById("tabs"),
    searchBox: document.getElementById("searchBox"),
    q: document.getElementById("q"),
    qClear: document.getElementById("qClear"),
    cAll: document.getElementById("cAll"),
    cCoupang: document.getElementById("cCoupang"),
    cToss: document.getElementById("cToss"),
    basis: document.getElementById("basis"),
  };

  const state = {
    deals: [],
    channel: "all",
    query: "",
    meta: {},
    ready: false,
  };

  const won = (n) => Number(n).toLocaleString("ko-KR");
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );

  function channelOf(deal) {
    if (deal.channel && CH_LABEL[deal.channel]) return deal.channel;
    const link = String(deal.link || "");
    if (link.includes("coupang.com")) return "coupang";
    if (link.includes("toss.shopping")) return "toss";
    return "blog";
  }

  /* ── 상태 표시 ───────────────────────── */
  function showState(title, text, btn) {
    el.stateTitle.textContent = title;
    el.stateText.textContent = text;
    el.stateBtn.hidden = !btn;
    if (btn) el.stateBtn.textContent = btn;
    el.state.hidden = false;
    el.list.hidden = true;
  }

  function hideState() {
    el.state.hidden = true;
    el.list.hidden = false;
  }

  /* ── 렌더 ────────────────────────────── */
  function rowHTML(deal) {
    const ch = channelOf(deal);
    const price = deal.price
      ? '<span class="px">' + won(deal.price) + "원</span>"
      : deal.priceLabel
        ? '<span class="px muted">' + esc(deal.priceLabel) + "</span>"
        : "";
    const no = deal.no != null ? String(deal.no) : "";

    return (
      '<li class="item">' +
        '<a class="row ' + ch + '" href="' + esc(deal.link) + '" target="_blank" rel="noopener sponsored" ' +
          'data-no="' + esc(no) + '" aria-label="' + esc((no ? no + "번 " : "") + deal.name) + '">' +
          '<span class="no">' + esc(no) + "</span>" +
          '<span class="nm">' + esc(deal.name) + "</span>" +
          price +
          '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>' +
        "</a>" +
      "</li>"
    );
  }

  function filtered() {
    const q = state.query.trim().toLowerCase();
    return state.deals.filter((d) => {
      if (state.channel !== "all" && channelOf(d) !== state.channel) return false;
      if (!q) return true;
      const hay = [d.no, d.name, d.shop, d.category, d.reason, (d.tags || []).join(" ")]
        .join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function render() {
    if (!state.ready) return;

    // 최신 번호가 맨 위
    const items = filtered().sort((a, b) => (b.no || 0) - (a.no || 0));

    el.list.innerHTML = items.map(rowHTML).join("");

    if (items.length === 0) {
      if (state.query) {
        showState("‘" + state.query + "’ 결과가 없어요", "상품명 일부나 번호로 다시 찾아보세요.", "전체 보기");
      } else {
        showState(
          state.channel === "toss" ? "아직 토스 상품이 없어요" : "아직 쿠팡 상품이 없어요",
          "매일 아침 9시에 새 번호로 채워집니다.",
          "전체 보기"
        );
      }
      return;
    }

    hideState();
  }

  function setChannel(ch) {
    state.channel = ch;
    [...el.tabs.querySelectorAll(".tab")].forEach((t) => {
      const on = t.dataset.ch === ch;
      t.classList.toggle("is-on", on);
      if (on) t.setAttribute("aria-current", "true");
      else t.removeAttribute("aria-current");
    });
    render();
  }

  /* ── 데이터 로드 ─────────────────────── */
  async function load() {
    showState("불러오는 중", "오늘의 핫딜 번호를 가져오고 있어요.", null);

    try {
      const res = await fetch(DATA_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.deals)) throw new Error("deals 배열이 없습니다");

      state.meta = data;
      state.deals = data.deals
        .filter((d) => d && d.name && d.link)
        .map((d) => ({ ...d, no: Number(d.no) || 0 }));
      state.ready = true;

      const all = state.deals;
      el.cAll.textContent = String(all.length);
      el.cCoupang.textContent = String(all.filter((d) => channelOf(d) === "coupang").length);
      el.cToss.textContent = String(all.filter((d) => channelOf(d) === "toss").length);

      if (data.priceBasis) el.basis.textContent = "가격 기준: " + data.priceBasis + ".";

      render();
    } catch (err) {
      console.error("[핫딜 로드 실패]", err);
      showState("목록을 불러오지 못했어요", "잠시 뒤 다시 시도해 주세요.", "다시 불러오기");
    }
  }

  /* ── 이벤트 ──────────────────────────── */
  el.tabs.addEventListener("click", (e) => {
    const tab = e.target.closest(".tab");
    if (tab) setChannel(tab.dataset.ch);
  });

  let timer = null;
  el.q.addEventListener("input", () => {
    el.searchBox.classList.toggle("has-value", el.q.value.length > 0);
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.query = el.q.value;
      render();
    }, 100);
  });

  function clearQuery() {
    el.q.value = "";
    el.searchBox.classList.remove("has-value");
    state.query = "";
    render();
  }

  el.qClear.addEventListener("click", () => {
    clearQuery();
    el.q.focus();
  });

  el.q.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clearQuery();
  });

  el.stateBtn.addEventListener("click", () => {
    if (!state.ready) {
      load();
      return;
    }
    clearQuery();
    setChannel("all");
  });

  /* ── 시작 ────────────────────────────── */
  const chParam = new URLSearchParams(location.search).get("ch");
  if (["coupang", "toss", "all"].includes(chParam)) setChannel(chParam);

  load();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) =>
        console.warn("[SW 등록 실패]", err)
      );
    });
  }
})();
