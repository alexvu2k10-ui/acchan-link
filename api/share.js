// Link chia sẻ mb.acchan.vn (Vercel, từ 30/11/2026).
// Trả về trang trung chuyển index.html, chèn sẵn og:title / og:description / og:image
// để Zalo, Messenger, Facebook… hiện tên văn bản, thư mục và logo dưới đường link.
// Tên lấy từ cổng ACCHAN.VN: /exec?meta=1&d=|f=|m=|g= (hàm shareMeta_ trong Code.gs).
// Cổng không trả lời kịp thì vẫn trả trang bình thường, tiêu đề ACCHAN.VN.
const fs = require('fs');
const path = require('path');

const EXEC = 'https://script.google.com/macros/s/AKfycbyVpvxnNpw5nRJBaEEU6_BtVF-HKoxUv39V5v3QoUC2tfFyN5lz6zpJFPbf2ZdOL62m/exec';
const SITE = 'https://mb.acchan.vn';
const SITE_NAME = 'ACCHAN.VN';
const DEFAULT_DESC = 'Cổng tài liệu ACC Hà Nội';
const KEYS = ['d', 'f', 'm', 'g'];
const ID = /^[\w-]{1,120}$/;

let TPL = null;
function template() {
  if (TPL === null) TPL = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  return TPL;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function lookup(params) {
  const k = KEYS.find(function (x) { return params[x]; });
  if (!k) return {};
  try {
    const r = await fetch(EXEC + '?meta=1&' + k + '=' + encodeURIComponent(params[k]), {
      redirect: 'follow',
      signal: AbortSignal.timeout(4500)
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j === 'object' ? j : {};
  } catch (e) {
    return null; // lỗi mạng / quá giờ: không lưu cache lâu
  }
}

module.exports = async function (req, res) {
  const u = new URL(req.url || '/', SITE);
  const params = {};
  KEYS.forEach(function (k) {
    const v = u.searchParams.get(k);
    if (v && ID.test(v)) params[k] = v;
  });
  const qs = new URLSearchParams(params).toString();

  const meta = await lookup(params);
  const name = meta && meta.title ? String(meta.title).slice(0, 200) : '';
  const title = name || SITE_NAME;
  const desc = name ? (meta.desc ? String(meta.desc).slice(0, 250) + ' · ' + SITE_NAME : SITE_NAME) : DEFAULT_DESC;
  const url = SITE + '/' + (qs ? '?' + qs : '');

  const tags = [
    '<meta name="description" content="' + esc(desc) + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' + SITE_NAME + '">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta property="og:image" content="' + SITE + '/logo.png">',
    '<meta property="og:image:secure_url" content="' + SITE + '/logo.png">',
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="300">',
    '<meta property="og:image:height" content="300">',
    '<meta property="og:image:alt" content="Logo Hanoi Area Control Center">',
    '<meta name="twitter:card" content="summary">',
    '<link rel="apple-touch-icon" href="/logo.png">'
  ].join('\n');

  const html = template().replace(
    /<title>[^<]*<\/title>/,
    '<title>' + esc(name ? name + ' – ' + SITE_NAME : SITE_NAME) + '</title>\n' + tags
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Tên tìm thấy: CDN giữ 1 giờ, sau đó vẫn trả bản cũ trong lúc lấy bản mới.
  // Không tìm thấy / lỗi: giữ ngắn để văn bản mới thêm sớm có tên.
  res.setHeader('Cache-Control', name
    ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
    : 'public, max-age=0, s-maxage=' + (meta ? 300 : 30));
  res.end(html);
};
