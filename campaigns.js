(async function loadPublishedCampaigns() {
  const status = document.getElementById("campaign-status");
  const list = document.getElementById("campaign-list");
  const url = window.IRMAK_SUPABASE_URL;
  const key = window.IRMAK_SUPABASE_ANON_KEY;

  if (!url || !key || url.includes("YOUR_PROJECT_ID") || key.includes("YOUR_SUPABASE")) {
    status.textContent = "Kampanyalar henüz bağlanmadı.";
    return;
  }

  const client = window.supabase.createClient(url, key);
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const { data, error } = await client
    .from("campaigns")
    .select("id, title, offer, description, starts_at, ends_at")
    .eq("is_published", true)
    .lte("starts_at", today)
    .or(`ends_at.is.null,ends_at.gte.${today}`)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Kampanyalar yüklenemedi:", error);
    status.textContent = "Kampanyalar yüklenemedi. Supabase ayarlarını kontrol edin.";
    return;
  }

  if (!data || data.length === 0) {
    status.textContent = "Şu anda yayında kampanya yok.";
    return;
  }

  status.hidden = true;
  for (const campaign of data) {
    const card = document.createElement("article");
    card.className = "campaign-card";

    const title = document.createElement("h3");
    title.textContent = campaign.title;

    const offer = document.createElement("p");
    offer.className = "campaign-offer";
    offer.textContent = campaign.offer;

    const description = document.createElement("p");
    description.className = "campaign-description";
    description.textContent = campaign.description;

    const dates = document.createElement("p");
    dates.className = "campaign-dates";
    dates.textContent = campaign.ends_at
      ? `Son gün: ${new Date(`${campaign.ends_at}T00:00:00`).toLocaleDateString("tr-TR")}`
      : "Süre sınırı yok";

    card.append(title, offer, description, dates);
    list.append(card);
  }
})().catch((error) => {
  console.error("Kampanyalar yüklenirken beklenmeyen hata:", error);
  const status = document.getElementById("campaign-status");
  status.textContent = "Kampanyalar yüklenirken bir hata oluştu.";
});
