import { supabase } from "../lib/supabase";

// Dashboard announcement slides. "card" slides are drawn by the site from their fields;
// "html" slides are custom pieces shown in a sealed frame.

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const loadAnnouncementSlides = () => rpc("get_announcement_slides").then((d) => d ?? []);
export const loadAdminAnnouncementSlides = () => rpc("get_admin_announcement_slides").then((d) => d ?? []);
export const importAnnouncementSlides = (slides, switchOffCurrent) =>
  rpc("import_announcement_slides", { p_slides: slides, p_switch_off_current: switchOffCurrent });
export const saveAnnouncementSlide = (id, slide) => rpc("save_announcement_slide", { p_id: id ?? null, p_slide: slide });
export const setAnnouncementSlideActive = (id, active) => rpc("set_announcement_slide_active", { p_id: id, p_is_active: active });
export const reorderAnnouncementSlides = (ids) => rpc("reorder_announcement_slides", { p_ids: ids });
export const deleteAnnouncementSlide = (id) => rpc("delete_announcement_slide", { p_id: id });

// Upload a picture for a slide; returns its public link. Only people with Manage Announcements can upload.
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
export async function uploadAnnouncementImage(file) {
  const ext = IMAGE_TYPES[file?.type];
  if (!ext) throw new Error("Use a JPG, PNG, WebP or GIF picture.");
  if (file.size > 5 * 1024 * 1024) throw new Error("That picture is over 5 MB. Try a smaller copy.");
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  const bucket = supabase.storage.from("announcement-images");
  const { error } = await bucket.upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

// Illustrations the site can draw, and their color schemes. Keep in step with the database list.
export const GRAPHIC_THEMES = [
  ["announcement", "Announcement"], ["celebration", "Celebration"], ["christmas", "Christmas"], ["temple", "Temple"],
  ["podcast", "Podcast"], ["books", "Books & reading"], ["classes", "Classes"], ["calendar", "Calendar & dates"],
  ["field_trip", "Field trip"], ["music", "Music"], ["science", "Science"], ["sports", "Sports & PE"], ["art", "Art"],
  ["service", "Service"], ["money", "Fees & fundraising"], ["community", "Community & families"], ["nature", "Nature"],
  ["graduation", "Graduation"],
];
export const GRAPHIC_COLORS = [["navy", "Navy"], ["gold", "Gold"], ["sky", "Sky"], ["sand", "Sand"], ["holiday", "Holiday"]];

// The prompt admins copy into their AI tool each week, followed by the newsletter.
export const WEEKLY_PROMPT = `You are preparing the announcement slides for the Latter UP member dashboard.

Read the newsletter I paste below. Pick the 4–6 sections most useful for members to see this week (time-sensitive items, deadlines, new opportunities, important dates). Skip sign-offs and routine notes.

For each slide, fill in:
- label: 2–4 words that sit above the headline (for example "Christmas Break" or "Deadline Jan 9")
- headline: under 8 words
- summary: 1–2 short sentences in plain language. Keep any dates, prices and deadlines exactly as the newsletter states them.
- buttons: up to 2, each with a short label and the EXACT link from the newsletter. Leave the list empty if there is no link.
- graphic_title: 2–3 words shown on the slide's picture (for example "Touch a Temple")
- graphic_theme: the illustration that best fits the section. Choose exactly one of: announcement, celebration, christmas, temple, podcast, books, classes, calendar, field_trip, music, science, sports, art, service, money, community, nature, graduation
- graphic_colors: choose exactly one of: navy, gold, sky, sand, holiday. Vary the colors so neighboring slides look different; use holiday only for Christmas or holiday items.
- image_url: if the newsletter has a real photo or graphic for this section (an <img> whose src starts with https://), copy that exact link; it will be shown instead of the illustration. Skip logos, icons, social-media buttons, tracking pixels and spacer images. Otherwise leave it "". Never invent or search for a link.
- image_alt: a short description of that image, or "".
- show_until: if the slide is time-sensitive, the last date it should show as YYYY-MM-DD; otherwise "".

Rules: write plain text only (no HTML, no markdown, no emoji), use straight quotes, and do not make up links, dates or details.

Reply with ONLY this code block, filled in, one entry per slide:

\`\`\`json
{
  "slides": [
    {
      "label": "",
      "headline": "",
      "summary": "",
      "buttons": [{ "label": "", "url": "" }],
      "graphic_title": "",
      "graphic_theme": "announcement",
      "graphic_colors": "navy",
      "image_url": "",
      "image_alt": "",
      "show_until": ""
    }
  ]
}
\`\`\`

Here is this week's newsletter:
`;

// Text copied out of some AI tools arrives with UTF-8 read as Windows-1252 ("â€™" for "’").
const MOJIBAKE = [
  ["â€™", "’"], ["â€˜", "‘"], ["â€œ", "“"], ["â€\u009d", "”"], ["â€�", "”"], ["â€”", "—"], ["â€“", "–"],
  ["â€¦", "…"], ["â€¢", "•"], ["â†’", "→"], ["Â·", "·"], ["Â ", " "], ["Ã©", "é"], ["Ã¨", "è"], ["Ã±", "ñ"],
];
export function fixMojibake(text) {
  let out = String(text ?? "");
  for (const [bad, good] of MOJIBAKE) out = out.split(bad).join(good);
  return out;
}

// Read the AI's answer: accepts the code block with or without ``` fences, or extra text around it.
export function parseSlidesFromAI(raw) {
  const text = fixMojibake(raw).trim();
  if (!text) throw new Error("Paste the AI's answer first.");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("That doesn't look like the slide code. Make sure you copied the whole code block.");
  body = body.slice(start, end + 1).replace(/[“”]/g, '"'); // curly quotes break the format
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error("The slide code is incomplete or has a typo. Copy the whole code block again, or ask the AI to resend it.");
  }
  const slides = Array.isArray(data) ? data : data.slides;
  if (!Array.isArray(slides) || slides.length === 0) throw new Error("No slides found in the code.");
  return slides.map((s, i) => ({
    kind: "card",
    label: str(s.label),
    headline: str(s.headline),
    summary: str(s.summary),
    buttons: (Array.isArray(s.buttons) ? s.buttons : []).filter((b) => str(b?.label) || str(b?.url)).slice(0, 2).map((b) => ({ label: str(b.label), url: str(b.url) })),
    graphic_title: str(s.graphic_title),
    graphic_theme: str(s.graphic_theme).toLowerCase().replace(/[\s-]+/g, "_"),
    graphic_colors: str(s.graphic_colors).toLowerCase(),
    image_url: str(s.image_url),
    image_alt: str(s.image_alt),
    show_until: str(s.show_until),
    _key: `draft-${i}`,
  }));
}

// Problems the database would reject, shown before publishing.
export function slideProblems(s) {
  const p = [];
  if (s.kind === "html") {
    if (!str(s.html)) p.push("needs HTML");
    return p;
  }
  if (!str(s.headline)) p.push("needs a headline");
  if (str(s.image_url) && !/^https:\/\/\S+$/i.test(s.image_url)) p.push("image link must start with https://");
  (s.buttons ?? []).forEach((b) => {
    if (!str(b.label)) p.push("a button is missing its label");
    else if (!/^(https?:\/\/|mailto:)\S+$/i.test(str(b.url))) p.push(`the "${b.label}" button needs a full link`);
  });
  if (str(s.show_until) && !/^\d{4}-\d{2}-\d{2}$/.test(s.show_until)) p.push('"show until" should look like 2027-01-08');
  return p;
}

// ends_at (end of the day, Eastern) back to the "show until" date.
export function showUntilFromEndsAt(endsAt) {
  if (!endsAt) return "";
  const d = new Date(new Date(endsAt).getTime() - 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function str(v) {
  return v == null ? "" : String(v).trim();
}