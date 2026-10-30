// Builds the Supabase Auth email templates (supabase/templates/*.html) from one shared layout.
//   node scripts/build-email-templates.mjs
// Local: supabase/config.toml points at these files. Hosted: paste each file into Dashboard > Authentication > Emails > Templates.
// The {{ .Variable }} parts are Supabase's own template variables; they are filled in when the email is sent.
import { mkdirSync, writeFileSync } from "node:fs";

const BRAND = "PurseMind";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans Bengali','Hind Siliguri',sans-serif";

/**
 * The wallet mark, built from nested table cells so it shows in every mail app without loading an image (many
 * clients block remote images, and the site URL may not be live yet): white tile, emerald wallet, white clasp.
 */
const LOGO = `<table role="presentation" width="44" height="44" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:44px;height:44px;background:#ffffff;border-radius:12px"><tr><td align="center" valign="middle" height="44">
  <table role="presentation" width="26" height="19" cellpadding="0" cellspacing="0" border="0" bgcolor="#0F7A5A" style="width:26px;height:19px;background:#0F7A5A;border-radius:6px"><tr><td align="right" valign="middle" height="19" style="padding-right:3px">
    <table role="presentation" width="9" height="7" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:9px;height:7px;background:#ffffff;border-radius:3px"><tr><td height="7" style="font-size:0;line-height:0">&nbsp;</td></tr></table>
  </td></tr></table>
</td></tr></table>`;

/** Shared layout. `button` is { label, url }; `code` shows a big one-time code instead of a button. */
function layout({ preheader, eyebrow, title, lead, button, code, details, note, bn }) {
  const cta = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 6px"><tr><td align="center" bgcolor="#0F7A5A" style="border-radius:14px;background:linear-gradient(135deg,#12906a,#0B5D45);box-shadow:0 10px 24px -10px rgba(11,93,69,0.7)">
         <a href="${button.url}" target="_blank" class="btn" style="display:inline-block;padding:16px 34px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:14px;letter-spacing:0.2px">${button.label}&nbsp;&rarr;</a>
       </td></tr></table>`
    : "";
  const codeBox = code
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:26px 0 6px"><tr><td align="center" class="soft" bgcolor="#E7F4EE" style="background:#E7F4EE;border:1px solid #CFE6DB;border-radius:16px;padding:22px 12px">
         <div class="ink" style="font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:38px;font-weight:700;letter-spacing:12px;color:#0B5D45;padding-left:12px">${code}</div>
       </td></tr></table>`
    : "";
  const detailRows = (details ?? [])
    .map(
      ([k, v]) =>
        `<tr><td class="muted" style="padding:6px 0;font-family:${FONT};font-size:13px;color:#6B7280;width:110px">${k}</td><td class="ink" style="padding:6px 0;font-family:${FONT};font-size:14px;font-weight:600;color:#14211C">${v}</td></tr>`,
    )
    .join("");
  const detailBox = detailRows
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="soft" style="margin:18px 0 0;background:#F6F9F7;border:1px solid #E3EBE6;border-radius:14px"><tr><td style="padding:10px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${detailRows}</table></td></tr></table>`
    : "";
  const fallback = button
    ? `<p class="muted" style="margin:22px 0 6px;font-family:${FONT};font-size:12.5px;line-height:1.6;color:#6B7280">Button not working? Copy this link into your browser:</p>
       <p class="soft" style="margin:0;padding:12px 14px;background:#F6F9F7;border:1px solid #E3EBE6;border-radius:12px;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:12px;line-height:1.5;color:#0B5D45;word-break:break-all"><a href="${button.url}" style="color:#0B5D45;text-decoration:none">${button.url}</a></p>`
    : "";

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${title} - ${BRAND}</title>
<style>
  body{margin:0;padding:0;background:#EAF1ED;-webkit-text-size-adjust:100%}
  a{color:#0B5D45}
  @media (max-width:620px){.wrap{width:100%!important}.pad{padding:28px 22px!important}.hero{padding:34px 22px 30px!important}.h1{font-size:26px!important}}
  @media (prefers-color-scheme:dark){
    body,.page{background:#0B1410!important}
    .card{background:#121C17!important}
    .ink{color:#EAF4EF!important}
    .muted{color:#9DB2A8!important}
    .soft{background:#18251F!important;border-color:#26372F!important}
    .rule{border-color:#26372F!important}
  }
</style>
</head>
<body class="page" style="margin:0;padding:0;background:#EAF1ED">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">${preheader}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="page" style="background:#EAF1ED"><tr><td align="center" style="padding:32px 14px">

  <table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px">
    <tr><td style="border-radius:26px;overflow:hidden;box-shadow:0 24px 60px -28px rgba(11,93,69,0.45)">

      <!-- hero -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="hero" bgcolor="#0B5D45" style="background:#0B5D45;background:radial-gradient(120% 140% at 100% 0%,#1AA37A 0%,rgba(26,163,122,0) 55%),radial-gradient(90% 120% at 0% 100%,rgba(240,200,90,0.32) 0%,rgba(240,200,90,0) 60%),linear-gradient(135deg,#0F7A5A 0%,#083F31 100%);padding:40px 40px 36px;border-radius:26px 26px 0 0">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle">${LOGO}</td>
          <td style="vertical-align:middle;padding-left:12px;font-family:${FONT};font-size:21px;font-weight:800;letter-spacing:0.2px;color:#ffffff">Purse<span style="color:#F2CF6B">Mind</span></td>
        </tr></table>
        <div style="margin-top:30px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#F2CF6B">${eyebrow}</div>
        <h1 class="h1" style="margin:10px 0 0;font-family:${FONT};font-size:32px;line-height:1.18;font-weight:800;letter-spacing:-0.4px;color:#ffffff">${title}</h1>
      </td></tr></table>

      <!-- body -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="card pad" bgcolor="#ffffff" style="background:#ffffff;padding:36px 40px 30px;border-radius:0 0 26px 26px">
        <p class="ink" style="margin:0;font-family:${FONT};font-size:16px;line-height:1.7;color:#25332D">${lead}</p>
        ${detailBox}
        ${cta}
        ${codeBox}
        ${fallback}

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px"><tr><td class="rule" style="border-top:1px solid #E6EDE9;padding-top:20px">
          <p class="muted" style="margin:0;font-family:${FONT};font-size:13.5px;line-height:1.65;color:#5B6B63">${note}</p>
          <p class="muted" style="margin:14px 0 0;font-family:${FONT};font-size:14px;line-height:1.7;color:#5B6B63">${bn}</p>
        </td></tr></table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr><td class="soft" style="background:#F6F9F7;border:1px solid #E3EBE6;border-radius:14px;padding:13px 16px;font-family:${FONT};font-size:12.5px;line-height:1.55;color:#4C5E55">
          <strong style="color:#0B5D45">&#128274; Stay safe.</strong> ${BRAND} will never ask for your bank password, PIN or OTP by email.
        </td></tr></table>
      </td></tr></table>

    </td></tr>

    <!-- footer -->
    <tr><td align="center" style="padding:24px 20px 6px;font-family:${FONT};font-size:12px;line-height:1.7;color:#7B8C83">
      <span class="muted" style="color:#7B8C83"><strong style="color:#4C5E55">${BRAND}</strong> &middot; Manage your money with intelligence.<br>
      বুদ্ধিমত্তার সঙ্গে টাকার হিসাব ও পরিচালনা।</span><br>
      <span class="muted" style="color:#7B8C83">Sent to {{ .Email }}. <a href="{{ .SiteURL }}" style="color:#0B5D45;text-decoration:underline">Open ${BRAND}</a></span>
    </td></tr>
  </table>

</td></tr></table>
</body>
</html>
`;
}

const link = "{{ .ConfirmationURL }}";

const templates = {
  confirmation: {
    subject: `Confirm your ${BRAND} account`,
    html: layout({
      preheader: "One tap to confirm your email and start tracking your money.",
      eyebrow: "Welcome aboard",
      title: `Confirm your email to get started`,
      lead: `Thanks for joining ${BRAND}. Confirm that this is your email address and your account is ready: accounts, wallets, budgets and goals, all in one calm place.`,
      button: { label: "Confirm my email", url: link },
      note: "This link works once and expires soon. If you did not create a PurseMind account, you can safely ignore this email.",
      bn: "আপনার ইমেইল নিশ্চিত করতে উপরের বোতামে চাপ দিন। আপনি অ্যাকাউন্ট না খুলে থাকলে এই ইমেইল উপেক্ষা করুন।",
    }),
  },
  recovery: {
    subject: `Reset your ${BRAND} password`,
    html: layout({
      preheader: "Choose a new password for your PurseMind account.",
      eyebrow: "Password reset",
      title: "Choose a new password",
      lead: "We received a request to reset the password for your account. Use the button below to set a new one.",
      button: { label: "Set a new password", url: link },
      note: "This link works once and expires soon. If you did not ask for this, ignore the email: your password stays exactly as it is.",
      bn: "নতুন পাসওয়ার্ড দিতে উপরের বোতামে চাপ দিন। আপনি অনুরোধ না করে থাকলে কিছু করতে হবে না, আপনার পাসওয়ার্ড আগের মতোই থাকবে।",
    }),
  },
  magic_link: {
    subject: `Your ${BRAND} sign-in link`,
    html: layout({
      preheader: "Your one-time link to sign in to PurseMind.",
      eyebrow: "Sign in",
      title: "Your sign-in link",
      lead: `Use the button below to sign in to ${BRAND} without typing a password.`,
      button: { label: "Sign in to PurseMind", url: link },
      note: "This link works once and expires soon. If you did not try to sign in, you can ignore this email.",
      bn: "পাসওয়ার্ড ছাড়াই সাইন ইন করতে উপরের বোতামে চাপ দিন। আপনি চেষ্টা না করে থাকলে এই ইমেইল উপেক্ষা করুন।",
    }),
  },
  email_change: {
    subject: `Confirm your new ${BRAND} email`,
    html: layout({
      preheader: "Confirm the new email address for your PurseMind account.",
      eyebrow: "Email change",
      title: "Confirm your new email",
      lead: "You asked to change the email address on your account. Confirm it below and we will use the new address from now on.",
      details: [
        ["Current", "{{ .Email }}"],
        ["New", "{{ .NewEmail }}"],
      ],
      button: { label: "Confirm new email", url: link },
      note: "If you did not ask for this change, do not click the button and change your password right away.",
      bn: "ইমেইল পরিবর্তন নিশ্চিত করতে উপরের বোতামে চাপ দিন। আপনি অনুরোধ না করে থাকলে বোতামে চাপ দেবেন না এবং এখনই পাসওয়ার্ড বদলান।",
    }),
  },
  invite: {
    subject: `You are invited to ${BRAND}`,
    html: layout({
      preheader: "Accept your invitation and set up your PurseMind account.",
      eyebrow: "You are invited",
      title: `Join ${BRAND}`,
      lead: `You have been invited to create a ${BRAND} account. Accept the invitation to set a password and get started.`,
      button: { label: "Accept the invitation", url: link },
      note: "If you were not expecting this invitation, you can ignore this email.",
      bn: "আমন্ত্রণ গ্রহণ করতে উপরের বোতামে চাপ দিন। আপনি এটি আশা না করে থাকলে এই ইমেইল উপেক্ষা করুন।",
    }),
  },
  reauthentication: {
    subject: `Your ${BRAND} confirmation code`,
    html: layout({
      preheader: "Your one-time confirmation code.",
      eyebrow: "Confirm it is you",
      title: "Your confirmation code",
      lead: "Enter this code to confirm a sensitive change on your account.",
      code: "{{ .Token }}",
      note: "The code works once and expires soon. Never share it with anyone, not even someone who says they are from PurseMind.",
      bn: "এই কোডটি কাউকে জানাবেন না। আপনি চেষ্টা না করে থাকলে এই ইমেইল উপেক্ষা করুন।",
    }),
  },
};

mkdirSync("supabase/templates", { recursive: true });
const subjects = {};
for (const [name, t] of Object.entries(templates)) {
  writeFileSync(`supabase/templates/${name}.html`, t.html);
  subjects[name] = t.subject;
}
writeFileSync("supabase/templates/subjects.json", JSON.stringify(subjects, null, 2) + "\n");
console.log(`wrote ${Object.keys(templates).length} templates + subjects.json in supabase/templates/`);
