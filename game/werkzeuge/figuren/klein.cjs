// Halb so große Figurenbilder für Handys und Tablets: node werkzeuge/figuren/klein.cjs <Pfad zu sharp>
// Das Handy müsste die großen sonst erst ganz auspacken (8 MB je Bild), nur um sie dann zu verkleinern.
const sharp = require(process.argv[2]), fs = require('fs'), path = require('path');
const von = path.join(__dirname, '../../public/figuren'), nach = path.join(von, 'klein'); fs.mkdirSync(nach, { recursive: true });
(async () => { for (const n of fs.readdirSync(von).filter((x) => x.endsWith('.webp'))) { const b = sharp(path.join(von, n)), m = await b.metadata(); if (m.width < 1500) continue; await b.resize(m.width / 2, m.height / 2, { kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(nach, n)); } })();
