(() => {
  "use strict";

  // Samakan konfigurasi ini dengan index.html yang sudah aktif.
  const SUPABASE_URL = "https://ojhbnkrfftuenuykbcjw.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_9ISi_pq6CvNSRQIQSTnqUg_2ARV_aQ9";

  const $ = (id) => document.getElementById(id);
  let supabaseClient = null;
  let currentUser = null;
  let toastTimer = null;

  const EMPTY_DASHBOARD_DATA = {
    hasData: false,
    todayCash: null,
    todayBalance: null,
    totalTransactions: null,
    previousTotal: null,
    monthlyRevenue: []
  };

  function showApp() {
    $("loadingScreen").classList.add("hidden");
    $("dashboardApp").classList.remove("hidden");
    $("bottomNav").classList.remove("hidden");
  }

  function formatRupiah(value) {
    if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) {
      return "Belum ada data";
    }
    return new Intl.NumberFormat("id-ID", {
      style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value));
  }

  function shortRupiah(value) {
    const n = Number(value) || 0;
    if (n >= 1000000) return "Rp " + (n / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " jt";
    if (n >= 1000) return "Rp " + (n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 0 }) + " rb";
    return "Rp " + n.toLocaleString("id-ID");
  }

  function formatDate(date) {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "2-digit"
    }).format(date);
  }

  function getDisplayName(user) {
    const meta = user?.user_metadata || {};
    if (meta.display_name || meta.full_name) return meta.display_name || meta.full_name;
    const prefix = (user?.email || "Pengguna").split("@")[0];
    return prefix.replace(/[._-]+/g, " ").replace(/\b\w/g, char => char.toUpperCase());
  }

  function setNameFont(name) {
    const safeName = (name || "Pengguna").trim() || "Pengguna";
    const length = safeName.length;
    const size = Math.max(11, Math.min(18, 18 - Math.max(0, length - 12) * 0.34));
    $("headerDisplayName").style.fontSize = size + "px";
    $("headerDisplayName").textContent = safeName;
  }

  function avatarStorageKey() {
    return currentUser ? "sayyida-avatar-" + currentUser.id : null;
  }

  function applyAvatar(dataUrl) {
    const headerFallback = $("headerAvatarFallback");
    const headerImage = $("headerAvatarImage");
    const profileAvatar = $("profileAvatar");

    if (dataUrl) {
      headerImage.src = dataUrl;
      headerImage.classList.remove("hidden");
      headerFallback.classList.add("hidden");
      profileAvatar.innerHTML = "";
      const image = document.createElement("img");
      image.src = dataUrl;
      image.alt = "Foto profil";
      profileAvatar.appendChild(image);
    } else {
      headerImage.removeAttribute("src");
      headerImage.classList.add("hidden");
      headerFallback.classList.remove("hidden");
      profileAvatar.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.1 3.4-6.2 8-6.2s7.3 2.1 8 6.2"/></svg>';
    }
  }

  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.add("hidden"), 3200);
  }

  function openProfile() {
    const displayName = getDisplayName(currentUser);
    $("profileCurrentName").textContent = displayName;
    $("profileEmail").textContent = currentUser?.email || "";
    $("displayNameInput").value = displayName;
    $("profileModal").classList.remove("hidden");
  }

  function getLastFourMonths() {
    const now = new Date();
    return Array.from({ length: 4 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (3 - index), 1);
      return {
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date)
      };
    });
  }

  function renderDashboard(data = EMPTY_DASHBOARD_DATA) {
    const hasData = data?.hasData === true;
    const cash = hasData ? Number(data.todayCash || 0) : null;
    const balance = hasData ? Number(data.todayBalance || 0) : null;
    const total = hasData ? cash + balance : null;

    $("cashValue").textContent = formatRupiah(cash);
    $("balanceValue").textContent = formatRupiah(balance);
    $("heroTotal").textContent = formatRupiah(total);
    $("transactionCount").textContent = hasData && Number.isFinite(Number(data.totalTransactions))
      ? Number(data.totalTransactions).toLocaleString("id-ID") + " transaksi"
      : "Belum ada data";

    const pill = $("trendPill");
    const note = $("trendNote");
    const previous = Number(data?.previousTotal);

    if (hasData && data.previousTotal !== null && data.previousTotal !== undefined && Number.isFinite(previous)) {
      const difference = total - previous;
      const percent = previous === 0 ? null : Math.abs(difference / previous * 100);
      pill.className = "trend-pill " + (difference < 0 ? "down" : difference > 0 ? "" : "neutral");
      const label = difference > 0 ? "↑ Naik " : difference < 0 ? "↓ Turun " : "Tetap ";
      pill.textContent = label + formatRupiah(Math.abs(difference)) +
        (percent === null ? "" : " (" + percent.toFixed(1).replace(".", ",") + "%)");
      note.textContent = "dari kemarin (" + formatRupiah(previous) + ")";
    } else {
      pill.className = "trend-pill neutral";
      pill.textContent = "Menunggu data";
      note.textContent = "Perbandingan dengan hari sebelumnya akan tampil setelah laporan tersedia.";
    }

    renderRevenueChart(data?.monthlyRevenue || []);
  }

  function renderRevenueChart(rows) {
    const months = getLastFourMonths();
    const values = months.map(month => {
      const row = rows.find(item =>
        Number(item.year) === month.year && Number(item.month) === month.month
      );
      return row ? Math.max(0, Number(row.revenue) || 0) : 0;
    });

    const maxValue = Math.max(8000000, ...values);
    const chart = $("revenueChart");
    chart.replaceChildren();

    months.forEach((month, index) => {
      const column = document.createElement("div");
      column.className = "bar-column" + (index === 3 ? " current" : "");

      const value = document.createElement("div");
      value.className = "bar-value";
      value.textContent = values[index] > 0 ? shortRupiah(values[index]) : "—";

      const track = document.createElement("div");
      track.className = "bar-track";

      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.height = values[index] > 0
        ? Math.max(4, values[index] / maxValue * 100) + "%"
        : "3px";

      const label = document.createElement("div");
      label.className = "bar-label";
      label.textContent = month.label;

      track.appendChild(fill);
      column.append(value, track, label);
      chart.appendChild(column);
    });

    $("chartEmpty").classList.toggle("hidden", values.some(value => value > 0));
  }

  // Adapter ini sengaja belum mengarang nama tabel/kolom.
  // Setelah skema tabel laporan Supabase diperiksa, fungsi ini akan diisi query yang benar.
  async function loadDashboardData() {
    renderDashboard(EMPTY_DASHBOARD_DATA);
  }

  // API internal agar hasil query database nanti bisa dirender tanpa mengubah layout.
  window.setDashboardData = function (data) {
    renderDashboard(data);
  };

  async function saveDisplayName() {
    const name = $("displayNameInput").value.trim();
    if (!name) {
      showToast("Nama tampilan tidak boleh kosong.");
      return;
    }

    try {
      const { data, error } = await supabaseClient.auth.updateUser({
        data: { display_name: name }
      });
      if (error) throw error;

      currentUser = data.user;
      setNameFont(name);
      $("profileCurrentName").textContent = name;
      showToast("Nama tampilan berhasil diperbarui.");
    } catch (error) {
      showToast("Gagal memperbarui nama: " + error.message);
    }
  }

  function saveAvatar(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Pilih file gambar.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast("Ukuran foto maksimal 2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        localStorage.setItem(avatarStorageKey(), reader.result);
        applyAvatar(reader.result);
        showToast("Foto tersimpan di perangkat ini. Sinkronisasi antarperangkat menyusul.");
      } catch (error) {
        showToast("Foto tidak dapat disimpan di perangkat ini.");
      }
    };
    reader.readAsDataURL(file);
  }

  async function updatePassword() {
    const password = $("newPassword").value;
    if (password.length < 6) {
      showToast("Kata sandi minimal 6 karakter.");
      return;
    }
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      $("newPassword").value = "";
      showToast("Kata sandi berhasil diperbarui.");
    } catch (error) {
      showToast("Gagal memperbarui kata sandi: " + error.message);
    }
  }

  async function logout() {
    if (!window.confirm("Yakin ingin logout dari akun ini?")) return;
    const { error } = await supabaseClient.auth.signOut({ scope: "local" });
    if (error) {
      showToast("Logout gagal: " + error.message);
      return;
    }
    window.location.replace("index.html");
  }

  function bindEvents() {
    $("profileButton").addEventListener("click", openProfile);
    $("closeProfile").addEventListener("click", () => $("profileModal").classList.add("hidden"));
    $("profileModal").addEventListener("click", event => {
      if (event.target === $("profileModal")) $("profileModal").classList.add("hidden");
    });
    $("saveNameButton").addEventListener("click", saveDisplayName);
    $("avatarFile").addEventListener("change", event => saveAvatar(event.target.files?.[0]));
    $("savePasswordButton").addEventListener("click", updatePassword);
    $("logoutButton").addEventListener("click", logout);

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") $("profileModal").classList.add("hidden");
    });
  }

  async function initializeDashboard() {
    try {
      if (!window.supabase || !SUPABASE_URL.startsWith("https://") ||
          !SUPABASE_ANON_KEY.startsWith("sb_publishable_")) {
        throw new Error("Konfigurasi Supabase belum siap.");
      }

      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage
        }
      });

      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;

      if (!data.session?.user) {
        window.location.replace("index.html");
        return;
      }

      currentUser = data.session.user;
      const displayName = getDisplayName(currentUser);
      setNameFont(displayName);
      $("todayDate").textContent = formatDate(new Date());
      $("profileCurrentName").textContent = displayName;
      $("profileEmail").textContent = currentUser.email || "";
      $("displayNameInput").value = displayName;

      let avatar = null;
      try { avatar = localStorage.getItem(avatarStorageKey()); } catch (_) {}
      applyAvatar(avatar);

      bindEvents();
      showApp();
      await loadDashboardData();

      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" || !session?.user) {
          window.location.replace("index.html");
        }
      });
    } catch (error) {
      $("loadingScreen").textContent = "Dashboard gagal dibuka: " + error.message;
    }
  }

  initializeDashboard();
})();
