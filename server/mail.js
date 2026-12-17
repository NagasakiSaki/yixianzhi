const crypto=require('node:crypto');
/* 邮件发送：优先使用自己的 SMTP 邮箱（MAIL_HOST/PORT/USER/PASS/FROM），
   未配置 SMTP 时退回阿里云 DirectMail（DM_*）。 */
const MAIL_HOST=process.env.MAIL_HOST||'';
const MAIL_PORT=Number(process.env.MAIL_PORT||465);
const MAIL_USER=process.env.MAIL_USER||'';
const MAIL_PASS=process.env.MAIL_PASS||'';
const MAIL_FROM=process.env.MAIL_FROM||MAIL_USER;
const MAIL_FROM_ALIAS='衣先知';
const smtpEnabled=!!(MAIL_HOST&&MAIL_USER&&MAIL_PASS&&MAIL_FROM);

const DM_ENDPOINT=process.env.DM_ENDPOINT||'https://dm.aliyuncs.com/';
const DM_ACCOUNT=process.env.DM_ACCOUNT||'';
const DM_FROM_ALIAS='衣先知';
const DM_ACCESS_KEY_ID=process.env.DM_ACCESS_KEY_ID||'';
const DM_ACCESS_KEY_SECRET=process.env.DM_ACCESS_KEY_SECRET||'';
const dmEnabled=!!(DM_ACCOUNT&&DM_ACCESS_KEY_ID&&DM_ACCESS_KEY_SECRET);

function pctEncode(s) {
  return encodeURIComponent(s).replace(/\+/g, "%20").replace(/\*/g, "%2A").replace(/%7E/g, "~");
}

let transporter=null;
function smtpTransport(){
  if(transporter)return transporter;
  const nodemailer=require('nodemailer');
  const secure=MAIL_PORT===465;
  transporter=nodemailer.createTransport({
    host:MAIL_HOST,
    port:MAIL_PORT,
    secure,
    auth:{user:MAIL_USER,pass:MAIL_PASS},
    connectionTimeout:15000,
    greetingTimeout:15000,
    socketTimeout:30000,
  });
  return transporter;
}

async function sendSmtp(email, code, purpose='login'){
  const action=purpose==='delete'?'注销账号':'登录';
  await smtpTransport().sendMail({
    from:`"${MAIL_FROM_ALIAS}" <${MAIL_FROM}>`,
    to:email,
    subject:`衣先知 · ${action}验证码`,
    text:`您的衣先知${action}验证码是 ${code}，5 分钟内有效。如非本人操作，请忽略此邮件。`,
    html:`<p>您的衣先知${action}验证码是 <b style="font-size:18px;letter-spacing:2px">${code}</b>，5 分钟内有效。</p><p>如非本人操作，请忽略此邮件。</p>`,
  });
  return {ok:true};
}

async function sendDirectMail(email, code, purpose='login') {
  const action=purpose==='delete'?'注销账号':'登录';
  const params = {
    Action: "SingleSendMail",
    AccountName: DM_ACCOUNT,
    AddressType: "1",              // 1 = 使用发信地址作为管理地址
    ReplyToAddress: "false",
    ToAddress: email,
    Subject: `衣先知 · ${action}验证码`,
    HtmlBody: `<p>您的衣先知${action}验证码是 <b style="font-size:18px;letter-spacing:2px">${code}</b>，5 分钟内有效。</p><p>如非本人操作，请忽略此邮件。</p>`,
    FromAlias: DM_FROM_ALIAS,
    Format: "JSON",
    Version: "2015-11-23",
    AccessKeyId: DM_ACCESS_KEY_ID,
    SignatureMethod: "HMAC-SHA1",
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    SignatureVersion: "1.0",
    SignatureNonce: crypto.randomUUID(),
  };
  const canonical = Object.keys(params).sort()
    .map(k => `${pctEncode(k)}=${pctEncode(params[k])}`).join("&");
  const stringToSign = `POST&${pctEncode("/")}&${pctEncode(canonical)}`;
  const signature = crypto.createHmac("sha1", DM_ACCESS_KEY_SECRET + "&").update(stringToSign).digest("base64");
  const body = `${canonical}&Signature=${pctEncode(signature)}`;

  const resp = await fetch(DM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body, signal: AbortSignal.timeout(15000),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(`DirectMail ${resp.status}: ${data.Code || ""} ${data.Message || "发送失败"}`);
  return data;
}

async function sendMail(email, code, purpose='login'){
  if(smtpEnabled)return sendSmtp(email,code,purpose);
  return sendDirectMail(email,code,purpose);
}

module.exports={sendMail,enabled:smtpEnabled||dmEnabled,provider:smtpEnabled?'smtp':dmEnabled?'directmail':''};
