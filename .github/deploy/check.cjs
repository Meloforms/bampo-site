'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const base = path.join(root, 'public');
const languages = ['en','nl','fr','de','es','it','pt-BR','ja'];
const pages = ['','about/','press/','watch/','support/','privacy/','legal/'];
const hash = data => createHash('sha256').update(data).digest('hex');
const read = file => fs.readFileSync(path.join(base,file),'utf8');
const noticeFields = ['name','address','enterpriseNumber','vat','startDate','formattedDate'];
const marker = key => '@@NOTICE_' + key + '@@';
const metadata = JSON.parse(fs.readFileSync(path.join(__dirname,'release.json')));
const files = Object.keys(metadata.files).sort();
assert(fs.lstatSync(base).isDirectory());
assert(files.length > 0 && files.length <= 1000);
const actual = fs.readdirSync(base,{recursive:true}).filter(file=>{
  const stat = fs.lstatSync(path.join(base,file));
  assert(stat.isFile() || stat.isDirectory(),'Links and special files are forbidden');
  assert(!file.split('/').some(s=>s.startsWith('.') || /^(functions|_worker.*|_routes.*|wrangler.*)$/i.test(s)));
  return stat.isFile();
}).sort();
assert.deepEqual(actual, files, 'Release manifest mismatch');
for (const f of files) {
  assert(/^[a-zA-Z0-9._+/-]+$/.test(f));
  assert(/\.(html|css|avif|png|jpg|ico|svg|m4a|txt|xml|webmanifest)$/.test(f) ||
    /^scripts\/([a-z]+\.[0-9a-f]{12}|guide|encode_card)\.js$/.test(f) ||
    ['a/gameplay/bampo-540.mp4','a/gameplay/bampo-864.mp4'].includes(f) ||
    ['_headers','_redirects'].includes(f),'Unexpected deployment file');
  const bytes = fs.readFileSync(path.join(base, f));
  assert(bytes.length <= 25*1024*1024 && hash(bytes)===metadata.files[f], 'Invalid size or digest '+f);
}
const redirects = read('_redirects').split('\n');
for(const [file,digest] of Object.entries({
  'support.html':'06cc0e6c91b000365eb3e09c81b4b2d3919148541a3756bb0f2e1ac3a7880ac2',
  'privacy.html':'38c59a4141cc88d4a3d021cf6ff1faa331d864945503699e4cc0ba5bfb170e63'
})){
  assert.equal(hash(fs.readFileSync(path.join(root,file))),digest,file);
  for(const prefix of ['/','/a/'])assert(redirects.includes(prefix + file + ' /' + file.split('.')[0] + '/ 301'));
}
assert(read('robots.txt').includes('Sitemap: https://bampo.app/sitemap.xml'));
// Bampo 1.1 has been on the App Store since 21 December 2026. A preview release must never replace it, not even
// one prepared from an old source checkout: this check runs there too, and again before every deployment.
const banner = '<meta name="apple-itunes-app" content="app-id=6845586870">';
const urls = [];
const notices = new Map();
for(const lang of languages) {
  const prefix = lang==='en'?'':lang.toLowerCase()+'/';
  for(const page of pages) {
    const url = 'https://bampo.app/'+prefix+page;
    const file = prefix+page+'index.html';
    const html = read(file);
    assert(html.includes('<html lang="'+lang+'"') && html.includes('rel="canonical" href="'+url+'"'),file);
    assert(!html.includes('noindex'),file);
    assert.equal(html.split(banner).length,2,'Preview blocked. No App Store banner in '+file);
    if(!page) assert(html.includes('data-release="1"') && html.includes('/badges/'+lang+'.svg'),'Preview blocked. The game is switched off in '+file);
    if(page==='legal/') {
      for(const field of noticeFields) assert.equal(html.split(marker(field)).length,2,file);
      notices.set(file,lang);
    } else assert(!html.includes('@@NOTICE_'),file);
    urls.push(url);
  }
}
assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).sort(),urls.sort());
console.log('Verified static files, Watch compatibility, the live game on 56 pages and sitemap.');
if (process.argv[2]==='--prepare') {
  // Write into an isolated runner directory only after validating the public tree.
  const dest = process.argv[3];
  assert(dest && !fs.existsSync(dest));
  const notice = JSON.parse(process.env.BAMPO_NOTICE);
  const digest = createHash('sha256');
  for(const file of files) {
    let bytes = fs.readFileSync(path.join(base,file));
    if (notices.has(file)) {
      const formattedDate = new Date(notice.startDate+'T00:00:00Z').toLocaleDateString(notices.get(file),{dateStyle:'long',timeZone:'UTC'});
      const values = {...notice, formattedDate};
      let html = bytes.toString();
      for(const field of noticeFields) {
        const value = values[field];
        assert(typeof value==='string' && value.trim() && !/[<>"&]/.test(value),'Invalid legal notice field');
        html = html.replace(marker(field),()=>value);
      }
      assert(!html.includes('@@NOTICE_'));
      bytes = Buffer.from(html);
    }
    digest.update(file+'\0'+hash(bytes)+'\n');
    const target = path.join(dest,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,bytes);
  }
  assert(digest.digest('hex')===metadata.output,'Output differs from the locally checked release');
  console.log('Production bytes match the checked build.');
}
