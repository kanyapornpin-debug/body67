/* ==========================================================
   Body Scent — script.js
   ใช้ร่วมกันทุกหน้า ตรวจจากองค์ประกอบในหน้าว่าจะทำงานส่วนไหน
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================== */

(function () {
  "use strict";

  /* ---------- ค่าตั้งต้น ---------- */
  var PRODUCTS_URL = "products.json";

  var ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbx5p1iBD23pKDNX8BDAKhbpSPo7GfwhLcLq30OrTj3cazITgCL9fez0ShXSxmi7qLjH/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRlZzChwqbPCy-pKDrfztdi5Bvo5FFTPSEnVotT3Uw9a4e_Plkff5VipHAw-Atwf24kVE07vEbwUekV/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var MOOD_LABELS = {
    fresh: "Fresh",
    sweet: "Sweet",
    confident: "Confident",
    romance: "Romance"
  };

  var TYPE_LABELS = {
    spray: "น้ำหอมฉีดตัว",
    rollon: "โรลออน"
  };

  /* ---------- ตัวช่วย ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    var n = Number(value);
    if (isNaN(n)) return String(value);
    return n.toLocaleString("th-TH") + " บาท";
  }

  /* ==========================================================
     1) product.html — แสดงการ์ดสินค้า + ปุ่มกรอง mood
     ========================================================== */
  function initProducts() {
    var list = document.getElementById("product-list");
    var filterBar = document.getElementById("filter-bar");
    if (!list || !filterBar) return;

    var products = [];
    var currentMood = "all";

    function isValidMood(mood) {
      return MOODS.some(function (m) { return m.key === mood; });
    }

    function buildCard(product) {
      var card = el("article", "product-card");
      card.setAttribute("data-mood", product.mood);

      // รูป
      var imageWrap = el("div", "product-card__image");
      var img = document.createElement("img");
      img.src = product.image;
      img.alt = product.name;
      img.loading = "lazy";
      imageWrap.appendChild(img);

      // เนื้อหา
      var body = el("div", "product-card__body");

      var meta = el("div", "product-card__meta");
      meta.appendChild(el("span", "mood-dot"));
      meta.appendChild(el("span", null, MOOD_LABELS[product.mood] || product.mood));

      var title = el("h3", "product-card__title", product.name);

      var sizeText = product.size || TYPE_LABELS[product.type] || "";
      var sizeLine = el("p", "product-card__desc", sizeText);

      // ราคา + ปุ่มสั่งซื้อ
      var foot = el("div", "product-card__foot");
      foot.appendChild(el("span", "price", formatPrice(product.price)));

      var itemName = product.size ? product.name + " " + product.size : product.name;
      var params = new URLSearchParams();
      params.set("item", itemName);
      params.set("price", product.price);

      var orderLink = el("a", "btn btn--small", "สั่งซื้อ");
      orderLink.href = "order.html?" + params.toString();
      foot.appendChild(orderLink);

      body.appendChild(meta);
      body.appendChild(title);
      body.appendChild(sizeLine);
      body.appendChild(foot);

      card.appendChild(imageWrap);
      card.appendChild(body);
      return card;
    }

    function render() {
      list.innerHTML = "";
      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (!shown.length) {
        list.appendChild(el("p", "muted", "ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) { list.appendChild(buildCard(p)); });
    }

    function setMood(mood, updateUrl) {
      currentMood = isValidMood(mood) ? mood : "all";

      Array.prototype.forEach.call(filterBar.querySelectorAll("button"), function (btn) {
        var active = btn.getAttribute("data-mood") === currentMood;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      });

      if (updateUrl && window.history && history.replaceState) {
        var url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        history.replaceState(null, "", url.toString());
      }
      render();
    }

    function buildFilterBar() {
      filterBar.innerHTML = "";
      filterBar.classList.add("filter");
      MOODS.forEach(function (m) {
        var btn = el("button", null, m.label);
        btn.type = "button";
        btn.setAttribute("data-mood", m.key);
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", function () { setMood(m.key, true); });
        filterBar.appendChild(btn);
      });
    }

    buildFilterBar();
    list.appendChild(el("p", "muted", "กำลังโหลดสินค้า..."));

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        var initial = new URLSearchParams(window.location.search).get("mood");
        setMood(initial ? initial.toLowerCase() : "all", false);
      })
      .catch(function (error) {
        console.error(error);
        list.innerHTML = "";
        list.appendChild(el("p", "muted", "โหลดรายการสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"));
      });
  }

  /* ==========================================================
     2) order.html — เติมฟอร์มจาก URL และส่งออเดอร์
     ========================================================== */
  function initOrder() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsField = document.getElementById("items");
    var totalField = document.getElementById("total");

    // เติมชื่อสินค้า (#items) และราคา (#total) ทันทีที่โหลดหน้า
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    if (itemsField && item) itemsField.value = item;
    if (totalField && price) totalField.value = price;

    function valueOf(id) {
      var node = document.getElementById(id);
      return node ? node.value.trim() : "";
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (form.checkValidity && !form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var payload = {
        customerName: valueOf("customerName"),
        contact: valueOf("contact"),
        items: valueOf("items"),
        total: valueOf("total"),
        note: valueOf("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(ORDER_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(function () { window.location.href = "thankyou.html"; })
        .catch(function (error) {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================
     3) admin.html — ดึง CSV จาก Google Sheet แสดงเป็นตาราง
     ========================================================== */

  // parse CSV เอง: รองรับเครื่องหมายคำพูด, "" ในช่อง, ขึ้นบรรทัดใหม่ในช่อง, CRLF และ BOM
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function initAdmin() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLUMNS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(text) {
      tbody.innerHTML = "";
      var tr = document.createElement("tr");
      var td = el("td", "muted", text);
      td.colSpan = COLUMNS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage("กำลังโหลดรายการสั่งซื้อ...");

    // ใส่พารามิเตอร์ท้าย URL เพื่อลดโอกาสได้ข้อมูลเก่าจากแคช
    var url = ORDERS_CSV_URL + "&t=" + Date.now();

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // ตัดแถวหัวตารางออก และตัดแถวว่าง
        var data = rows.slice(1).filter(function (r) {
          return r.some(function (cell) { return cell.trim() !== ""; });
        });

        if (!data.length) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ จึงกลับลำดับให้รายการล่าสุดขึ้นก่อน
        data.reverse();

        tbody.innerHTML = "";
        data.forEach(function (r) {
          var tr = document.createElement("tr");
          for (var c = 0; c < COLUMNS; c++) {
            var value = (r[c] || "").trim();
            if (c === 4 && value !== "" && !isNaN(Number(value))) {
              value = formatPrice(value);
            }
            tr.appendChild(el("td", null, value));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (error) {
        console.error(error);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
      });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProducts();
    initOrder();
    initAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
