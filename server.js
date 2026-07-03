const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// --- VERITABANI BAGLANTISI ---
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// --- TABLOLARI OLUSTUR (ilk calistirmada) ---
async function tablolariOlustur() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sikayetler (
      id SERIAL PRIMARY KEY,
      baslik TEXT NOT NULL,
      aciklama TEXT NOT NULL,
      tarih TEXT NOT NULL,
      durum TEXT NOT NULL DEFAULT 'Acik',
      oncelik TEXT DEFAULT '-',
      misafir_eposta TEXT DEFAULT '-',
      cekildi BOOLEAN DEFAULT FALSE,
      olusturma_zamani TIMESTAMP DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS degerlendirmeler (
      id SERIAL PRIMARY KEY,
      yildiz INTEGER NOT NULL,
      lokasyon TEXT DEFAULT '-',
      yorum TEXT DEFAULT '-',
      tarih TEXT NOT NULL,
      cekildi BOOLEAN DEFAULT FALSE,
      olusturma_zamani TIMESTAMP DEFAULT NOW()
    );
  `);

  console.log('Tablolar hazir.');
}

tablolariOlustur().catch(err => console.error('Tablo olusturma hatasi:', err));

// ============================================
// SIKAYET ENDPOINT'LERI
// ============================================

// Yeni sikayet olustur (misafir formundan)
app.post('/api/sikayetler', async (req, res) => {
  try {
    const { baslik, aciklama, tarih, oncelik, misafirEposta } = req.body;

    if (!baslik || !aciklama || !tarih) {
      return res.status(400).json({ hata: 'baslik, aciklama ve tarih zorunludur.' });
    }

    const result = await pool.query(
      `INSERT INTO sikayetler (baslik, aciklama, tarih, oncelik, misafir_eposta)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [baslik, aciklama, tarih, oncelik || '-', misafirEposta || '-']
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// Cekilmemis (yeni) sikayetleri getir (uygulama bunu cekip local'e alacak)
app.get('/api/sikayetler/bekleyen', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM sikayetler WHERE cekildi = FALSE ORDER BY id ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// Sikayeti "cekildi" olarak isaretle (local'e aktarildiktan sonra)
app.patch('/api/sikayetler/:id/cekildi', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE sikayetler SET cekildi = TRUE WHERE id = $1`, [id]);
    res.json({ basarili: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// ============================================
// DEGERLENDIRME ENDPOINT'LERI
// ============================================

// Yeni degerlendirme olustur (misafir formundan)
app.post('/api/degerlendirmeler', async (req, res) => {
  try {
    const { yildiz, lokasyon, yorum, tarih } = req.body;

    if (!yildiz || !tarih) {
      return res.status(400).json({ hata: 'yildiz ve tarih zorunludur.' });
    }

    const result = await pool.query(
      `INSERT INTO degerlendirmeler (yildiz, lokasyon, yorum, tarih)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [yildiz, lokasyon || '-', yorum || '-', tarih]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// Cekilmemis (yeni) degerlendirmeleri getir
app.get('/api/degerlendirmeler/bekleyen', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM degerlendirmeler WHERE cekildi = FALSE ORDER BY id ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// Degerlendirmeyi "cekildi" olarak isaretle
app.patch('/api/degerlendirmeler/:id/cekildi', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE degerlendirmeler SET cekildi = TRUE WHERE id = $1`, [id]);
    res.json({ basarili: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ hata: 'Sunucu hatasi.' });
  }
});

// ============================================
// SAGLIK KONTROLU
// ============================================
app.get('/', (req, res) => {
  res.json({ mesaj: 'PristineTask API calisiyor.', zaman: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`PristineTask API ${PORT} portunda calisiyor.`);
});
