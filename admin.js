(function initializeCampaignAdmin() {
  const loginPanel = document.getElementById("login-panel");
  const adminPanel = document.getElementById("admin-panel");
  const loginForm = document.getElementById("login-form");
  const campaignForm = document.getElementById("campaign-form");
  const loginMessage = document.getElementById("login-message");
  const formMessage = document.getElementById("form-message");
  const listMessage = document.getElementById("list-message");
  const campaignItems = document.getElementById("campaign-items");
  const saveButton = document.getElementById("save-button");
  const cancelEditButton = document.getElementById("cancel-edit-button");
  const url = window.IRMAK_SUPABASE_URL;
  const key = window.IRMAK_SUPABASE_ANON_KEY;

  function setMessage(element, text, type) {
    element.textContent = text;
    element.dataset.type = type || "";
  }

  if (!url || !key || url.includes("YOUR_PROJECT_ID") || key.includes("YOUR_SUPABASE")) {
    setMessage(loginMessage, "Önce supabase-config.js dosyasına Supabase URL ve public anon key ekleyin.", "error");
    document.getElementById("login-button").disabled = true;
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    setMessage(loginMessage, "Supabase istemcisi yüklenemedi. İnternet bağlantısını kontrol edin.", "error");
    document.getElementById("login-button").disabled = true;
    return;
  }

  const client = window.supabase.createClient(url, key);
  let editingId = null;
  let campaigns = [];

  function showSession(session) {
    loginPanel.hidden = Boolean(session);
    adminPanel.hidden = !session;
  }

  function resetForm() {
    campaignForm.reset();
    campaignForm.elements["starts-at"].value = new Date().toISOString().slice(0, 10);
    campaignForm.elements["is-published"].checked = true;
    editingId = null;
    document.getElementById("form-heading").textContent = "Yeni kampanya";
    saveButton.textContent = "Kaydet";
    cancelEditButton.hidden = true;
    setMessage(formMessage, "", "");
  }

  function editCampaign(campaign) {
    editingId = campaign.id;
    campaignForm.elements.title.value = campaign.title;
    campaignForm.elements.offer.value = campaign.offer;
    campaignForm.elements.description.value = campaign.description || "";
    campaignForm.elements["starts-at"].value = campaign.starts_at;
    campaignForm.elements["ends-at"].value = campaign.ends_at || "";
    campaignForm.elements["is-published"].checked = campaign.is_published;
    document.getElementById("form-heading").textContent = "Kampanyayı düzenle";
    saveButton.textContent = "Değişiklikleri kaydet";
    cancelEditButton.hidden = false;
    campaignForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function loadCampaigns() {
    setMessage(listMessage, "Kampanyalar yükleniyor...", "");
    campaignItems.replaceChildren();

    const { data, error } = await client
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Kampanyalar yüklenemedi:", error);
      setMessage(listMessage, `Kampanyalar yüklenemedi: ${error.message}`, "error");
      return;
    }

    campaigns = data || [];
    if (campaigns.length === 0) {
      setMessage(listMessage, "Henüz kampanya eklenmemiş.", "");
      return;
    }

    setMessage(listMessage, "", "");
    for (const campaign of campaigns) {
      const item = document.createElement("article");
      item.className = "campaign-item";

      const title = document.createElement("h3");
      title.textContent = campaign.title;

      const offer = document.createElement("p");
      offer.textContent = campaign.offer;

      const description = document.createElement("p");
      description.textContent = campaign.description || "";

      const state = document.createElement("p");
      state.className = campaign.is_published ? "state" : "state draft";
      state.textContent = campaign.is_published ? "Yayında" : "Taslak";

      const actions = document.createElement("div");
      actions.className = "actions";

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "secondary";
      editButton.textContent = "Düzenle";
      editButton.addEventListener("click", () => editCampaign(campaign));

      const publishButton = document.createElement("button");
      publishButton.type = "button";
      publishButton.className = "secondary";
      publishButton.textContent = campaign.is_published ? "Yayından kaldır" : "Yayımla";
      publishButton.addEventListener("click", () => togglePublished(campaign));

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "danger";
      deleteButton.textContent = "Sil";
      deleteButton.addEventListener("click", () => deleteCampaign(campaign));

      actions.append(editButton, publishButton, deleteButton);
      item.append(title, offer, description, state, actions);
      campaignItems.append(item);
    }
  }

  async function togglePublished(campaign) {
    const { error } = await client
      .from("campaigns")
      .update({ is_published: !campaign.is_published })
      .eq("id", campaign.id);

    if (error) {
      console.error("Kampanya durumu değiştirilemedi:", error);
      setMessage(listMessage, `Kampanya durumu değiştirilemedi: ${error.message}`, "error");
      return;
    }

    await loadCampaigns();
  }

  async function deleteCampaign(campaign) {
    if (!window.confirm(`"${campaign.title}" kampanyası silinsin mi?`)) {
      return;
    }

    const { error } = await client.from("campaigns").delete().eq("id", campaign.id);
    if (error) {
      console.error("Kampanya silinemedi:", error);
      setMessage(listMessage, `Kampanya silinemedi: ${error.message}`, "error");
      return;
    }

    if (editingId === campaign.id) {
      resetForm();
    }
    await loadCampaigns();
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("login-button");
    button.disabled = true;
    setMessage(loginMessage, "Giriş yapılıyor...", "");

    const { error } = await client.auth.signInWithPassword({
      email: loginForm.elements.email.value.trim(),
      password: loginForm.elements.password.value
    });

    button.disabled = false;
    if (error) {
      console.error("Yönetici girişi başarısız:", error);
      setMessage(loginMessage, `Giriş başarısız: ${error.message}`, "error");
      return;
    }

    loginForm.reset();
    setMessage(loginMessage, "", "");
  });

  campaignForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const startsAt = campaignForm.elements["starts-at"].value;
    const endsAt = campaignForm.elements["ends-at"].value || null;

    if (endsAt && endsAt < startsAt) {
      setMessage(formMessage, "Bitiş tarihi başlangıç tarihinden önce olamaz.", "error");
      return;
    }

    const campaign = {
      title: campaignForm.elements.title.value.trim(),
      offer: campaignForm.elements.offer.value.trim(),
      description: campaignForm.elements.description.value.trim(),
      starts_at: startsAt,
      ends_at: endsAt,
      is_published: campaignForm.elements["is-published"].checked
    };

    saveButton.disabled = true;
    setMessage(formMessage, "Kaydediliyor...", "");

    const result = editingId
      ? await client.from("campaigns").update(campaign).eq("id", editingId)
      : await client.from("campaigns").insert(campaign);

    saveButton.disabled = false;
    if (result.error) {
      console.error("Kampanya kaydedilemedi:", result.error);
      setMessage(formMessage, `Kampanya kaydedilemedi: ${result.error.message}`, "error");
      return;
    }

    resetForm();
    setMessage(formMessage, "Kampanya kaydedildi.", "success");
    await loadCampaigns();
  });

  cancelEditButton.addEventListener("click", resetForm);
  document.getElementById("logout-button").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) {
      console.error("Çıkış yapılamadı:", error);
      setMessage(formMessage, `Çıkış yapılamadı: ${error.message}`, "error");
    }
  });

  client.auth.onAuthStateChange((_event, session) => {
    showSession(session);
    if (session) {
      window.setTimeout(() => {
        loadCampaigns();
      }, 0);
    }
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("Oturum kontrol edilemedi:", error);
      setMessage(loginMessage, `Oturum kontrol edilemedi: ${error.message}`, "error");
      return;
    }

    showSession(data.session);
    if (data.session) {
      resetForm();
      loadCampaigns();
    }
  });

  resetForm();
})();
