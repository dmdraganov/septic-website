const colors = {
  background: '#F6F7F4',
  surface: '#FFFFFF',
  text: '#203024',
  muted: '#58665A',
  primary: '#256B35',
  primarySubtle: '#EDF5E9',
  darkSurface: '#183E22',
  border: '#D8E0D5',
};

const font = 'Manrope, Segoe UI, Arial, sans-serif';
const escapedCharacters: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => escapedCharacters[character]);
}

export function renderEmail({
  title,
  intro,
  highlight,
  note,
  action,
}: {
  title: string;
  intro?: string;
  highlight?: { label: string; value: string };
  note?: string;
  action?: { label: string; href: string };
}) {
  const introHtml = intro
    ? `<p style="margin:0 0 24px;">${escapeHtml(intro)}</p>`
    : '';
  const noteHtml = note
    ? `<p style="margin:16px 0 0;color:${colors.muted};font-size:14px;line-height:22px;">${escapeHtml(note)}</p>`
    : '';
  const actionHtml = action
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0">
        <tr><td style="padding-top:24px;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr><td bgcolor="${colors.primary}" style="border-radius:8px;mso-padding-alt:12px 24px;">
              <a href="${escapeHtml(action.href)}" style="display:inline-block;padding:12px 24px;mso-padding-alt:0;color:${colors.surface};font-family:${font};font-size:16px;line-height:24px;font-weight:600;text-decoration:none;">${escapeHtml(action.label)}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>`
    : '';

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    @media screen and (max-width:480px) {
      .email-content { padding:24px 16px !important; }
      .email-brand { padding-left:16px !important; }
      .email-title { font-size:28px !important; line-height:36px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${colors.background};">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(intro ?? title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${colors.background}">
    <tr><td align="center" style="padding:24px 16px;">
      <!--[if mso]><table role="presentation" align="center" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" align="center" cellspacing="0" cellpadding="0" border="0" bgcolor="${colors.surface}" style="max-width:600px;border:1px solid ${colors.border};border-radius:16px;border-collapse:separate;">
        <tr><td class="email-brand" align="left" bgcolor="${colors.darkSurface}" style="padding:16px 32px;border-radius:15px 15px 0 0;color:${colors.surface};font-family:${font};font-size:18px;line-height:24px;font-weight:700;">
          Новый горизонт
        </td></tr>
        <tr><td class="email-content" align="left" style="padding:32px;color:${colors.text};font-family:${font};font-size:16px;line-height:26px;">
          <h1 class="email-title" style="margin:0 0 ${intro ? 12 : 24}px;font-size:32px;line-height:40px;font-weight:700;letter-spacing:-0.02em;word-wrap:break-word;overflow-wrap:break-word;">${escapeHtml(title)}</h1>
          ${introHtml}
          ${
            highlight
              ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr><td bgcolor="${colors.primarySubtle}" style="padding:16px;border-radius:8px;color:${colors.text};font-family:${font};">
              <p style="margin:0 0 4px;color:${colors.primary};font-size:14px;line-height:22px;font-weight:600;">${escapeHtml(highlight.label)}</p>
              <p style="margin:0;font-size:24px;line-height:32px;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(highlight.value)}</p>
            </td></tr>
          </table>`
              : ''
          }
          ${noteHtml}
          ${actionHtml}
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}
